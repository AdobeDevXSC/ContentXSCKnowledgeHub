# Security Review — XSC Knowledge Hub (v2.0 pre-release)

**Date:** 2026-12-10 · **Scope:** `https://stage.xscknowledgehub.adobe.com`,
`https://main--contentxscknowledgehub--adobedevxsc.aem.live`, the Okta Edge Function
(`edge-functions-knowledge-hub-cug/`), CDN config (`config-eds/`), site scripts and
GitHub workflows. Method: source review plus non-destructive live checks.

## Findings

| # | Severity | Area | Finding | Status |
|---|---|---|---|---|
| C1 | 🔴 Critical | `src/okta.js` | The login transaction cookie (`cug_tx`), issued to anyone by `/auth/login`, was signed with the session secret and accepted as `cug_session`, bypassing Okta. | **Fixed** |
| M1 | 🟡 Medium | `src/okta.js` | Open redirect: `returnTo=/%09/evil.example` passed the `//` check, and browsers strip the tab. | **Fixed** |
| L1 | ⚪ Low | `src/index.js` | No `X-Content-Type-Options`, framing, `Referrer-Policy` or `Permissions-Policy` headers. | **Fixed** |
| L2 | ⚪ Low | per-user-metadata | Page owners and author avatars are matched by Okta display name, so two people with the same name share them. | Deferred |
| L3 | ⚪ Low | `src/index.js` | POST, PUT and DELETE were forwarded to the origin before the session check. | **Fixed** |
| I1 | Info | `.hlxignore` | Edge Function source and `config-eds/` were served by the site. | **Fixed** |
| I2 | Info | EDS media | Stage images load without sign-in if the URL is known (needed for the public `/home`; URLs are unguessable hashes). | Accepted |
| I3 | Info | `src/index.js` | 503 responses named missing secrets. | **Fixed** |
| I4 | Info | `src/okta.js` | Logout is a GET (logout CSRF); sessions are stateless and can't be revoked before expiry. | Deferred |
| I5 | Info | `.github/workflows/on-publish.yml` | Request data was interpolated into a shell command. | **Fixed** |
| I6 | Info | CDN | HSTS lacks `includeSubDomains`. | Deferred (CDN-managed) |
| I7 | Info | GitHub | The repository is public: docs, analytics IDs, and employee emails in `scripts/user-links.mjs`. | Owner decision |

## Fixes

- **C1:** `src/lib/session.js` adds a `typ` claim. Login cookies are `tx`, sessions are `session`. `getSession` accepts only `typ: session` with `sub` and `email`; the callback accepts only `typ: tx`. Id tokens without `sub` or `email` are rejected. Tests: `test/session.test.mjs`.
- **M1:** `safeReturnTo` rejects control characters and backslashes, resolves the value against the site origin, requires the same origin and returns only path, query and hash. It is applied when the login starts and again after the callback.
- **L1:** `src/lib/security-headers.js` adds `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin` and a restrictive `Permissions-Policy` to every response. Tests: `test/security-headers.test.mjs`.
- **L3:** methods other than GET and HEAD need a session; otherwise the function returns 401 without contacting the origin.
- **I1:** `.hlxignore` excludes `edge-functions-*/*` and `config-eds/*`.
- **I3:** 503 bodies say "Service temporarily unavailable."; details go to function logs.
- **I5:** the workflow passes values through `env:` and builds JSON with `jq`.

**Deployment impact:** both Edge Functions must be redeployed. Existing session cookies have no `typ`, so every user signs in again once.

## Backlog

- **L2:** key owners and avatars by Okta `sub` or email in per-user-metadata, and send email in page metadata or a lookup.
- **I4:** make logout a POST with a CSRF token; add a server-side session version to allow revocation.
- **I6:** request `includeSubDomains` from the CDN configuration if Adobe allows it for `adobe.com` subdomains.
- **I7:** decide whether the repository should be private, and move employee email lists out of the repo.
