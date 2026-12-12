# Knowledge Hub CDN configuration

Two hosts, two Edge Functions built from `edge-functions-knowledge-hub-cug/`:

| Host | CDN rule | Function (build) | EDS origin | Store keys |
|---|---|---|---|---|
| `stage.xscknowledgehub.adobe.com` | `route-stage-xscknowledgehub-cug` | `knowledge-hub-stage-cug` (`XSC_SITE=stage`) | `stage--contentxscknowledgehub--adobedevxsc.aem.live` | `XSC_*` |
| `xscknowledgehub.adobe.com` | `route-prod-xscknowledgehub-cug` | `knowledge-hub-prod-cug` (`XSC_SITE=prod`) | `main--contentxscknowledgehub--adobedevxsc.aem.live` | `XSC_PROD_*` |

Order matters. Before running the config pipeline:

1. Create every Cloud Manager **secret** variable listed in `edgeFunctions.yaml`.
   A missing one fails the deploy for every site on this CDN.
2. Deploy the production function (`knowledge-hub-prod-cug`) so the CDN rule's
   origin exists.

See `docs/production-deployment-runbook.md` for the full go-live steps.
