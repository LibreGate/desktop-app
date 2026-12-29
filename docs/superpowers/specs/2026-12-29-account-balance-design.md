# Account balance: design

Status: approved on 2026-12-29.

## Intent

A LibreGate user sees the account balance on the home screen and gets to the top-up page
in one click, so that running out of money is noticed before the subscription ends.

## Goals

- A balance block under the subscription card, in both home modes, for LibreGate
  subscriptions only.
- "Top up" opens `https://web.libregate.xyz/balance/top-up` in the browser.
- Works for every LibreGate subscription, also one added by link.

## Non-goals

Paying inside the app, transaction history, a persistent session, signing the browser in.

## Approaches

1. **Ask by subscription (chosen).** The server returns the balance of the account that owns
   the subscription. Nothing secret is added to the computer and no sign-in is needed.
   Whoever has the subscription link can see the balance.
2. Persistent session. Only the signed-in person sees the balance, but a session lives 7 days
   and refreshing does not extend it, tokens need protected storage on three operating
   systems, and subscriptions added by link get no balance.

## Decisions

- Server (`telegram-bot`): `POST /cabinet/balance/by-subscription`, body
  `{"short_uuid": "..."}`, answer `{"balance_kopeks": 35000}` and nothing else. The
  identifier is in the body so that it does not get into access logs. Limited to 30 requests
  a minute per IP. Unknown, ambiguous and inactive accounts all give the same 404.
- A subscription is LibreGate's when its address is https on `libregate.xyz` or a subdomain.
  Nothing is sent for any other subscription.
- The window passes the profile uid; the Rust side reads the address and sends only its last
  path segment, over the same routes as sign-in.
- Asked on start and on return to the window, at most once a minute after an answer.
  When a request fails, the last known amount stays; if there is none, "—" is shown. The button always works.
- The server part has to be deployed first; until then the block shows "—".
