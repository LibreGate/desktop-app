//! One-time sign-in to a LibreGate account: read the subscription links and
//! revoke the session right away. Neither the password nor the tokens are
//! stored or logged. The balance is asked by subscription, without signing in.

use crate::constants::branding::{ACCOUNT_API, SERVICE_DOMAIN};
use crate::utils::network::{HttpResponse, NetworkManager, ProxyType};
use clash_verge_logging::{Type, logging};
use parking_lot::Mutex;
use reqwest::{
    StatusCode,
    header::{AUTHORIZATION, CONTENT_TYPE, HeaderMap, HeaderValue},
};
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use serde_json::{Value, json};

const TIMEOUT_SECS: u64 = 15;
/// Revoking the session is best effort and must not hold the window for long.
const LOGOUT_TIMEOUT_SECS: u64 = 5;

/// The route that answered last in the current Telegram sign-in. Every poll is a
/// separate command; without this each would wait out the dead routes again.
static TELEGRAM_ROUTE: Mutex<Option<ProxyType>> = Mutex::new(None);

/// Why the sign-in failed. The window has its own text for each.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Fault {
    /// Wrong email or password, or an account that has no password at all:
    /// the server deliberately does not tell these apart.
    Credentials,
    EmailFormat,
    Unverified,
    Refused,
    TooManyAttempts,
    Server,
    Unreachable,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AccountSubscription {
    id: i64,
    name: Option<String>,
    end_date: Option<String>,
    active: bool,
    url: String,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "state", rename_all = "camelCase")]
pub enum SignIn {
    SignedIn {
        subscriptions: Vec<AccountSubscription>,
        /// The account has subscriptions whose link the server did not give.
        withheld: bool,
    },
    Waiting,
    Expired,
    Failed {
        fault: Fault,
    },
}

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "state", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum TelegramStart {
    Started {
        token: String,
        poll_secret: String,
        web_url: String,
        app_url: String,
        expires_in: u64,
    },
    Failed {
        fault: Fault,
    },
}

// No `Debug` on purpose: these carry secrets.
#[derive(Deserialize)]
struct Session {
    access_token: String,
    refresh_token: String,
}

#[derive(Deserialize)]
struct SubscriptionList {
    subscriptions: Vec<ListedSubscription>,
}

#[derive(Deserialize)]
struct ListedSubscription {
    id: i64,
    status: String,
    tariff_name: Option<String>,
    end_date: Option<String>,
    subscription_url: Option<String>,
}

#[derive(Deserialize)]
struct DeepLink {
    token: String,
    poll_secret: String,
    bot_username: String,
    expires_in: u64,
}

#[derive(Deserialize)]
struct Balance {
    balance_kopeks: i64,
}

struct Answer {
    status: StatusCode,
    body: Value,
}

impl Answer {
    fn read<T: DeserializeOwned>(self) -> Result<T, Fault> {
        serde_json::from_value(self.body).map_err(|_| Fault::Server)
    }
}

struct Api {
    base: String,
    /// Routes left to try; once one has answered, the rest of the sign-in uses it.
    routes: Vec<ProxyType>,
    answered: Option<ProxyType>,
}

impl Api {
    async fn new() -> Self {
        Self {
            base: ACCOUNT_API.into(),
            routes: crate::config::default_routes().await,
            answered: None,
        }
    }

    /// Try this route first. The others stay: it may have stopped working since.
    fn prefer(&mut self, route: Option<ProxyType>) {
        self.routes.sort_by_key(|candidate| Some(*candidate) != route);
    }

    async fn post(&mut self, path: &str, body: &Value) -> Result<Answer, Fault> {
        self.send(path, None, Some(body), TIMEOUT_SECS).await
    }

    async fn send(
        &mut self,
        path: &str,
        access_token: Option<&str>,
        body: Option<&Value>,
        timeout: u64,
    ) -> Result<Answer, Fault> {
        let url = format!("{}{path}", self.base);
        let mut headers = HeaderMap::new();
        if let Some(token) = access_token {
            let mut value = HeaderValue::from_str(&format!("Bearer {token}")).map_err(|_| Fault::Server)?;
            value.set_sensitive(true);
            headers.insert(AUTHORIZATION, value);
        }
        if body.is_some() {
            headers.insert(CONTENT_TYPE, HeaderValue::from_static("application/json"));
        }
        let body = body.map(Value::to_string);

        let mut fault = Fault::Unreachable;
        for route in self.routes.clone() {
            match request(&url, route, timeout, &headers, body.as_deref()).await {
                Ok(response) => {
                    let status = response.status();
                    // Not JSON is not our server: a provider's block page, a gateway stub.
                    if let Ok(body) = serde_json::from_str(response.text_with_charset()) {
                        self.routes = vec![route];
                        self.answered = Some(route);
                        return Ok(Answer { status, body });
                    }
                    logging!(
                        warn,
                        Type::Network,
                        "account: not a JSON answer, {status} via {route:?}"
                    );
                    if status.is_server_error() {
                        fault = Fault::Server;
                    }
                }
                Err(err) => logging!(warn, Type::Network, "account: no answer via {route:?}: {err:#}"),
            }
        }
        Err(fault)
    }

    /// Read the subscriptions and revoke the session, whether or not they were read.
    async fn collect(&mut self, session: Session) -> SignIn {
        let found = self.subscriptions(&session.access_token).await;
        let revoke = json!({ "refresh_token": session.refresh_token });
        match self
            .send("/auth/logout", None, Some(&revoke), LOGOUT_TIMEOUT_SECS)
            .await
        {
            Ok(answer) if answer.status.is_success() => {}
            _ => logging!(warn, Type::Network, "account: the session was not revoked"),
        }
        found.unwrap_or_else(|fault| SignIn::Failed { fault })
    }

    async fn subscriptions(&mut self, access_token: &str) -> Result<SignIn, Fault> {
        let answer = self
            .send("/subscriptions", Some(access_token), None, TIMEOUT_SECS)
            .await?;
        if !answer.status.is_success() {
            return Err(fault_of(answer.status));
        }
        let listed = answer.read::<SubscriptionList>()?.subscriptions;
        let total = listed.len();
        let mut subscriptions: Vec<_> = listed.into_iter().filter_map(with_link).collect();
        subscriptions.sort_by_key(|subscription| !subscription.active);
        Ok(SignIn::SignedIn {
            withheld: subscriptions.len() < total,
            subscriptions,
        })
    }

    async fn login(&mut self, email: &str, password: &str) -> Result<SignIn, Fault> {
        let answer = self
            .post("/auth/email/login", &json!({ "email": email, "password": password }))
            .await?;
        if !answer.status.is_success() {
            return Err(login_fault(&answer));
        }
        let session = answer.read()?;
        Ok(self.collect(session).await)
    }

    async fn telegram_start(&mut self) -> Result<TelegramStart, Fault> {
        let answer = self.post("/auth/deeplink/request", &json!({})).await?;
        if !answer.status.is_success() {
            return Err(fault_of(answer.status));
        }
        let link: DeepLink = answer.read()?;
        // Both go into an address handed to the system.
        if !is_link_word(&link.bot_username) || !is_link_word(&link.token) {
            return Err(Fault::Server);
        }
        let (bot, token) = (&link.bot_username, &link.token);
        Ok(TelegramStart::Started {
            web_url: format!("https://t.me/{bot}?start=webauth_{token}"),
            app_url: format!("tg://resolve?domain={bot}&start=webauth_{token}"),
            token: link.token,
            poll_secret: link.poll_secret,
            expires_in: link.expires_in,
        })
    }

    async fn telegram_poll(&mut self, token: &str, poll_secret: &str) -> SignIn {
        let polled = self
            .post(
                "/auth/deeplink/poll",
                &json!({ "token": token, "poll_secret": poll_secret }),
            )
            .await;
        // A lost connection or a busy server is not a refusal: the person may
        // still be confirming, and the window stops at the deadline itself.
        let Ok(answer) = polled else {
            return SignIn::Waiting;
        };
        match answer.status {
            StatusCode::ACCEPTED | StatusCode::TOO_MANY_REQUESTS => SignIn::Waiting,
            StatusCode::GONE => SignIn::Expired,
            status if status.is_server_error() => SignIn::Waiting,
            StatusCode::OK => match answer.read() {
                Ok(session) => self.collect(session).await,
                Err(fault) => SignIn::Failed { fault },
            },
            _ => SignIn::Failed { fault: Fault::Refused },
        }
    }

    async fn balance(&mut self, short_uuid: &str) -> Result<Option<i64>, Fault> {
        let answer = self
            .post("/balance/by-subscription", &json!({ "short_uuid": short_uuid }))
            .await?;
        match answer.status {
            StatusCode::NOT_FOUND => Ok(None),
            status if status.is_success() => Ok(Some(answer.read::<Balance>()?.balance_kopeks)),
            status => Err(fault_of(status)),
        }
    }
}

async fn request(
    url: &str,
    route: ProxyType,
    timeout: u64,
    headers: &HeaderMap,
    body: Option<&str>,
) -> anyhow::Result<HttpResponse> {
    let network = NetworkManager::new();
    match body {
        Some(body) => {
            network
                .post_with_interrupt_and_headers(url, route, Some(timeout), None, false, Some(headers), body)
                .await
        }
        None => {
            network
                .get_with_interrupt_and_headers(url, route, Some(timeout), None, false, Some(headers))
                .await
        }
    }
}

fn with_link(listed: ListedSubscription) -> Option<AccountSubscription> {
    let url = listed.subscription_url.filter(|url| !url.trim().is_empty())?;
    Some(AccountSubscription {
        id: listed.id,
        name: listed.tariff_name.filter(|name| !name.trim().is_empty()),
        end_date: listed.end_date,
        active: matches!(listed.status.as_str(), "active" | "trial"),
        url,
    })
}

fn fault_of(status: StatusCode) -> Fault {
    match status {
        StatusCode::TOO_MANY_REQUESTS => Fault::TooManyAttempts,
        status if status.is_client_error() => Fault::Refused,
        _ => Fault::Server,
    }
}

fn login_fault(answer: &Answer) -> Fault {
    match answer.status {
        StatusCode::UNAUTHORIZED => Fault::Credentials,
        StatusCode::UNPROCESSABLE_ENTITY => Fault::EmailFormat,
        StatusCode::FORBIDDEN
            if answer.body["detail"]
                .as_str()
                .is_some_and(|detail| detail.contains("verify your email")) =>
        {
            Fault::Unverified
        }
        status => fault_of(status),
    }
}

fn is_link_word(word: &str) -> bool {
    !word.is_empty()
        && word
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'_' | b'-'))
}

/// The identifier in a link of our service. Links of other providers give none:
/// nothing about them may reach our server.
fn short_uuid(link: &str) -> Option<String> {
    let link = reqwest::Url::parse(link).ok()?;
    let host = link.host_str()?;
    let ours = host
        .strip_suffix(SERVICE_DOMAIN)
        .is_some_and(|rest| rest.is_empty() || rest.ends_with('.'));
    if link.scheme() != "https" || !ours {
        return None;
    }
    let word = link.path_segments()?.rfind(|part| !part.is_empty())?;
    is_link_word(word).then(|| word.to_owned())
}

/// Balance in kopeks of the account that owns the subscription; `None` when the
/// server does not know the subscription or it is not ours.
pub async fn balance(link: &str) -> Result<Option<i64>, Fault> {
    let Some(short_uuid) = short_uuid(link) else {
        return Ok(None);
    };
    Api::new().await.balance(&short_uuid).await
}

pub async fn login(email: &str, password: &str) -> SignIn {
    let signed = Api::new().await.login(email.trim(), password).await;
    signed.unwrap_or_else(|fault| SignIn::Failed { fault })
}

pub async fn telegram_start() -> TelegramStart {
    let mut api = Api::new().await;
    let started = api.telegram_start().await;
    *TELEGRAM_ROUTE.lock() = api.answered;
    started.unwrap_or_else(|fault| TelegramStart::Failed { fault })
}

pub async fn telegram_poll(token: &str, poll_secret: &str) -> SignIn {
    let mut api = Api::new().await;
    api.prefer(*TELEGRAM_ROUTE.lock());
    let signed = api.telegram_poll(token, poll_secret).await;
    if api.answered.is_some() {
        *TELEGRAM_ROUTE.lock() = api.answered;
    }
    signed
}

#[allow(clippy::unwrap_used)]
#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::{Arc, Mutex};
    use tokio::io::{AsyncReadExt as _, AsyncWriteExt as _};

    const SESSION: &str = r#"{"access_token":"acc","refresh_token":"ref","expires_in":900,"user":{}}"#;

    type Seen = Arc<Mutex<Vec<String>>>;

    /// Answers each request with the next `(status, body)` and keeps what it was asked.
    async fn api(answers: &[(u16, &str)]) -> (Api, Seen) {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base = format!("http://{}/cabinet", listener.local_addr().unwrap());
        let answers: Vec<_> = answers.iter().map(|(code, body)| (*code, (*body).to_owned())).collect();
        let seen = Seen::default();
        let log = Arc::clone(&seen);
        tokio::spawn(async move {
            for (code, body) in answers {
                let (mut socket, _) = listener.accept().await.unwrap();
                let mut raw = Vec::new();
                loop {
                    let mut chunk = [0_u8; 4096];
                    let read = socket.read(&mut chunk).await.unwrap();
                    raw.extend_from_slice(&chunk[..read]);
                    if read == 0 || is_complete(&raw) {
                        break;
                    }
                }
                log.lock().unwrap().push(String::from_utf8(raw).unwrap());
                let answer = format!(
                    "HTTP/1.1 {code} X\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{body}",
                    body.len()
                );
                socket.write_all(answer.as_bytes()).await.unwrap();
            }
        });
        let routes = vec![ProxyType::None];
        let api = Api {
            base,
            routes,
            answered: None,
        };
        (api, seen)
    }

    fn is_complete(raw: &[u8]) -> bool {
        let text = String::from_utf8_lossy(raw).to_ascii_lowercase();
        let Some((head, body)) = text.split_once("\r\n\r\n") else {
            return false;
        };
        let length = head
            .lines()
            .find_map(|line| line.strip_prefix("content-length:"))
            .map_or(0, |length| length.trim().parse().unwrap());
        body.len() >= length
    }

    fn failed(fault: Fault) -> SignIn {
        SignIn::Failed { fault }
    }

    #[tokio::test]
    async fn login_reads_the_subscriptions_and_revokes_the_session() {
        let list = r#"{"multi_tariff_enabled":true,"subscriptions":[
            {"id":1,"status":"expired","tariff_name":"Old","subscription_url":"https://s/1"},
            {"id":2,"status":"active","tariff_name":null,"end_date":"2027-01-01","subscription_url":"https://s/2"},
            {"id":3,"status":"active","subscription_url":null}]}"#;
        let (mut api, seen) = api(&[(200, SESSION), (200, list), (200, "{}")]).await;

        let signed = serde_json::to_value(api.login("a@b.c", "p\"w").await.unwrap()).unwrap();
        // The active one first, the one without a link dropped.
        assert_eq!(
            signed,
            json!({ "state": "signedIn", "withheld": true, "subscriptions": [
                { "id": 2, "name": null, "endDate": "2027-01-01", "active": true, "url": "https://s/2" },
                { "id": 1, "name": "Old", "endDate": null, "active": false, "url": "https://s/1" },
            ]})
        );

        let seen = seen.lock().unwrap().clone();
        assert!(seen[0].starts_with("POST /cabinet/auth/email/login "));
        assert!(
            seen[0].ends_with(r#"{"email":"a@b.c","password":"p\"w"}"#),
            "{}",
            seen[0]
        );
        let content_types: Vec<_> = seen[0]
            .lines()
            .filter(|l| l.to_lowercase().starts_with("content-type:"))
            .collect();
        assert_eq!(content_types, ["content-type: application/json"]);
        assert!(seen[1].starts_with("GET /cabinet/subscriptions "));
        assert!(seen[1].contains("authorization: Bearer acc"));
        assert!(seen[2].starts_with("POST /cabinet/auth/logout "));
        assert!(seen[2].ends_with(r#"{"refresh_token":"ref"}"#));
    }

    #[tokio::test]
    async fn the_session_is_revoked_even_when_the_list_was_not_read() {
        let (mut api, seen) = api(&[(200, SESSION), (500, "{}"), (200, "{}")]).await;
        assert_eq!(api.login("a@b.c", "p").await.unwrap(), failed(Fault::Server));
        assert!(seen.lock().unwrap()[2].starts_with("POST /cabinet/auth/logout "));
    }

    #[tokio::test]
    async fn each_login_refusal_has_its_own_reason() {
        for (code, body, fault) in [
            (401, r#"{"detail":"Invalid email or password"}"#, Fault::Credentials),
            (422, r#"{"detail":[{"loc":["body","email"]}]}"#, Fault::EmailFormat),
            (403, r#"{"detail":"Please verify your email first"}"#, Fault::Unverified),
            (403, r#"{"detail":"Disabled"}"#, Fault::Refused),
            (429, r#"{"detail":"Too many requests"}"#, Fault::TooManyAttempts),
            (503, "{}", Fault::Server),
            (502, "<html>bad gateway</html>", Fault::Server),
            (200, "<html>blocked</html>", Fault::Unreachable),
        ] {
            let (mut api, _) = api(&[(code, body)]).await;
            assert_eq!(api.login("a@b.c", "p").await.unwrap_err(), fault, "{code} {body}");
        }
    }

    #[tokio::test]
    async fn a_block_page_sends_the_login_to_the_next_route() {
        let (mut api, seen) = api(&[(200, "<html>blocked</html>"), (401, "{}")]).await;
        api.routes = vec![ProxyType::None, ProxyType::None];
        assert_eq!(api.login("a@b.c", "p").await.unwrap_err(), Fault::Credentials);
        assert_eq!(seen.lock().unwrap().len(), 2);
        assert_eq!(api.routes.len(), 1, "the route that answered is kept");
        assert_eq!(api.answered, Some(ProxyType::None));
    }

    #[tokio::test]
    async fn a_block_page_is_not_a_route_that_answered() {
        let (mut api, _) = api(&[(200, "<html>blocked</html>")]).await;
        assert_eq!(api.telegram_poll("t", "s").await, SignIn::Waiting);
        assert_eq!(api.answered, None);
    }

    #[tokio::test]
    async fn the_preferred_route_goes_first_and_the_others_stay() {
        use ProxyType::{Localhost, None as Direct, System};
        let (mut api, _) = api(&[]).await;
        for (ladder, preferred, expected) in [
            (
                vec![Direct, Localhost, System],
                Some(Localhost),
                vec![Localhost, Direct, System],
            ),
            (vec![Direct, Localhost, System], None, vec![Direct, Localhost, System]),
            // The system proxy is gone since: it must not come back into the ladder.
            (vec![Direct, Localhost], Some(System), vec![Direct, Localhost]),
        ] {
            api.routes = ladder;
            api.prefer(preferred);
            assert_eq!(api.routes, expected);
        }
    }

    #[tokio::test]
    async fn telegram_links_are_built_only_from_safe_words() {
        let link = r#"{"token":"tok_1-a","poll_secret":"sec","bot_username":"LibreGate_App","expires_in":300}"#;
        let (mut good, _) = api(&[(200, link)]).await;
        let started = serde_json::to_value(good.telegram_start().await.unwrap()).unwrap();
        assert_eq!(started["webUrl"], "https://t.me/LibreGate_App?start=webauth_tok_1-a");
        assert_eq!(
            started["appUrl"],
            "tg://resolve?domain=LibreGate_App&start=webauth_tok_1-a"
        );

        let (mut bad, _) = api(&[(200, &link.replace("LibreGate_App", "x/../y?z"))]).await;
        assert_eq!(bad.telegram_start().await.unwrap_err(), Fault::Server);
    }

    #[tokio::test]
    async fn polling_waits_through_trouble_and_stops_on_a_verdict() {
        for (code, body, expected) in [
            (202, r#"{"detail":"Waiting for confirmation"}"#, SignIn::Waiting),
            (429, "{}", SignIn::Waiting),
            (500, "{}", SignIn::Waiting),
            (200, "<html>blocked</html>", SignIn::Waiting),
            (410, "{}", SignIn::Expired),
            (403, "{}", failed(Fault::Refused)),
        ] {
            let (mut api, _) = api(&[(code, body)]).await;
            assert_eq!(api.telegram_poll("t", "s").await, expected, "{code} {body}");
        }

        let list = r#"{"subscriptions":[]}"#;
        let (mut api, _) = api(&[(200, SESSION), (200, list), (200, "{}")]).await;
        let empty = SignIn::SignedIn {
            subscriptions: vec![],
            withheld: false,
        };
        assert_eq!(api.telegram_poll("t", "s").await, empty);
    }

    #[test]
    fn only_links_of_our_service_give_an_identifier() {
        for (link, expected) in [
            ("https://start.libregate.xyz/Ab3_dE-9", Some("Ab3_dE-9")),
            ("https://libregate.xyz/sub/Ab3_dE-9/?x=1#y", Some("Ab3_dE-9")),
            ("http://start.libregate.xyz/Ab3_dE-9", None),
            ("https://start.libregate.xyz/", None),
            ("https://start.libregate.xyz/a%2Fb", None),
            ("https://libregate.xyz.evil.com/Ab3_dE-9", None),
            ("https://notlibregate.xyz/Ab3_dE-9", None),
            ("https://libregate.xyz@evil.com/Ab3_dE-9", None),
            ("not a link", None),
        ] {
            assert_eq!(short_uuid(link).as_deref(), expected, "{link}");
        }
    }

    #[tokio::test]
    async fn the_balance_is_asked_by_the_identifier_alone() {
        let (mut api, seen) = api(&[(200, r#"{"balance_kopeks":-35050}"#)]).await;
        assert_eq!(api.balance("Ab3").await, Ok(Some(-35050)));
        let seen = seen.lock().unwrap().clone();
        assert!(seen[0].starts_with("POST /cabinet/balance/by-subscription "));
        assert!(seen[0].ends_with(r#"{"short_uuid":"Ab3"}"#));
        assert!(!seen[0].to_lowercase().contains("authorization:"));
    }

    #[tokio::test]
    async fn an_unknown_subscription_is_not_a_failure() {
        for (code, body, expected) in [
            (404, r#"{"detail":"Subscription not found"}"#, Ok(None)),
            (429, "{}", Err(Fault::TooManyAttempts)),
            (503, "{}", Err(Fault::Server)),
            (200, "{}", Err(Fault::Server)),
            (200, "<html>blocked</html>", Err(Fault::Unreachable)),
        ] {
            let (mut api, _) = api(&[(code, body)]).await;
            assert_eq!(api.balance("Ab3").await, expected, "{code} {body}");
        }
    }

    #[test]
    fn the_window_gets_the_shape_it_reads() {
        let failed = serde_json::to_value(failed(Fault::TooManyAttempts)).unwrap();
        assert_eq!(failed, json!({ "state": "failed", "fault": "tooManyAttempts" }));
        let started = serde_json::to_value(TelegramStart::Started {
            token: "t".into(),
            poll_secret: "s".into(),
            web_url: "w".into(),
            app_url: "a".into(),
            expires_in: 1,
        })
        .unwrap();
        assert_eq!(
            started,
            json!({ "state": "started", "token": "t", "pollSecret": "s", "webUrl": "w", "appUrl": "a", "expiresIn": 1 })
        );
    }
}
