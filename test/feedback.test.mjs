import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createFeedbackClient, formatSummary, initials, relativeTime,
} from '../blocks/header/feedback.mjs'; // eslint-disable-line import/extensions

test('formatSummary shows a call to action until the page is rated', () => {
  assert.equal(formatSummary({ avg: 0, count: 0 }).text, 'Rate this page');
  assert.equal(formatSummary({ avg: 4.56, count: 23 }).text, '4.6 (23)');
  assert.match(formatSummary({ avg: 5, count: 1 }).label, /by 1 person\./);
});

test('relativeTime and initials', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  assert.equal(relativeTime('2026-12-10T11:59:30Z', now), 'just now');
  assert.equal(relativeTime('2026-12-10T11:00:00Z', now), '1 hour ago');
  assert.equal(relativeTime('2026-12-07T12:00:00Z', now), '3 days ago');
  assert.equal(relativeTime('bad', now), '');
  assert.equal(initials('Yuji  Nakagawa'), 'YN');
  assert.equal(initials('cher'), 'C');
  assert.equal(initials(''), '?');
});

test('client calls the page feedback API and maps errors to messages', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push([init.method, url, init.body]);
    if (url.endsWith('/comments') && init.method === 'POST') return new Response('{}', { status: 429 });
    return init.method === 'DELETE' ? new Response(null, { status: 204 }) : Response.json({ ok: true });
  };
  const client = createFeedbackClient('pabc', fetchImpl);
  assert.deepEqual(await client.rate(4), { ok: true });
  assert.equal(await client.remove('id 1'), null);
  await client.report('x1');
  await assert.rejects(client.post('hi'), (e) => e.status === 429 && /comment limit/.test(e.message));
  assert.deepEqual(calls, [
    ['PUT', '/api/kv/feedback/page/pabc/rating', '{"stars":4}'],
    ['DELETE', '/api/kv/feedback/page/pabc/comments/id%201', undefined],
    ['POST', '/api/kv/feedback/page/pabc/comments/x1/report', undefined],
    ['POST', '/api/kv/feedback/page/pabc/comments', '{"text":"hi"}'],
  ]);
});
