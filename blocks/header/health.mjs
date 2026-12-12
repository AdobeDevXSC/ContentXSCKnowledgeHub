// Content health: adoption and staleness signals per page, computed by the
// per-user-metadata service (feature "health") behind the /api/kv proxy.
// Shared by the owner banner (header) and the admin dashboard block.

import { favoriteKey, isFavoritablePage } from './favorites.mjs'; // eslint-disable-line import/extensions

export const HEALTH_ENDPOINT = '/api/kv/health';
export const SYNC_CHUNK = 200;
export const SYNC_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export const STATUSES = [
  { key: 'needs-attention', label: 'Needs attention' },
  { key: 'retire-candidate', label: 'Retire candidate' },
  { key: 'stale', label: 'Stale' },
  { key: 'no-owner', label: 'No owner' },
  { key: 'healthy', label: 'Healthy' },
];

// Site chrome and reusable fragments are not content pages, so they never need an owner.
const NON_CONTENT_RE = /(^|\/)(nav|footer)$|\/fragments\//;

export const isHealthTrackedPage = (path) => isFavoritablePage(path) && !NON_CONTENT_RE.test(path);

export const statusLabel = (key) => STATUSES.find((s) => s.key === key)?.label || key;

const ERROR_MESSAGES = {
  401: 'Your session ended. Sign in again.',
  403: 'Only page owners and Knowledge Hub admins can see content health.',
  404: 'This page is not tracked yet.',
};

export function createHealthClient(fetchImpl = fetch) {
  const call = async (path, method = 'GET', json = undefined) => {
    const init = { method, credentials: 'same-origin', cache: 'no-store' };
    if (json !== undefined) {
      init.headers = { 'content-type': 'application/json' };
      init.body = JSON.stringify(json);
    }
    const response = await fetchImpl(`${HEALTH_ENDPOINT}${path}`, init);
    if (!response.ok) {
      const error = new Error(ERROR_MESSAGES[response.status] || 'Something went wrong. Try again.');
      error.status = response.status;
      throw error;
    }
    return response.status === 204 ? null : response.json();
  };
  return {
    list: () => call(''),
    page: (key) => call(`/page/${encodeURIComponent(key)}`),
    review: (key, decision) => call(`/page/${encodeURIComponent(key)}/review`, 'PUT', { decision }),
    clearReview: (key) => call(`/page/${encodeURIComponent(key)}/review`, 'DELETE'),
    syncPages: (body) => call('/pages', 'PUT', body),
  };
}

export function daysSince(iso, now = Date.now()) {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((now - t) / 86400000));
}

export function formatDate(iso) {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '—';
  return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatRating(rating) {
  return rating?.count ? `${Number(rating.avg).toFixed(1)} (${rating.count})` : '—';
}

/** Whether the admin-synced page list is missing or older than a day. */
export function needsSync(syncedAt, now = Date.now()) {
  const t = Date.parse(syncedAt);
  return Number.isNaN(t) || now - t > SYNC_MAX_AGE_MS;
}

/** Page owners are the page's Authors. Accepts the service's `owners` array or a comma string. */
export function pageAuthors(page) {
  if (Array.isArray(page?.owners)) return page.owners;
  return String(page?.owner || '').split(',').map((a) => a.trim().replace(/\s+/g, ' ')).filter(Boolean);
}

const authorKey = (name) => String(name || '').normalize('NFKC').trim().replace(/\s+/g, ' ')
  .toLowerCase();

/** Reads Author and Review from a page's rendered head, for indexes without those columns. */
export function readPageMeta(html) {
  const meta = (name) => {
    const re = new RegExp(`<meta[^>]+name=["']${name}["'][^>]*>`, 'i');
    const tag = html.match(re)?.[0] || '';
    const value = tag.match(/content=["']([^"']*)["']/i)?.[1] || '';
    return value.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
  };
  return { author: meta('author'), review: meta('review') };
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next;
      next += 1;
      // eslint-disable-next-line no-await-in-loop
      out[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/** Every query-index row, following offset/limit paging. */
export async function fetchIndexRows(fetchImpl = fetch) {
  const rows = [];
  let offset = 0;
  for (;;) {
    // eslint-disable-next-line no-await-in-loop
    const response = await fetchImpl(`/query-index.json?offset=${offset}&limit=500`, { credentials: 'same-origin', cache: 'no-store' });
    if (!response.ok) throw new Error(`Could not read the page index (${response.status}).`);
    // eslint-disable-next-line no-await-in-loop
    const json = await response.json();
    const data = Array.isArray(json) ? json : json.data || [];
    rows.push(...data);
    offset += data.length;
    if (!data.length || Array.isArray(json) || offset >= (json.total || 0)) break;
  }
  return rows;
}

/**
 * Builds the page list the service tracks. Author (the page owners) and Review come from
 * index columns when the index has them, otherwise from each page's metadata.
 */
export async function buildPageList(rows, {
  fetchImpl = fetch, subtle, onProgress = () => {},
} = {}) {
  const seen = new Set();
  const pages = rows.filter((r) => {
    const path = typeof r.path === 'string' ? r.path : '';
    if (!path.startsWith('/') || seen.has(path) || !isHealthTrackedPage(path)) return false;
    seen.add(path);
    return true;
  });
  let done = 0;
  return mapLimit(pages, 6, async (row) => {
    let { author = undefined, review = undefined } = row;
    if (author === undefined || review === undefined) {
      try {
        const response = await fetchImpl(row.path, { credentials: 'same-origin', cache: 'no-store' });
        const meta = response.ok ? readPageMeta(await response.text()) : {};
        author ??= meta.author;
        review ??= meta.review;
      } catch (e) { /* keep the page with whatever the index had */ }
    }
    done += 1;
    onProgress(done, pages.length);
    return {
      key: await favoriteKey(row.path, subtle),
      path: row.path,
      title: row.title || '',
      owner: author || '',
      review: review || '',
      lastModified: row.lastModified || '',
    };
  });
}

export async function syncPages(client, pages, syncId = `s${Date.now().toString(36)}`) {
  let result = { saved: 0, skipped: 0, removed: 0 };
  for (let i = 0; i < pages.length || i === 0; i += SYNC_CHUNK) {
    const chunk = pages.slice(i, i + SYNC_CHUNK);
    const final = i + SYNC_CHUNK >= pages.length;
    // eslint-disable-next-line no-await-in-loop
    const r = await client.syncPages({ syncId, pages: chunk, final });
    result = {
      saved: result.saved + r.saved,
      skipped: result.skipped + r.skipped,
      removed: r.removed,
    };
  }
  return result;
}

/**
 * Applies the dashboard filters, most urgent status first.
 * `status` is a status key, 'flagged', or 'all'.
 */
export function filterPages(pages, {
  status = 'flagged', owner = '', section = '', query = '',
} = {}) {
  const q = query.trim().toLowerCase();
  const rank = (p) => {
    const i = STATUSES.findIndex((s) => s.key === p.status);
    return i < 0 ? STATUSES.length : i;
  };
  return pages.filter((p) => {
    if (status === 'flagged' && p.status === 'healthy') return false;
    if (!['flagged', 'all'].includes(status) && p.status !== status) return false;
    if (owner && !pageAuthors(p).some((a) => authorKey(a) === authorKey(owner))) return false;
    // eslint-disable-next-line no-use-before-define
    if (section && sectionOf(p.path) !== section) return false;
    return !q || `${p.title} ${p.path} ${pageAuthors(p).join(' ')}`.toLowerCase().includes(q);
  }).sort((a, b) => rank(a) - rank(b));
}

export function sectionOf(path) {
  return String(path || '').split('/').filter(Boolean)[0] || '';
}

export function toCsv(pages) {
  const cols = [
    ['Status', (p) => statusLabel(p.status)],
    ['Title', (p) => p.title],
    ['Path', (p) => p.path],
    ['Authors', (p) => pageAuthors(p).join(', ')],
    ['Rating', (p) => (p.rating?.count ? p.rating.avg : '')],
    ['Ratings', (p) => p.rating?.count || 0],
    ['Favorites', (p) => p.favorites],
    ['Comments', (p) => p.comments],
    ['Open reports', (p) => p.openReports],
    ['Last edit', (p) => p.lastModified || ''],
    ['Last activity', (p) => p.lastActivityAt || ''],
    ['Review', (p) => (p.review ? `${p.review.decision} by ${p.review.by} ${p.review.at}` : '')],
    ['Why flagged', (p) => (p.reasons || []).join('; ')],
  ];
  const cell = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.map(([h]) => h), ...pages.map((p) => cols.map(([, f]) => f(p)))]
    .map((r) => r.map(cell).join(',')).join('\n');
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const REVIEW_TEXT = {
  keep: 'Kept as is',
  update: 'Marked updated',
  retire: 'Retirement requested',
};

function renderBanner(box, data, client, key) {
  box.textContent = '';
  box.dataset.status = data.status;
  const healthy = data.status === 'healthy';
  const details = el('details', 'ch-details');
  details.open = !healthy;
  const summary = el('summary', 'ch-summary');
  summary.append(
    el('span', 'ch-eyebrow', `Page health · visible to you as ${data.isOwner ? 'owner' : 'admin'}`),
    el('span', `ch-pill ch-${data.status}`, data.label || statusLabel(data.status)),
  );
  details.append(summary);

  const stats = el('ul', 'ch-stats');
  const age = daysSince(data.lastModified);
  [
    [data.rating.count ? `${data.rating.avg.toFixed(1)} ★` : '—', data.rating.count ? `avg of ${data.rating.count} rating${data.rating.count === 1 ? '' : 's'}` : 'no ratings'],
    [String(data.favorites), data.favorites === 1 ? 'favorite' : 'favorites'],
    [String(data.comments), data.comments === 1 ? 'comment' : 'comments'],
    [String(data.openReports), data.openReports === 1 ? 'open report' : 'open reports'],
    [age === null ? '—' : String(age), 'days since last edit'],
  ].forEach(([value, label]) => {
    const li = el('li');
    li.append(el('strong', '', value), el('span', '', label));
    stats.append(li);
  });
  details.append(stats);

  if (data.reasons.length) {
    const reasons = el('ul', 'ch-reasons');
    data.reasons.forEach((r) => reasons.append(el('li', '', r)));
    details.append(reasons);
  }

  const status = el('p', 'ch-status');
  status.setAttribute('role', 'status');
  const actions = el('div', 'ch-actions');
  const act = (label, decision, primary = false) => {
    const btn = el('button', `ch-btn${primary ? ' ch-primary' : ''}`, label);
    btn.type = 'button';
    btn.addEventListener('click', async () => {
      if (decision === 'retire'
        // eslint-disable-next-line no-alert
        && !window.confirm('Ask a Knowledge Hub admin to retire this page? Nothing is unpublished automatically.')) return;
      actions.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      status.textContent = 'Saving…';
      try {
        const next = decision ? await client.review(key, decision) : await client.clearReview(key);
        renderBanner(box, next, client, key);
      } catch (error) {
        status.textContent = error.message;
        actions.querySelectorAll('button').forEach((b) => { b.disabled = false; });
      }
    });
    return btn;
  };
  actions.append(
    act('I updated it', 'update', !healthy),
    act('Keep as is', 'keep'),
    act('Retire', 'retire'),
  );
  if (data.review) actions.append(act('Undo review', null));
  if (data.comments) {
    const link = el('a', 'ch-link', 'Go to comments');
    link.href = '#page-feedback';
    actions.append(link);
  }
  details.append(actions, status);

  const reviewed = data.review
    ? `${REVIEW_TEXT[data.review.decision] || data.review.decision} by ${data.review.by} on ${formatDate(data.review.at)}`
    : 'never';
  details.append(el('p', 'ch-foot', `Authors: ${pageAuthors(data).join(', ') || 'not set'} · Reviewed: ${reviewed}`));
  box.append(details);
}

/** Shows the health banner under the h1 when the signed-in user owns the page or is an admin. */
export async function mountOwnerBanner({
  main, heading, pathname, client = createHealthClient(),
}) {
  if (main.querySelector('.content-health-banner')) return null;
  const key = await favoriteKey(pathname);
  let data;
  try {
    data = await client.page(key);
  } catch (error) {
    return null;
  }
  const box = el('section', 'content-health-banner');
  box.setAttribute('aria-label', 'Page health');
  renderBanner(box, data, client, key);
  heading.after(box);
  return box;
}
