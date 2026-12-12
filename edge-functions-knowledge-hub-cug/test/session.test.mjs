import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signHS256, verifyHS256 } from '../src/jwt.js';
import {
  SESSION_TYP, TX_TYP, asSession, asTx, safeReturnTo,
} from '../src/lib/session.js';

const secret = 'x'.repeat(32);
const exp = () => Math.floor(Date.now() / 1000) + 600;

test('a login (tx) cookie is not accepted as a session', async () => {
  const tx = await signHS256({
    typ: TX_TYP, state: 's', nonce: 'n', verifier: 'v', returnTo: '/', exp: exp(),
  }, secret);
  assert.equal(asSession(await verifyHS256(tx, secret)), null);
  assert.ok(asTx(await verifyHS256(tx, secret)));
});

test('sessions need the session type, a user id and an email', async () => {
  const valid = {
    typ: SESSION_TYP, sub: '00u1', email: 'a@adobe.com', exp: exp(),
  };
  assert.ok(asSession(await verifyHS256(await signHS256(valid, secret), secret)));
  const invalid = [
    { ...valid, typ: undefined },
    { ...valid, sub: '' },
    { ...valid, email: undefined },
    { state: 's', returnTo: '/', exp: exp() },
  ];
  await Promise.all(invalid.map(async (payload) => {
    assert.equal(asSession(await verifyHS256(await signHS256(payload, secret), secret)), null);
  }));
});

test('a session cookie is not accepted as a login transaction', () => {
  assert.equal(asTx({ typ: SESSION_TYP, sub: '1', email: 'a@adobe.com' }), null);
});

test('returnTo keeps same-site paths', () => {
  assert.equal(safeReturnTo('/aem/sites/page?x=1#top'), '/aem/sites/page?x=1#top');
  assert.equal(safeReturnTo('/'), '/');
});

test('returnTo rejects off-site redirects, including browser-stripped characters', () => {
  [
    null,
    'https://evil.example/',
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example/x',
    '/\n/evil.example',
    '/\r/evil.example',
    '/\u0000/evil.example',
    ['javascript', 'alert(1)'].join(':'),
  ].forEach((value) => assert.equal(safeReturnTo(value), '/', String(value)));
});
