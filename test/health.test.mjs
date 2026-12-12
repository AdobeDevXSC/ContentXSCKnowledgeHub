import { test } from 'node:test';
import assert from 'node:assert/strict';
import { favoriteKey } from '../blocks/header/favorites.mjs'; // eslint-disable-line import/extensions
import {
  buildPageList, fetchIndexRows, filterPages, needsSync, readPageMeta, syncPages, toCsv,
} from '../blocks/header/health.mjs'; // eslint-disable-line import/extensions

const respond = (body, { status = 200, text = false } = {}) => ({
  ok: status < 400,
  status,
  json: async () => body,
  text: async () => (text ? body : JSON.stringify(body)),
});

test('readPageMeta reads author and review from page head', () => {
  const html = '<head><meta content="Evergreen" name="review"><meta name="author" content="Pat O&#39;Neil, Sam Lee"></head>';
  assert.deepEqual(readPageMeta(html), { author: "Pat O'Neil, Sam Lee", review: 'Evergreen' });
  assert.deepEqual(readPageMeta('<head></head>'), { author: '', review: '' });
});

test('needsSync is true when never synced or older than a day', () => {
  const now = Date.parse('2026-06-02T00:00:00Z');
  assert.equal(needsSync(null, now), true);
  assert.equal(needsSync('2026-06-01T12:00:00Z', now), false);
  assert.equal(needsSync('2026-05-31T12:00:00Z', now), true);
});

test('fetchIndexRows follows offset paging', async () => {
  const calls = [];
  const rows = await fetchIndexRows(async (url) => {
    calls.push(url);
    const offset = Number(new URL(url, 'https://x').searchParams.get('offset'));
    const data = offset === 0
      ? Array.from({ length: 500 }, (_, i) => ({ path: `/p${i}` }))
      : [{ path: '/last' }];
    return respond({ total: 501, data });
  });
  assert.equal(rows.length, 501);
  assert.equal(calls.length, 2);
});

test('buildPageList keeps tracked pages and falls back to page metadata', async () => {
  const fetched = [];
  const pages = await buildPageList([
    { path: '/a', title: 'A', lastModified: 1700000000 },
    { path: '/a', title: 'dup' },
    { path: '/', title: 'Home' },
    { path: '/tools/x', title: 'Tool' },
    { path: '/nav', title: 'Nav' },
    { path: '/aem/footer', title: 'Footer' },
    { path: '/aem/non-nav/fragments/cards', title: 'Fragment' },
    {
      path: '/b', title: 'B', author: 'Bo Smith, Al Jones', review: '',
    },
  ], {
    fetchImpl: async (url) => {
      fetched.push(url);
      return respond('<meta name="author" content="Ann Lee">', { text: true });
    },
  });
  assert.deepEqual(fetched, ['/a']);
  assert.deepEqual(pages.map((p) => [p.path, p.owner, p.lastModified]), [
    ['/a', 'Ann Lee', 1700000000],
    ['/b', 'Bo Smith, Al Jones', ''],
  ]);
  assert.equal(pages[0].key, await favoriteKey('/a'));
});

test('syncPages sends chunks and marks only the last one final', async () => {
  const bodies = [];
  const client = {
    syncPages: async (body) => {
      bodies.push(body);
      return { saved: body.pages.length, skipped: 0, removed: body.final ? 2 : 0 };
    },
  };
  const pages = Array.from({ length: 450 }, (_, i) => ({ key: `k${i}` }));
  const result = await syncPages(client, pages, 'sync1');
  assert.deepEqual(bodies.map((b) => [b.pages.length, b.final, b.syncId]), [
    [200, false, 'sync1'], [200, false, 'sync1'], [50, true, 'sync1'],
  ]);
  assert.deepEqual(result, { saved: 450, skipped: 0, removed: 2 });
  bodies.length = 0;
  await syncPages(client, [], 'sync2');
  assert.deepEqual(bodies.map((b) => [b.pages.length, b.final]), [[0, true]]);
});

test('filterPages applies status, author, section and search', () => {
  const pages = [
    {
      path: '/xsc-resources/a', title: 'Alpha', owners: ['Ann Lee', 'Bo Smith'], status: 'stale',
    },
    {
      path: '/xsc-resources/b', title: 'Beta', owners: [], status: 'healthy',
    },
    {
      path: '/events/c', title: 'Gamma', owner: 'Cy Park, bo  smith', status: 'needs-attention',
    },
  ];
  const paths = (f) => filterPages(pages, f).map((p) => p.path);
  assert.deepEqual(paths({}), ['/events/c', '/xsc-resources/a']);
  assert.deepEqual(paths({ status: 'all', section: 'xsc-resources' }), ['/xsc-resources/a', '/xsc-resources/b']);
  assert.deepEqual(paths({ status: 'stale' }), ['/xsc-resources/a']);
  assert.deepEqual(paths({ status: 'all', owner: 'ann lee' }), ['/xsc-resources/a']);
  assert.deepEqual(paths({ status: 'all', owner: 'Bo Smith' }), ['/events/c', '/xsc-resources/a']);
  assert.deepEqual(paths({ status: 'all', query: 'cy park' }), ['/events/c']);
  assert.deepEqual(paths({ status: 'all', query: 'gam' }), ['/events/c']);
});

test('toCsv quotes values that need it', () => {
  const csv = toCsv([{
    status: 'stale',
    title: 'Say "hi", all',
    path: '/a',
    owners: ['Ann Lee', 'Bo Smith'],
    rating: { avg: 4.5, count: 2 },
    favorites: 3,
    comments: 1,
    openReports: 0,
    lastModified: '2025-01-01T00:00:00.000Z',
    reasons: ['Not edited in 17 months', 'Quiet'],
    review: null,
  }]).split('\n');
  assert.deepEqual(csv[0].split(',').slice(0, 4), ['Status', 'Title', 'Path', 'Authors']);
  assert.equal(csv[1], 'Stale,"Say ""hi"", all",/a,"Ann Lee, Bo Smith",4.5,2,3,1,0,2025-01-01T00:00:00.000Z,,,Not edited in 17 months; Quiet');
});
