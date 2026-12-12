import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publicOrigin, withPublicOrigin } from '../src/lib/public-origin.js';
import { SITES, siteForRequest } from '../src/sites.js';

test('uses the Stage site origin instead of the Edge Function request origin', () => {
  const site = siteForRequest(
    { headers: new Headers({ host: SITES.stage.PUBLIC_HOST }) },
    new URL('https://internal.example/'),
  );
  const env = withPublicOrigin({ OKTA_CLIENT_ID: 'client-id' }, site);
  const edgeFunctionUrl = new URL(
    'https://edgefunction-p153659-d524473-knowledge-hub-stage-cug.adobeaemcloud.com/auth/login',
  );

  assert.equal(publicOrigin(env, edgeFunctionUrl), 'https://stage.xscknowledgehub.adobe.com');
});
