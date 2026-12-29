# Account Sign-in Implementation Plan

**Goal:** Add a subscription by signing in to a LibreGate account.

**Spec:** `docs/superpowers/specs/2026-12-29-account-login-design.md`

## Global constraints

- No password, token or email in logs, errors or files.
- UI text in all 13 locales; no Russian literals in Rust outside logs.
- Pasting a link keeps working without any request to the account API.

## Review focus

- Block page (HTML with 200) instead of the API: next route, then "unreachable".
- Subscription without a link: say so, do not claim there are no subscriptions.
- Dropped connection while polling: keep waiting, not an error.
- Window closed or sign-in cancelled while waiting: a late answer must not add anything.
- Import fails after sign-in: the list stays, retry without entering the password again.

## Tasks

- [x] **1. Backend.** `src-tauri/src/feat/account.rs` (API client, `SignIn`, `Fault`),
  `src-tauri/src/cmd/account.rs` (`account_login`, `account_telegram_start`,
  `account_telegram_poll`), `default_routes()` in `config/prfitem.rs`, caller-supplied
  `Content-Type` in `utils/network.rs`. Tests run against a local HTTP server.
- [x] **2. Frontend.** `src/utils/account-login.ts` (pure decisions, tested),
  `src/components/account/account-login.tsx`, wired into `home-simple.tsx` and
  `profile-viewer.tsx`; locale keys under `shared.account`.
- [x] **3. Docs.** README, update log, privacy policy (both languages where they exist).
- [x] **4. Verification.** Every check from `docs/BUILDING.md`, and the UI in a browser with a
  mocked backend.
