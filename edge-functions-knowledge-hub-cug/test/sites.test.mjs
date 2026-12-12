import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SITES, resolveSite, siteForRequest, siteKey,
} from '../src/sites.js';

const request = (headers = {}) => ({ headers: new Headers(headers) });
const { stage, prod } = SITES;

test('defaults to the Stage site and matches only the Stage hostname', () => {
  const site = siteForRequest(
    request({ host: stage.PUBLIC_HOST }),
    new URL('https://internal.example/'),
  );
  assert.deepEqual(site, {
    host: 'stage.xscknowledgehub.adobe.com',
    PUBLIC_ORIGIN: 'https://stage.xscknowledgehub.adobe.com',
    ORIGIN_HOSTNAME: 'stage--contentxscknowledgehub--adobedevxsc.aem.live',
  });
});

test('prefers the forwarded public host and normalizes case and port', () => {
  const site = siteForRequest(
    request({ 'x-forwarded-host': 'STAGE.XSCKNOWLEDGEHUB.ADOBE.COM:443' }),
    new URL('https://internal.example/'),
  );
  assert.equal(site.host, stage.PUBLIC_HOST);
});

test('the Stage build does not match production, EDS origins, or lookalikes', () => {
  [
    'xscknowledgehub.adobe.com',
    'stage--contentxscknowledgehub--adobedevxsc.aem.live',
    'stage.xscknowledgehub.adobe.com.evil.example',
  ].forEach((host) => {
    assert.equal(siteForRequest(request({ host }), new URL(`https://${host}/`)), null);
  });
});

test('the production build serves only xscknowledgehub.adobe.com from main', () => {
  const site = siteForRequest(
    request({ host: 'xscknowledgehub.adobe.com' }),
    new URL('https://internal.example/'),
    resolveSite('prod'),
  );
  assert.deepEqual(site, {
    host: 'xscknowledgehub.adobe.com',
    PUBLIC_ORIGIN: 'https://xscknowledgehub.adobe.com',
    ORIGIN_HOSTNAME: 'main--contentxscknowledgehub--adobedevxsc.aem.live',
  });
  [
    'stage.xscknowledgehub.adobe.com',
    'main--contentxscknowledgehub--adobedevxsc.aem.live',
    'xscknowledgehub.adobe.com.evil.example',
  ].forEach((host) => {
    assert.equal(siteForRequest(request({ host }), new URL(`https://${host}/`), prod), null);
  });
});

test('resolves the build site and its store keys', () => {
  assert.equal(resolveSite(undefined), stage);
  assert.equal(resolveSite(' PROD '), prod);
  assert.throws(() => resolveSite('dev'), /Unknown XSC_SITE/);
  assert.equal(siteKey(stage, 'XSC_OKTA_CLIENT_ID'), 'XSC_OKTA_CLIENT_ID');
  assert.equal(siteKey(prod, 'XSC_OKTA_CLIENT_ID'), 'XSC_PROD_OKTA_CLIENT_ID');
  assert.equal(siteKey(prod, 'XSC_SITE_TOKEN'), 'XSC_PROD_SITE_TOKEN');
});
