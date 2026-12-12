/*
 * One source tree builds two separate Edge Functions. XSC_SITE (build time)
 * selects which public host a build serves, which EDS origin it proxies to,
 * and which prefix its store keys use. Cloud Manager config and secret stores
 * are shared by every function, so production keys are XSC_PROD_*.
 */
export const SITES = {
  stage: {
    name: 'stage',
    PUBLIC_HOST: 'stage.xscknowledgehub.adobe.com',
    ORIGIN_HOSTNAME: 'stage--contentxscknowledgehub--adobedevxsc.aem.live',
    keyPrefix: 'XSC_',
  },
  prod: {
    name: 'prod',
    PUBLIC_HOST: 'xscknowledgehub.adobe.com',
    ORIGIN_HOSTNAME: 'main--contentxscknowledgehub--adobedevxsc.aem.live',
    keyPrefix: 'XSC_PROD_',
  },
};

export function resolveSite(name) {
  const key = String(name || 'stage').trim().toLowerCase();
  const site = SITES[key];
  if (!site) throw new Error(`Unknown XSC_SITE '${name}'; expected stage or prod`);
  return site;
}

// Maps a canonical key such as XSC_OKTA_CLIENT_ID to the site's store key.
export const siteKey = (site, key) => key.replace(/^XSC_/, site.keyPrefix);

const normalizeHost = (value) => String(value || '')
  .split(',')[0]
  .trim()
  .toLowerCase()
  .replace(/:\d+$/, '');

export function siteForRequest(request, url, site = SITES.stage) {
  const candidates = [
    request.headers.get('x-forwarded-host'),
    request.headers.get('x-original-host'),
    request.headers.get('host'),
    url.hostname,
  ];
  const host = candidates.map(normalizeHost).find((candidate) => candidate === site.PUBLIC_HOST);
  return host ? {
    host,
    PUBLIC_ORIGIN: `https://${site.PUBLIC_HOST}`,
    ORIGIN_HOSTNAME: site.ORIGIN_HOSTNAME,
  } : null;
}
