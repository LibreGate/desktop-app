use super::{CmdResult, StringifyErr as _};
use crate::config::Config;
use crate::feat::account::{self, SignIn, TelegramStart};

/// Sign in with email and password; the answer is the account's subscriptions.
#[tauri::command]
pub async fn account_login(email: String, password: String) -> CmdResult<SignIn> {
    Ok(account::login(&email, &password).await)
}

#[tauri::command]
pub async fn account_telegram_start() -> CmdResult<TelegramStart> {
    Ok(account::telegram_start().await)
}

#[tauri::command]
pub async fn account_telegram_poll(token: String, poll_secret: String) -> CmdResult<SignIn> {
    Ok(account::telegram_poll(&token, &poll_secret).await)
}

/// Balance in kopeks of the account behind the profile's subscription.
#[tauri::command]
pub async fn account_balance(uid: String) -> CmdResult<Option<i64>> {
    let link = {
        let profiles = Config::profiles().await.latest_arc();
        profiles.get_item(&uid).stringify_err()?.url.clone()
    };
    let Some(link) = link else {
        return Ok(None);
    };
    account::balance(&link)
        .await
        .map_err(|fault| format!("account balance: {fault:?}").into())
}
