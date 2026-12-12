import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withSecurityHeaders } from '../src/lib/security-headers.js';

test('adds browser security headers and keeps the response', async () => {
  const response = withSecurityHeaders(new Response('ok', {
    status: 201,
    headers: { 'content-type': 'text/plain', 'x-frame-options': 'ALLOWALL' },
  }));
  assert.equal(response.status, 201);
  assert.equal(await response.text(), 'ok');
  assert.equal(response.headers.get('content-type'), 'text/plain');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.ok(response.headers.get('permissions-policy'));
});
