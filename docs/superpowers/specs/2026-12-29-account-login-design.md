# Account sign-in: design

Status: approved on 2026-12-29.

## Intent

A LibreGate user signs in with their account and gets the subscription added, without
fetching the subscription link from the web cabinet first. Pasting the link stays as an
independent fallback for when sign-in does not work.

## Goals

- Sign in with email and password, or through the Telegram bot (accounts created in the
  bot have no password).
- One subscription is added at once; with several, the user picks one.
- Registration and password reset open in the browser (web.libregate.xyz, @LibreGate_App).
- Available on the welcome screen and in the "add subscription" dialog.

## Non-goals

Balance, renewal, registration inside the app, OAuth providers, a persistent session.

## Approaches

1. **One-time sign-in (chosen).** Sign in, read the subscription list, revoke the session.
   Nothing secret is stored. If the link is reissued in the cabinet, the user signs in again.
2. Persistent session. Would allow showing balance and renewal, but needs protected token
   storage on three operating systems. Can be added later.
3. Email only. Smaller, but useless for accounts created in the bot.

## Decisions

- API base: `https://bot.libregate.xyz/cabinet`. Requests are made by the Rust side and try
  the same routes as a subscription download: directly, through the core, through a foreign
  system proxy.
- The password and session tokens are never stored or logged. The refresh token is revoked
  as soon as the subscription list has been read, also when reading it failed.
- An answer that is not JSON (a provider's block page) counts as no answer: the next route
  is tried.
- The server answers 401 both for a wrong password and for an account without one, so that
  message also points to Telegram sign-in.
- Telegram: `deeplink/request`, open `t.me/<bot>?start=webauth_<token>`, poll every 3 s until
  confirmed or expired. The server refuses this for administrator accounts (403).
