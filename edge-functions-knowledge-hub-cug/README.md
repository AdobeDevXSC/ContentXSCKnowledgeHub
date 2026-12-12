# Knowledge Hub CUG Edge Function

This package adapts the reference Okta CUG Edge Function. One source tree
builds two separate functions; the build-time `XSC_SITE` setting selects which
(see `src/sites.js`). Each build serves exactly one host and fails closed (404)
for any other.

| | Stage (`XSC_SITE=stage`, default) | Production (`XSC_SITE=prod`) |
|---|---|---|
| Function | `knowledge-hub-stage-cug` | `knowledge-hub-prod-cug` |
| Public host | `stage.xscknowledgehub.adobe.com` | `xscknowledgehub.adobe.com` |
| EDS origin | `stage--contentxscknowledgehub--adobedevxsc.aem.live` | `main--contentxscknowledgehub--adobedevxsc.aem.live` |
| OIDC callback | `https://stage.xscknowledgehub.adobe.com/auth/callback` | `https://xscknowledgehub.adobe.com/auth/callback` |
| Okta app | Stage app | Separate production app |
| Store keys | `XSC_*` | `XSC_PROD_*` |

Both Okta apps use issuer `https://adobe.okta.com` and are assigned to
`GRP-XSCKNOWLEDGEHUB`.

The function proxies its host to the fixed EDS origin, forwards the EDS
site token only to that origin, strips CUG response headers, and enforces the
existing `x-aem-cug-*` headers. The Okta application's access-group assignment
limits who can authenticate; page-level CUG policies continue to come from the
protected content.

An unauthenticated HTML navigation to the protected root (`/`) redirects to
`/home`, which is served from the public `home.docx` EDS document. The function
allows unauthenticated HTML navigations to that exact path through the CUG
check; a signed-in request to `/home` redirects to the normal `/` homepage.
All other protected paths continue through the existing CUG policy checks.
Author and publish `home.docx` through DA before relying on the public landing
page.

## Secure configuration

Set these values in Adobe's secure configuration stores. Do not commit the
values or paste secrets into chat. The stores are shared by every function,
so the production build reads the same keys with an `XSC_PROD_` prefix (for
example `XSC_PROD_OKTA_CLIENT_ID`). The list below uses the Stage names.

`secret_default` (sourced from Cloud Manager secret variables by
`config-eds/edgeFunctions.yaml`):

- `XSC_OKTA_ISSUER` (`https://adobe.okta.com`)
- `XSC_OKTA_CLIENT_ID`
- `XSC_OKTA_CLIENT_SECRET`
- `XSC_SESSION_SECRET` (at least 32 characters)
- `XSC_SITE_TOKEN` (the site-authentication token for the EDS origin)
- `XSC_KV_SECRET` (optional; enables `/api/kv/*`, see below)

Optional `XSC_OKTA_SCOPES` and `XSC_OKTA_GROUPS_CLAIM` values can be added to
`config_default`.

The function fails closed with HTTP 503 when required configuration is missing.
Logout is local-only because the Adobe corporate self-service app does not
provide a sign-out redirect URI. App assignment restricts who can sign in; if
page CUG policies require group membership claims, configure the corresponding
Okta custom claim as well. The screenshot's app settings do not currently show
a groups custom claim.

For local builds, copy `.env.example` to `.env`; the build script embeds only
the non-secret issuer, client ID, scopes, and group-claim setting into an
ignored generated file. Client secrets, session secrets, and the site token are
never embedded and must be provided through Adobe's secure stores. Do not
commit `.env` or generated build output.

## Per-user metadata (`/api/kv/*`)

Requests to `/api/kv/*` are handled by the function, not the EDS origin. It
requires a signed-in Okta session and forwards the request to the App Builder
`per-user-metadata/kv` action (repository `ynaka-adobe/per-user-metadata`) as app
`knowledge-hub`. The caller is identified by the session email, and each
request is HMAC-signed with `XSC_KV_SECRET`. The session's Okta display name is
also signed and sent as `x-kv-name`, so the service can publish the user's avatar
for `GET /api/kv/avatar/public/{nameKey}` (used for author avatars on pages). Supported methods are `GET`, `PUT`
and `DELETE`. Cross-origin writes are rejected, as are bodies larger than 300 KB.

- `XSC_KV_SECRET` (`secret_default`) must equal the action's
  `KV_SECRET_KNOWLEDGE_HUB`. Without it, `/api/kv/*` returns 503 and the rest of
  the site is unaffected.
- `XSC_KV_URL` (optional, `config_default`) overrides the default Production
  action URL.

Examples: `GET /api/kv/favorites/user`, `PUT /api/kv/links/user/{key}` with a
JSON body, `PUT /api/kv/avatar/user/image` with an image body.

## Build and tests

```sh
npm install
npm test
npm run build        # Stage
npm run build:prod   # production (XSC_SITE=prod)
```

Deploy with the aio CLI (AEM Administrator product profile and
`aio aem edge-functions setup` required). Always build for the function you
deploy; the build prints the site it targets.

```sh
aio aem edge-functions build && aio aem edge-functions deploy knowledge-hub-stage-cug
XSC_SITE=prod aio aem edge-functions build && aio aem edge-functions deploy knowledge-hub-prod-cug
```

`config-eds/cdn.yaml` routes each host to its function, and
`config-eds/edgeFunctions.yaml` registers both functions and their secrets.
See `docs/production-deployment-runbook.md`.
