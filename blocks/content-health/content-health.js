import {
  STATUSES, buildPageList, createHealthClient, fetchIndexRows, filterPages, formatDate,
  formatRating, needsSync, pageAuthors, sectionOf, statusLabel, syncPages, toCsv,
} from '../header/health.mjs'; // eslint-disable-line import/extensions

const FILTERS = [
  { key: 'flagged', label: 'All flagged' },
  ...STATUSES.filter((s) => s.key !== 'healthy'),
  { key: 'all', label: 'All pages' },
];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function option(value, label) {
  const o = el('option', '', label);
  o.value = value;
  return o;
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = el('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function errorText(error) {
  if (error.status === 403) return 'Content health is available to Knowledge Hub admins only.';
  if (error.status === 401) return 'Sign in to see content health.';
  return `Content health is unavailable right now${error.status ? ` (${error.status})` : ''}. Try again later.`;
}

/**
 * Admin dashboard for content health. Reads every tracked page from the service and
 * refreshes the tracked page list from the query index when it is older than a day.
 */
export default async function decorate(block) {
  block.textContent = '';
  const client = createHealthClient();
  const state = {
    status: 'all', owner: '', section: '', query: '',
  };
  let data = null;

  const head = el('div', 'ch-head');
  const headText = el('div');
  const meta = el('p', 'ch-meta');
  headText.append(el('h1', '', 'Content health'), meta);
  const syncBtn = el('button', 'ch-btn', 'Refresh page list');
  syncBtn.type = 'button';
  head.append(headText, syncBtn);

  const notice = el('p', 'ch-notice');
  notice.setAttribute('role', 'status');
  const tiles = el('div', 'ch-tiles');
  const controls = el('div', 'ch-controls');
  controls.hidden = true;
  const chips = el('div', 'ch-chips');
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', 'Status');
  const ownerSel = el('select', 'ch-select');
  ownerSel.setAttribute('aria-label', 'Author');
  const sectionSel = el('select', 'ch-select');
  sectionSel.setAttribute('aria-label', 'Section');
  const search = el('input', 'ch-search');
  search.type = 'search';
  search.placeholder = 'Search pages…';
  search.setAttribute('aria-label', 'Search pages');
  const csvBtn = el('button', 'ch-btn', 'Download CSV');
  csvBtn.type = 'button';
  controls.append(chips, ownerSel, sectionSel, search, csvBtn);

  const tableWrap = el('div', 'ch-table-wrap');
  const table = el('table', 'ch-table');
  const headRow = el('tr');
  ['Status', 'Page', 'Authors', 'Rating', 'Favs', 'Reports', 'Last edit', 'Why flagged'].forEach((h) => {
    const th = el('th', '', h);
    th.scope = 'col';
    headRow.append(th);
  });
  const thead = el('thead');
  thead.append(headRow);
  const tbody = el('tbody');
  table.append(thead, tbody);
  tableWrap.append(table);
  tableWrap.hidden = true;
  const foot = el('p', 'ch-foot');
  block.append(head, notice, tiles, controls, tableWrap, foot);

  function renderTable() {
    const rows = filterPages(data.pages, state);
    tbody.textContent = '';
    rows.forEach((p) => {
      const tr = el('tr');
      const status = el('td');
      status.append(el('span', `ch-pill ch-${p.status}`, statusLabel(p.status)));
      const page = el('td', 'ch-page');
      const link = el('a', '', p.title || p.path);
      link.href = p.path;
      page.append(link, el('span', 'ch-path', p.path));
      const why = el('td', 'ch-why', p.reasons.join(' · ') || '—');
      if (p.review) {
        why.append(el('span', 'ch-review', `Review: ${p.review.decision} by ${p.review.by}, ${formatDate(p.review.at)}`));
      }
      tr.append(
        status,
        page,
        el('td', '', pageAuthors(p).join(', ') || '—'),
        el('td', '', formatRating(p.rating)),
        el('td', 'ch-num', String(p.favorites)),
        el('td', 'ch-num', String(p.openReports)),
        el('td', '', formatDate(p.lastModified)),
        why,
      );
      tbody.append(tr);
    });
    if (!rows.length) {
      const tr = el('tr');
      const td = el('td', 'ch-empty', 'No pages match these filters.');
      td.colSpan = 8;
      tr.append(td);
      tbody.append(tr);
    }
    foot.textContent = `Showing ${rows.length} of ${data.pages.length} pages. Thresholds: per-user-metadata config/apps.json, knowledge-hub.health.`;
    chips.querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.key === state.status));
    });
  }

  function render() {
    const { counts, pages } = data;
    const synced = data.syncedAt ? new Date(data.syncedAt).toLocaleString() : 'never';
    meta.textContent = `${pages.length} pages · page list refreshed ${synced} · statuses are live`;
    tiles.textContent = '';
    STATUSES.forEach((s) => {
      const tile = el('button', `ch-tile ch-tile-${s.key}`);
      tile.type = 'button';
      tile.append(el('strong', '', String(counts[s.key] || 0)), el('span', '', s.label));
      tile.addEventListener('click', () => {
        state.status = s.key === 'healthy' ? 'all' : s.key;
        renderTable();
      });
      tiles.append(tile);
    });

    const flagged = pages.filter((p) => p.status !== 'healthy').length;
    chips.textContent = '';
    FILTERS.forEach((f) => {
      let n = counts[f.key] || 0;
      if (f.key === 'flagged') n = flagged;
      if (f.key === 'all') n = pages.length;
      const chip = el('button', 'ch-chip', `${f.label} (${n})`);
      chip.type = 'button';
      chip.dataset.key = f.key;
      chip.addEventListener('click', () => {
        state.status = f.key;
        renderTable();
      });
      chips.append(chip);
    });

    const byKey = new Map();
    pages.flatMap(pageAuthors).forEach((a) => {
      if (!byKey.has(a.toLowerCase())) byKey.set(a.toLowerCase(), a);
    });
    const owners = [...byKey.values()].sort((a, b) => a.localeCompare(b));
    ownerSel.replaceChildren(option('', 'Author: any'), ...owners.map((o) => option(o, o)));
    ownerSel.value = owners.includes(state.owner) ? state.owner : '';
    const sections = [...new Set(pages.map((p) => sectionOf(p.path)).filter(Boolean))].sort();
    sectionSel.replaceChildren(option('', 'Section: any'), ...sections.map((s) => option(s, s)));
    sectionSel.value = sections.includes(state.section) ? state.section : '';
    controls.hidden = false;
    tableWrap.hidden = false;
    renderTable();
  }

  async function load() {
    data = await client.list();
    render();
  }

  async function sync() {
    syncBtn.disabled = true;
    try {
      notice.textContent = 'Reading the page index…';
      const rows = await fetchIndexRows();
      const pages = await buildPageList(rows, {
        onProgress: (done, total) => { notice.textContent = `Reading page metadata ${done} of ${total}…`; },
      });
      notice.textContent = `Saving ${pages.length} pages…`;
      const result = await syncPages(client, pages);
      const removed = result.removed ? `, ${result.removed} removed` : '';
      notice.textContent = `Page list refreshed: ${result.saved} pages tracked${removed}.`;
      await load();
    } catch (error) {
      notice.textContent = `Could not refresh the page list. ${error.message}`;
    } finally {
      syncBtn.disabled = false;
    }
  }

  ownerSel.addEventListener('change', () => {
    state.owner = ownerSel.value;
    // An author's healthy pages would be hidden by a status filter.
    if (state.owner) state.status = 'all';
    renderTable();
  });
  sectionSel.addEventListener('change', () => { state.section = sectionSel.value; renderTable(); });
  search.addEventListener('input', () => { state.query = search.value; renderTable(); });
  csvBtn.addEventListener('click', () => {
    const name = `content-health-${new Date().toISOString().slice(0, 10)}.csv`;
    download(name, toCsv(filterPages(data.pages, state)));
  });
  syncBtn.addEventListener('click', sync);

  notice.textContent = 'Loading…';
  try {
    await load();
    notice.textContent = '';
    if (needsSync(data.syncedAt)) await sync();
  } catch (error) {
    syncBtn.hidden = true;
    notice.textContent = errorText(error);
  }
}
