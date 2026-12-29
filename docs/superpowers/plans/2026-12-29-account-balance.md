# Account Balance Implementation Plan

**Goal:** Show the LibreGate account balance on the home screen with a top-up button.

**Spec:** `docs/superpowers/specs/2026-12-29-account-balance-design.md`

## Review Focus

- Another provider's subscription, or a look-alike host (`libregate.xyz.evil.com`): no request, no block.
- The answer for the previous subscription after switching: must not be shown for the new one.
- Zero and negative balances: shown as amounts, not as "—".
- Link reissued in the cabinet (404): "—", button works.

## Task 1: endpoint (`telegram-bot`)

- [x] Tests in `tests/cabinet/test_balance_by_subscription.py`: amount only; 404 for unknown,
      blocked owner and two owners; 422 for a malformed identifier; 429 over the limit.
- [x] `POST /balance/by-subscription` in `app/cabinet/routes/balance.py`,
      `SubscriptionBalanceRequest` / `SubscriptionBalanceResponse` in `schemas/balance.py`.

## Task 2: command (`desktop-app`, Rust)

- [x] Tests in `feat/account.rs`: identifier extraction by host; request shape; refusals give no amount.
- [x] `account::balance(uid) -> Option<i64>`, command `account_balance`.

## Task 3: home screen block

- [x] Tests in `src/utils/account-balance.test.ts`: `isLibreGateSubscription(url)`, `balanceText(kopeks)`.
- [x] `src/components/home/balance-card.tsx` in both home pages, 13 locales.
- [x] Privacy policy (both languages), `UPDATELOG.md`.
