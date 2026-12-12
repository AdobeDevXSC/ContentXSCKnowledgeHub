# XSC Knowledge Hub v2.0 — Production Deployment Runbook

Go-live of `https://xscknowledgehub.adobe.com` (Okta sign-in, per-user features,
production analytics). Do the steps in order; each phase ends with a check.

| Item | Value |
|---|---|
| Repository | `AdobeDevXSC/ContentXSCKnowledgeHub` (`stage` → `main`) |
| Cloud Manager | Program `153659`, IMS org `708E423B67F3C2050A495C27@AdobeOrg` |
| Production host | `xscknowledgehub.adobe.com` → CDN rule `route-prod-xscknowledgehub-cug` |
| Production function | `knowledge-hub-prod-cug` (build with `XSC_SITE=prod`) |
| Production origin | `main--contentxscknowledgehub--adobedevxsc.aem.live` |
| Okta issuer | `https://adobe.okta.com` |
| Access group | `GRP-XSCKNOWLEDGEHUB` |
| Analytics | Datastream `9c15e2f4-56ab-4f26-8d3d-c34762e6d5d9` → report suite `aemshowcase2xscknowledgehubprod` |

> **Order matters.** Cloud Manager secrets must exist **before** the config
> pipeline runs (a missing one fails the deploy for every site on the CDN), and
> the production function must be deployed before its CDN rule goes live.

---

## Phase 0 — Pre-checks (day before)

- [ ] CI is green on `stage` (`gh run list -R AdobeDevXSC/ContentXSCKnowledgeHub -b stage -L 1`).
- [ ] `stage` contains the security fixes (commit `0a3a474` or later): sign-in cookie typing, `returnTo` check, security headers.
- [ ] Remove test data from the shared per-user data service (stage and production share it):
  - Demo ratings and the `[Demo]` comment on `/aem/sites/why-edge-vs-headless`.
  - Any other test comments or ratings made during stage QA.
- [ ] Decide whether the repository stays **public** (docs, analytics IDs and the edge-function source are readable on GitHub). Making it private is a GitHub setting and doesn't affect Edge Delivery.

## Phase 1 — Okta app

Stage and production share **one** Okta OIDC Web application. Each function sends its own `redirect_uri`, so the app only needs both URIs on its allow list.

- [x] Sign-in redirect URIs: `https://xscknowledgehub.adobe.com/auth/callback` and `https://stage.xscknowledgehub.adobe.com/auth/callback`.
- [ ] Grant type: Authorization Code (the function uses PKCE and a client secret).
- [ ] Scopes: `openid profile email groups address`.
- [ ] Assignment: group `GRP-XSCKNOWLEDGEHUB` only. Membership grants access to both stage and production.
- [ ] No sign-out redirect is needed (logout is local).
- [ ] Keep the client ID and client secret in your password manager. Never paste them into chat, tickets or Git.

**Check:** the app lists both redirect URIs and shows `GRP-XSCKNOWLEDGEHUB` under Assignments.

## Phase 2 — Refresh group membership (bulk import)

Catch SCs who joined since the first import.

1. Run the AD query for the SC org: `Who "ORG-JFIGUEIR-ALL"`.
2. Turn the output into a comma-delimited list of user IDs or emails (GitHub Copilot can do this from the raw output).
3. In the **Adobe IAM Portal**, open `GRP-XSCKNOWLEDGEHUB` → bulk add → paste the list → submit.
4. Re-adding existing members is harmless; review any rejected entries (leavers, contractors).

**Check:** the group's member count went up by roughly the number of new hires; spot-check one new hire.

## Phase 3 — Cloud Manager secrets

In Cloud Manager (program 153659), where the stage `XSC_*` variables live, add these **secret** variables:

| Variable | Value |
|---|---|
| `XSC_PROD_OKTA_ISSUER` | `https://adobe.okta.com` |
| `XSC_PROD_OKTA_CLIENT_ID` | Shared Okta app client ID (same value as `XSC_OKTA_CLIENT_ID`) |
| `XSC_PROD_OKTA_CLIENT_SECRET` | Shared Okta app client secret (same value as `XSC_OKTA_CLIENT_SECRET`) |
| `XSC_PROD_SESSION_SECRET` | New random value, at least 32 characters: `openssl rand -base64 48` (don't reuse stage's) |
| `XSC_PROD_SITE_TOKEN` | EDS site-authentication token that can read `main--contentxscknowledgehub--adobedevxsc.aem.live` |
| `XSC_PROD_KV_SECRET` | Same value as the per-user-metadata action's `KV_SECRET_KNOWLEDGE_HUB` (same as stage's `XSC_KV_SECRET`) |

**Check:** all six names exist and are spelled exactly as above (they are referenced by `config-eds/edgeFunctions.yaml`).

To confirm the site token works on `main`:

```sh
curl -s -o /dev/null -w '%{http_code}\n' -H "authorization: token $TOKEN" \
  https://main--contentxscknowledgehub--adobedevxsc.aem.live/home
# expect 200
```

## Phase 4 — Redeploy stage with the security fixes

From a checkout of `stage`, in `edge-functions-knowledge-hub-cug/` (aio context: XSC Showcase org, AEM Administrator profile):

```sh
npm ci && npm test
aio aem edge-functions build          # prints "site: stage"
aio aem edge-functions deploy knowledge-hub-stage-cug
```

**Check on stage** (everyone signs in again once, because old session cookies are rejected):

The checks use GET (`-D - -o /dev/null`), not `curl -I`: the function only serves GET, so a HEAD request returns 401 or 405. Allow about a minute after a deploy before checking.

```sh
curl -s -D - -o /dev/null -H 'accept: text/html' https://stage.xscknowledgehub.adobe.com/home | grep -i -E 'x-content-type-options|x-frame-options|referrer-policy'
curl -s -D - -o /dev/null 'https://stage.xscknowledgehub.adobe.com/auth/login?returnTo=/%09/evil.example' | grep -i location
# sign in in a browser, then confirm you return to a stage page, not evil.example
```

## Phase 5 — Promote code to `main`

- [ ] Open a PR `stage` → `main`; review the diff; merge with a **merge commit** (keeps history for rollback).
- [ ] `main` already contains the stage-into-main merge, so no conflicts are expected.
- [ ] Wait for the AEM Code Sync to publish code to `main--…`.

**Check:** `curl -s -o /dev/null -w '%{http_code}\n' -H "authorization: token $TOKEN" https://main--contentxscknowledgehub--adobedevxsc.aem.live/scripts/martech-config.mjs` returns 200, and the file has only `xscknowledgehub.adobe.com` in `DATASTREAMS`.

## Phase 6 — Deploy the production function

From a checkout of `main`, in `edge-functions-knowledge-hub-cug/`:

```sh
npm ci && npm test
XSC_SITE=prod aio aem edge-functions build    # must print "site: prod"
aio aem edge-functions deploy knowledge-hub-prod-cug
```

> Never deploy a `prod` build to `knowledge-hub-stage-cug` or the reverse. A
> mismatched build answers 404 for its host (it fails closed), so redeploy the
> correct build if that happens.

## Phase 7 — Run the config pipeline

- [ ] Run the Cloud Manager **config pipeline** for `/config-eds` from the branch it is configured for (`cdn.yaml` adds `route-prod-xscknowledgehub-cug`; `edgeFunctions.yaml` registers `knowledge-hub-prod-cug` and the `XSC_PROD_*` secrets).
- [ ] Confirm the custom domain `xscknowledgehub.adobe.com` and its certificate are active in Cloud Manager (DNS already points to `cdn.adobeaemcloud.com`).

**Check:**

```sh
curl -s -D - -o /dev/null -H 'accept: text/html' https://xscknowledgehub.adobe.com/   # 302 → /home
curl -s -D - -o /dev/null -H 'accept: text/html' https://xscknowledgehub.adobe.com/home  # 200, with the security headers
curl -s -D - -o /dev/null https://xscknowledgehub.adobe.com/auth/login | grep -i location
# location: https://adobe.okta.com/... redirect_uri=https%3A%2F%2Fxscknowledgehub.adobe.com%2Fauth%2Fcallback
```

A `503 Service temporarily unavailable` means a secret is missing or misnamed;
`aio aem edge-functions tail-logs knowledge-hub-prod-cug` lists which.

## Phase 8 — Analytics

- [ ] In Data Collection, confirm datastream `9c15e2f4-…` maps to report suite `aemshowcase2xscknowledgehubprod`.
- [ ] Open `https://xscknowledgehub.adobe.com` with the **Adobe Experience Platform Debugger** (or Assurance). Expect an `interact` call to `edge.adobedc.net` with that datastream ID, the page view, and block impressions after scrolling.
- [ ] On stage, expect **no** `interact` calls (stage is off until it has its own datastream).
- [ ] Next day: page views for the production host appear in the report suite.

## Phase 9 — Smoke test (signed in, production)

- [ ] Sign in as a group member → lands on `/` with your name in the header.
- [ ] `/auth/me` shows `authenticated: true` and your email.
- [ ] A non-member is refused by Okta (app not assigned).
- [ ] Profile menu: avatar upload, add and remove a favorite, add and remove a link.
- [ ] Rate a page, post and delete a comment.
- [ ] Admin: `/tools/content-health/index.html` loads, **Refresh page list** works, a page you author shows the **Page health** banner.
- [ ] Sign out → returns to `/home`.
- [ ] `main--…aem.live` still answers 401 without the token (origin stays closed).

## Phase 10 — Content and comms

- [ ] Publish the **Release versions** page under The Hub Program and the v2.0 release notes.
- [ ] Author the **Sign up** modal text on `/home` and publish.
- [ ] Optional: in the site config editor, set `cdn.prod.host` to `xscknowledgehub.adobe.com` so Sidekick's **Live** link and the sitemap use the public host. Leave `cdn.prod.type` unset (the CDN is Adobe-managed).
- [ ] Announce the new URL; old `main--…aem.live` links require Sidekick login and should be updated.

---

## Rollback

| Problem | Action |
|---|---|
| Production function broken | Redeploy the previous build of `knowledge-hub-prod-cug`, or remove `route-prod-xscknowledgehub-cug` from `cdn.yaml` and rerun the config pipeline (host returns to 401). |
| Bad code on `main` | `git revert -m 1 <merge-commit>` on `main` via PR; Code Sync republishes. |
| Okta problems | Fix the app's redirect URI or assignment; no deploy needed. Users can't reach content until it is fixed. |
| Analytics wrong | Clear `PROD_DATASTREAM_ID` in `scripts/martech-config.mjs` on `main` to stop collection. |

## Owners and follow-ups

- Content health weekly digest email: V2 backlog (needs an SMTP service).
- Match owners and avatars by email instead of display name: backlog (see `SECURITY-REVIEW.md`).
- Stage datastream for stage analytics: optional.
