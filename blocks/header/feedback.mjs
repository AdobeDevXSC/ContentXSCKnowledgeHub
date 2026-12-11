// Page ratings and comments, stored by the per-user-metadata service (feature
// "feedback", page scope) through the Edge Function's /api/kv proxy.

export const FEEDBACK_ENDPOINT = '/api/kv/feedback/page';
export const PUBLIC_AVATAR_ENDPOINT = '/api/kv/avatar/public';
export const MAX_COMMENT_LENGTH = 1000;
export const COMMENTS_PAGE_SIZE = 5;

const STAR_PATH = 'M10 2.5l2.32 4.7 5.18.75-3.75 3.66.89 5.16L10 14.33l-4.64 2.44.89-5.16L2.5 7.95l5.18-.75z';
const star = (filled) => `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="${STAR_PATH}"/></svg>`;

export function formatSummary(summary) {
  const count = Number(summary?.count) || 0;
  if (!count) return { text: 'Rate this page', label: 'No ratings yet. Rate this page' };
  const avg = (Number(summary.avg) || 0).toFixed(1);
  return {
    text: `${avg} (${count})`,
    label: `Rated ${avg} out of 5 by ${count} ${count === 1 ? 'person' : 'people'}. Go to feedback`,
  };
}

export function relativeTime(iso, now = Date.now()) {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return '';
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  const steps = [[60, 'second'], [60, 'minute'], [24, 'hour'], [30, 'day'], [12, 'month']];
  let value = seconds;
  for (let i = 0; i < steps.length; i += 1) {
    const [size, unit] = steps[i];
    if (value < size) {
      if (unit === 'second') return 'just now';
      return `${value} ${unit}${value === 1 ? '' : 's'} ago`;
    }
    value = Math.floor(value / size);
  }
  return `${value} year${value === 1 ? '' : 's'} ago`;
}

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

const ERROR_MESSAGES = {
  401: 'Your session ended. Sign in again to leave feedback.',
  403: 'You can’t do that.',
  413: `Comments can be up to ${MAX_COMMENT_LENGTH} characters.`,
  429: 'You’ve reached today’s comment limit for this page.',
};

export function createFeedbackClient(pageKey, fetchImpl = fetch) {
  const base = `${FEEDBACK_ENDPOINT}/${pageKey}`;
  const call = async (path, method = 'GET', json = undefined) => {
    const init = { method, credentials: 'same-origin', cache: 'no-store' };
    if (json !== undefined) {
      init.headers = { 'content-type': 'application/json' };
      init.body = JSON.stringify(json);
    }
    const response = await fetchImpl(`${base}${path}`, init);
    if (!response.ok) {
      const error = new Error(ERROR_MESSAGES[response.status] || 'Something went wrong. Try again.');
      error.status = response.status;
      throw error;
    }
    return response.status === 204 ? null : response.json();
  };
  const comment = (id) => `/comments/${encodeURIComponent(id)}`;
  return {
    load: () => call(''),
    rate: (stars) => call('/rating', 'PUT', { stars }),
    clearRating: () => call('/rating', 'DELETE'),
    post: (text) => call('/comments', 'PUT', { text }),
    edit: (id, text) => call(comment(id), 'PUT', { text }),
    remove: (id) => call(comment(id), 'DELETE'),
    report: (id) => call(`${comment(id)}/report`, 'PUT'),
    setHidden: (id, hidden) => call(`${comment(id)}/hidden`, 'PUT', { hidden }),
  };
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, className = '') {
  const b = el('button', `pf-btn ${className}`.trim(), label);
  b.type = 'button';
  return b;
}

/**
 * Adds the rating badge to the page title and the "Was this helpful?" section to
 * the end of `main`. Everything stays hidden until the first load succeeds.
 */
export function mountPageFeedback({
  main, heading, client, fetchImpl = fetch,
}) {
  let state = {
    summary: { avg: 0, count: 0 }, mine: null, comments: [], canModerate: false,
  };
  let shown = COMMENTS_PAGE_SIZE;
  const avatars = new Map();

  const badge = button('', 'page-feedback-badge');
  badge.hidden = true;

  const section = el('div', 'section page-feedback-section');
  section.hidden = true;
  const box = el('section', 'page-feedback');
  box.id = 'page-feedback';
  box.setAttribute('aria-labelledby', 'page-feedback-title');
  const title = el('h2', 'page-feedback-title', 'Was this helpful?');
  title.id = 'page-feedback-title';

  const ratingRow = el('div', 'page-feedback-rating');
  const ratingLabel = el('span', 'page-feedback-label', 'Your rating');
  const stars = el('div', 'page-feedback-stars');
  stars.setAttribute('role', 'group');
  stars.setAttribute('aria-label', 'Your rating');
  const starButtons = [1, 2, 3, 4, 5].map((n) => {
    const b = button('', 'page-feedback-star');
    b.dataset.stars = n;
    b.setAttribute('aria-label', `${n} star${n === 1 ? '' : 's'}`);
    stars.append(b);
    return b;
  });
  const clear = button('Clear', 'pf-link page-feedback-clear');
  const summaryText = el('span', 'page-feedback-summary');
  ratingRow.append(ratingLabel, stars, clear, summaryText);

  const form = el('form', 'page-feedback-form');
  const textareaId = 'page-feedback-text';
  const formLabel = el('label', 'page-feedback-label', 'Add a comment');
  formLabel.htmlFor = textareaId;
  const textarea = el('textarea');
  textarea.id = textareaId;
  textarea.rows = 3;
  textarea.maxLength = MAX_COMMENT_LENGTH;
  textarea.placeholder = 'Share a tip, correction or question';
  const formFoot = el('div', 'page-feedback-form-foot');
  const counter = el('span', 'page-feedback-counter', `0/${MAX_COMMENT_LENGTH}`);
  const postBtn = button('Post', 'pf-primary');
  postBtn.type = 'submit';
  postBtn.disabled = true;
  formFoot.append(counter, postBtn);
  form.append(formLabel, textarea, formFoot);

  const status = el('p', 'page-feedback-status');
  status.setAttribute('role', 'status');
  const list = el('ol', 'page-feedback-comments');
  const more = button('Show more', 'pf-link page-feedback-more');

  box.append(title, ratingRow, form, status, list, more);
  section.append(box);

  const say = (message) => { status.textContent = message || ''; };
  const guard = async (control, work) => {
    if (control) control.disabled = true;
    say('');
    try {
      await work();
    } catch (error) {
      say(error.message);
    } finally {
      if (control) control.disabled = false;
    }
  };

  async function avatarFor(nameKey) {
    if (!nameKey) return null;
    if (!avatars.has(nameKey)) {
      avatars.set(nameKey, fetchImpl(`${PUBLIC_AVATAR_ENDPOINT}/${nameKey}`, { credentials: 'same-origin' })
        .then((r) => (r.ok && (r.headers.get('content-type') || '').startsWith('image/') ? r.blob() : null))
        .then((blob) => (blob ? URL.createObjectURL(blob) : null))
        .catch(() => null));
    }
    return avatars.get(nameKey);
  }

  function renderRating() {
    const summary = formatSummary(state.summary);
    badge.innerHTML = `${star(Number(state.summary.count) > 0)}<span></span>`;
    badge.querySelector('span').textContent = summary.text;
    badge.setAttribute('aria-label', summary.label);
    badge.title = summary.label;
    const mine = Number(state.mine?.stars) || 0;
    starButtons.forEach((b, i) => {
      b.innerHTML = star(i < mine);
      b.classList.toggle('is-on', i < mine);
      b.setAttribute('aria-pressed', i + 1 === mine ? 'true' : 'false');
    });
    clear.hidden = !mine;
    summaryText.textContent = Number(state.summary.count) ? `Average ${formatSummary(state.summary).text}` : '';
  }

  function commentItem(c) {
    const li = el('li', `page-feedback-comment${c.hidden ? ' is-hidden' : ''}`);
    const avatar = el('span', 'page-feedback-avatar', initials(c.name));
    avatar.setAttribute('aria-hidden', 'true');
    avatarFor(c.nameKey).then((src) => {
      if (!src) return;
      const img = el('img');
      img.src = src;
      img.alt = '';
      avatar.replaceChildren(img);
    });
    const body = el('div', 'page-feedback-body');
    const meta = el('p', 'page-feedback-meta');
    meta.append(el('strong', '', c.name || 'Anonymous'));
    const time = el('time', '', ` · ${relativeTime(c.at)}${c.editedAt ? ' (edited)' : ''}`);
    time.dateTime = c.at;
    meta.append(time);
    if (c.hidden) meta.append(el('span', 'page-feedback-flag', ' · Hidden'));
    const text = el('p', 'page-feedback-text', c.text);
    const actions = el('div', 'page-feedback-actions');

    if (c.mine) {
      const editBtn = button('Edit', 'pf-link');
      editBtn.addEventListener('click', () => {
        const editor = el('textarea');
        editor.value = c.text;
        editor.maxLength = MAX_COMMENT_LENGTH;
        editor.rows = 3;
        editor.setAttribute('aria-label', 'Edit comment');
        const save = button('Save', 'pf-primary');
        const cancel = button('Cancel', 'pf-link');
        const editActions = el('div', 'page-feedback-actions');
        editActions.append(save, cancel);
        text.replaceWith(editor);
        actions.replaceWith(editActions);
        editor.focus();
        cancel.addEventListener('click', () => { editor.replaceWith(text); editActions.replaceWith(actions); });
        save.addEventListener('click', () => guard(save, async () => {
          const updated = await client.edit(c.id, editor.value.trim());
          Object.assign(c, updated);
          // eslint-disable-next-line no-use-before-define
          renderComments();
        }));
      });
      actions.append(editBtn);
    }
    if (c.mine || state.canModerate) {
      const del = button('Delete', 'pf-link');
      del.addEventListener('click', () => {
        // eslint-disable-next-line no-alert
        if (!window.confirm('Delete this comment?')) return;
        guard(del, async () => {
          await client.remove(c.id);
          state.comments = state.comments.filter((x) => x.id !== c.id);
          // eslint-disable-next-line no-use-before-define
          renderComments();
          say('Comment deleted.');
        });
      });
      actions.append(del);
    }
    if (state.canModerate) {
      const hide = button(c.hidden ? 'Unhide' : 'Hide', 'pf-link');
      hide.addEventListener('click', () => guard(hide, async () => {
        Object.assign(c, await client.setHidden(c.id, !c.hidden));
        // eslint-disable-next-line no-use-before-define
        renderComments();
      }));
      actions.append(hide);
      if (c.reports) actions.append(el('span', 'page-feedback-flag', `${c.reports} report${c.reports === 1 ? '' : 's'}`));
    }
    if (!c.mine) {
      const report = button(c.reported ? 'Reported' : 'Report', 'pf-link');
      report.disabled = Boolean(c.reported);
      report.addEventListener('click', () => guard(report, async () => {
        Object.assign(c, await client.report(c.id));
        if (c.hidden && !state.canModerate) {
          state.comments = state.comments.filter((x) => x.id !== c.id);
        }
        // eslint-disable-next-line no-use-before-define
        renderComments();
        say('Thanks. The comment was reported.');
      }));
      actions.append(report);
    }
    body.append(meta, text, actions);
    li.append(avatar, body);
    return li;
  }

  function renderComments() {
    list.replaceChildren(...state.comments.slice(0, shown).map(commentItem));
    more.hidden = state.comments.length <= shown;
  }

  starButtons.forEach((b) => b.addEventListener('click', () => guard(b, async () => {
    Object.assign(state, await client.rate(Number(b.dataset.stars)));
    renderRating();
    say('Thanks for rating this page.');
  })));
  clear.addEventListener('click', () => guard(clear, async () => {
    Object.assign(state, await client.clearRating());
    renderRating();
  }));
  textarea.addEventListener('input', () => {
    counter.textContent = `${textarea.value.length}/${MAX_COMMENT_LENGTH}`;
    postBtn.disabled = !textarea.value.trim();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const value = textarea.value.trim();
    if (!value) return;
    guard(postBtn, async () => {
      const created = await client.post(value);
      state.comments = [created, ...state.comments];
      textarea.value = '';
      textarea.dispatchEvent(new Event('input'));
      renderComments();
      say('Comment posted.');
    });
  });
  more.addEventListener('click', () => {
    shown += COMMENTS_PAGE_SIZE;
    renderComments();
  });
  badge.addEventListener('click', () => {
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    starButtons[0].focus({ preventScroll: true });
  });

  heading.append(badge);
  (main.querySelector(':scope > .main-content') || main).append(section);

  return client.load().then((data) => {
    state = { ...state, ...data };
    renderRating();
    renderComments();
    badge.hidden = false;
    section.hidden = false;
  }).catch(() => {
    badge.remove();
    section.remove();
  });
}
