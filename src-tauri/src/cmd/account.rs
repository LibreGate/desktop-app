use super::CmdResult;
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
