---
name: security
description: payload-shop's security rules and check — login and accounts (password, Google sign-in, sessions, roles), public endpoints (access, IDOR, rate limits, input), money and webhooks, secrets, personal data, uploads, headers, vulnerable packages and the VPS. Use BEFORE adding or changing a login, an endpoint, an upload, a webhook, a field with personal data or a new outside service; run it as a check when the user types /security, before a client goes live and after updating packages.
---

<!-- Security rules and routine. Earlier review: docs/roadmap-done.md «Security review» (2026-12-09); tests/smoke/security.spec.ts keeps its fixes. -->

# /security

As a rule book: read §1 before writing the code. As a check: §2. Never attack the live site: read-only requests there,
write attempts only on the smoke copy (:3100) or the demo copy. Never print key values: only set / empty / test.

## 1. Rules

**Accounts and sign-in**
- Staff may have a second step (lib/twoStep.server askSecondStep on Users beforeLogin). A new way to give out a login cookie
  must run that hook or refuse staff, as Google sign-in does.
- Login cookie: HttpOnly, Secure on https, SameSite=Lax (collections/Users). Wrong passwords stop per address
  (lib/publicLimits.server: 6 per account, 30 in all in 10 minutes; Payload's own lock is the second line); login, reset and register answers don't tell whether an address has an account.
- `roles` and `_verified` are written only by the owner or the server. A changed e-mail is confirmed again.
- Any sign-in through another service (Google): authorization code + PKCE; `state` and `nonce` in a short HttpOnly
  cookie, used once; the id_token's signature, `iss`, `aud`, `exp`, `nonce` checked on the server; the account is found by
  Google's `sub`, not by e-mail. An existing account is linked only when Google says `email_verified` AND our own
  account's e-mail is confirmed; an unconfirmed one was maybe made by someone else: its password is replaced and its
  sessions are closed before linking. Staff accounts never sign in or get linked this way. A changed e-mail
  unlinks the outside account and cancels reset links (lib/userHooks.server): both would open the next owner's cabinet. Return address after
  login: only a path of our site.
- The session after such a sign-in is made by Payload's own functions (with its session id), never a home-made JWT.

**Endpoints**
- Role first (`can`), then input through `lib/api.server` readers, then lib. A buyer's document is read with
  `overrideAccess: false, user` or by a signed link (lib/sign.server); an id in the request is never enough.
- Every public POST has a rate limit (lib/http.server) and a size limit; anything that sends a letter, SMS or costs
  money (AI) has a limit per IP AND per address / phone.
- GET never changes anything. Redirect targets: our paths only. Staff-typed URLs: lib/safeFetch.server.
- Raw SQL: values only through drizzle's `sql` template.

**Money**: prices, discounts, stock counted on the server; webhooks check the signature, amount, currency and repeat
answers; order state only through lib/checkout/stageRules.

**Output**: `esc` in letters; `dangerouslySetInnerHTML` only for our own JSON-LD / sanitized text; JSON-LD escapes `<`.

**Uploads**: type by content, size limit, random name, SVG and HTML never served from our address as pages.

**Secrets and personal data**: keys only in .env (600), never in `NEXT_PUBLIC_*`, logs, errors or the admin; a new field
with a buyer's data gets `access.read`, a retention period and a line in the privacy page.

**Guest copy**: a new endpoint that writes must stay closed there (tests/int/guest); GUEST_ADMIN never on a live shop.

## 2. Check

Independent steps run side by side.
1. `pnpm audit --prod` — for each high: does our code reach it, is there a fixed version; no blind major upgrades.
2. `git log -p --all -S` / grep for keys in the repo and in the built browser files (.next/static): names only.
3. Agent `security-check` on the range since the last review (its date is in docs/ROADMAP «Security»).
4. `pnpm test:smoke` includes security.spec.ts and roles.spec.ts. Every fixed hole gets a test there.
5. Live, read-only: headers, http → https, /api/users, /api/orders, /api/graphql without a login, source maps, .env, .git.
6. VPS, read-only: sshd (keys only), ufw (22, 80, 443), app only on 127.0.0.1, .env and DB 600, automatic updates,
   backups outside the server, reboot-required.

Fix what is confirmed in the same pass, high first; write the date, range and accepted risks into docs/ROADMAP.

## Gotchas

- Payload shows a collection's list to anyone with ANY read access: a custom view with overrideAccess checks the role itself.
- A POST with a method-override header becomes a GET (GraphQL opened that way on the guest copy, 2026-12-23).
- Rate limits live in the memory of one process: a restart resets them; behind Cloudflare set BEHIND_CLOUDFLARE=1.
