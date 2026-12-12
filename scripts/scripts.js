import {
  loadHeader,
  loadFooter,
  decorateButtons,
  decorateIcons,
  decorateSections,
  decorateBlocks,
  decorateTemplateAndTheme,
  waitForFirstImage,
  loadSection,
  loadSections,
  loadCSS,
  getMetadata,
  buildBlock,
} from './aem.js';

// eslint-disable-next-line import/extensions
import { decorateAnonymousHome, isAnonymousHomePath } from './anonymous-home.mjs';
import { initFormModal } from './form-modal.mjs'; // eslint-disable-line import/extensions
import './uikit.min.js';
import './uikit-icons.min.js';

/**
 * Turns `/widgets/...` links into widget blocks.
 * @param {Element} main The container element
 */
function buildWidgetAutoBlocks(main) {
  const widgetLinks = [...main.querySelectorAll('a[href*="/widgets/"]')];
  widgetLinks.forEach((link) => {
    if (link.closest('.widget')) return;
    const newLink = link.cloneNode(true);
    const widgetBlock = buildBlock('widget', { elems: [newLink] });
    const p = link.closest('p');
    if (
      p
      && p.querySelectorAll('a').length === 1
      && p.querySelector('a') === link
      && p.textContent.trim() === link.textContent.trim()
    ) {
      p.replaceWith(widgetBlock);
    } else {
      link.replaceWith(widgetBlock);
    }
  });
}

function toggleLeftNav() {
  // Per-page toggle only — not persisted, so every page loads with the nav
  // expanded (see loadLeftNav).
  document.body.classList.toggle('leftnav-collapsed');
}

/**
 * Groups all top-level content sections into a single vertical `.main-content`
 * container. `main` is a horizontal flex row on desktop (so the left nav can sit
 * beside the content); without this wrapper every section authored after a
 * section break becomes its own flex column and the sections fan out
 * horizontally. Wrapping them keeps content stacked vertically beside the nav.
 * Safe to run after `decorateSections` (which needs direct children) because
 * `loadSection`/`loadSections` locate sections with descendant selectors.
 * @param {Element} main
 */
function wrapMainContent(main) {
  if (main.querySelector(':scope > .main-content')) return;
  const sections = [...main.querySelectorAll(':scope > .section')];
  if (!sections.length) return;
  const contentWrapper = document.createElement('div');
  contentWrapper.className = 'main-content';
  main.insertBefore(contentWrapper, sections[0]);
  sections.forEach((section) => contentWrapper.append(section));
}

async function loadLeftNav(main) {
  // Always load expanded so every article opens with the nav visible; the
  // collapse toggle is per-page and intentionally not persisted.
  const wrapper = document.createElement('div');
  wrapper.className = 'leftnav-wrapper';

  const aside = document.createElement('aside');
  aside.className = 'leftnav-container';
  const block = document.createElement('div');
  block.className = 'block leftnav';
  aside.append(block);

  const collapseBtn = document.createElement('button');
  collapseBtn.type = 'button';
  collapseBtn.className = 'leftnav-collapse-btn';
  collapseBtn.setAttribute('aria-label', 'Collapse navigation');
  collapseBtn.innerHTML = '<svg class="leftnav-toggle-icon" width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path fill="currentColor" d="M17.5 1H2.5C1.12197 1 0 2.13599 0 3.53125L0 16.4688C0 17.864 1.12197 19 2.5 19H17.5C18.878 19 20 17.864 20 16.4688V3.53125C20 2.13599 18.878 1 17.5 1ZM1.66667 2.40625C1.66667 1.94152 2.04101 2.6875 2.5 2.6875H17.5C17.959 2.6875 18.3333 1.94152 18.3333 2.40625V2.125H1.66667V2.40625ZM1.66667 16.4688V2.6875H4.44444V17.3125H2.5C2.04101 17.3125 1.66667 16.9335 1.66667 16.4688ZM17.5 17.3125H6.11111V2.6875H18.3333V16.4688C18.3333 16.9335 17.959 17.3125 17.5 17.3125Z"></path><path fill="currentColor" d="M8.0763 10.6228C7.97614 10.396 7.97614 10.1402 8.0763 9.91336C8.12647 9.80006 8.19886 9.69764 8.29005 9.61215L10.9204 7.27118C11.3062 6.90863 11.9331 6.90863 12.3189 7.27118C12.7051 7.63281 12.7051 8.22059 12.3189 8.58222L11.3765 9.3407L14.9917 9.3407C15.5381 9.3407 15.9805 9.75635 15.9805 10.2681C15.9805 10.7799 15.5381 11.1956 14.9917 11.1956H11.3765L12.3188 11.954C12.7051 12.3157 12.7051 12.9034 12.3188 13.2651C12.126 13.4464 11.8726 13.537 11.6196 13.537C11.3667 13.537 11.1133 13.4464 10.9204 13.2651L8.29004 10.9241C8.19879 10.8386 8.12648 10.7362 8.0763 10.6228Z"></path></svg>';
  collapseBtn.addEventListener('click', toggleLeftNav);

  const expandBtn = document.createElement('button');
  expandBtn.type = 'button';
  expandBtn.className = 'leftnav-expand-btn';
  expandBtn.setAttribute('aria-label', 'Expand navigation');
  expandBtn.innerHTML = '<svg class="leftnav-toggle-icon" width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><g transform="translate(20 0) scale(-1 1)"><path fill="currentColor" d="M17.5 1H2.5C1.12197 1 0 2.13599 0 3.53125L0 16.4688C0 17.864 1.12197 19 2.5 19H17.5C18.878 19 20 17.864 20 16.4688V3.53125C20 2.13599 18.878 1 17.5 1ZM1.66667 2.40625C1.66667 1.94152 2.04101 2.6875 2.5 2.6875H17.5C17.959 2.6875 18.3333 1.94152 18.3333 2.40625V2.125H1.66667V2.40625ZM1.66667 16.4688V2.6875H4.44444V17.3125H2.5C2.04101 17.3125 1.66667 16.9335 1.66667 16.4688ZM17.5 17.3125H6.11111V2.6875H18.3333V16.4688C18.3333 16.9335 17.959 17.3125 17.5 17.3125Z"></path><path fill="currentColor" d="M8.0763 10.6228C7.97614 10.396 7.97614 10.1402 8.0763 9.91336C8.12647 9.80006 8.19886 9.69764 8.29005 9.61215L10.9204 7.27118C11.3062 6.90863 11.9331 6.90863 12.3189 7.27118C12.7051 7.63281 12.7051 8.22059 12.3189 8.58222L11.3765 9.3407L14.9917 9.3407C15.5381 9.3407 15.9805 9.75635 15.9805 10.2681C15.9805 10.7799 15.5381 11.1956 14.9917 11.1956H11.3765L12.3188 11.954C12.7051 12.3157 12.7051 12.9034 12.3188 13.2651C12.126 13.4464 11.8726 13.537 11.6196 13.537C11.3667 13.537 11.1133 13.4464 10.9204 13.2651L8.29004 10.9241C8.19879 10.8386 8.12648 10.7362 8.0763 10.6228Z"></path></g></svg>';
  expandBtn.addEventListener('click', toggleLeftNav);

  aside.prepend(collapseBtn);
  wrapper.append(aside, expandBtn);
  const contentContainer = main.querySelector(':scope > .main-content');
  main.insertBefore(wrapper, contentContainer || main.querySelector('.section'));

  // eslint-disable-next-line import/no-cycle
  const { default: decorate } = await import('../blocks/leftnav/leftnav.js');
  // Await the CSS so the nav has its constrained (scrollable) layout before
  // decorate measures it to scroll the active page into view.
  await loadCSS(`${window.hlx.codeBasePath}/blocks/leftnav/leftnav.css`);
  await decorate(block);
}

// ---------------------------------------------------------------------------
// Shared: map a content path to its top-level area label (used by the palette)
// ---------------------------------------------------------------------------

const SECTION_LABELS = {
  aem: 'AEM',
  'xsc-resources': 'XSC Resources',
  'annual-events': 'Annual Events',
};

function sectionLabelFromPath(path) {
  const seg = (path || '').split('/').filter(Boolean)[0] || '';
  if (SECTION_LABELS[seg]) return SECTION_LABELS[seg];
  return seg ? seg.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Page';
}

async function loadFonts() {
  await loadCSS(`${window.hlx.codeBasePath}/styles/fonts.css`);
  try {
    if (!window.location.hostname.includes('localhost')) sessionStorage.setItem('fonts-loaded', 'true');
  } catch (e) { /* do nothing */ }
}

export async function fetchPlaceholders() {
  const endpoint = '/placeholder.json';
  try {
    const resp = await fetch(endpoint);
    if (!resp.ok) throw new Error(`Failed to fetch placeholders: ${resp.status}`);
    return await resp.json();
  } catch (error) {
    console.error('Error fetching placeholder.json:', error);
    return null;
  }
}

function buildAutoBlocks(main) {
  try {
    const fragments = main.querySelectorAll('a[href*="/fragments/"]');
    if (fragments.length > 0) {
      // eslint-disable-next-line import/no-cycle
      import('../blocks/fragment/fragment.js').then(({ loadFragment }) => {
        fragments.forEach(async (fragment) => {
          try {
            const { pathname } = new URL(fragment.href);
            const frag = await loadFragment(pathname);
            fragment.parentElement.replaceWith(frag.firstElementChild);
          } catch (error) {
            console.error('Fragment loading failed', error);
          }
        });
      });
    }
    buildWidgetAutoBlocks(main);
  } catch (error) {
    console.error('Auto Blocking failed', error);
  }
}

// ---------------------------------------------------------------------------
// Open all links inside <main> (excluding .leftnav-container) in a new tab
// ---------------------------------------------------------------------------

// EDS internal-link hosts (*.aem.page, *.aem.live, *.hlx.page, *.hlx.live).
const EDS_HOST_RE = /\.(?:aem|hlx)\.(?:page|live)$/;

/**
 * The AEM/helix pipeline strips the domain from links whose host is an EDS
 * domain — assuming they are internal — so a link to ANOTHER EDS site ends up
 * pointing at the current domain. When the visible text kept the full URL (as
 * autolinked URLs do), restore it as the href.
 * @param {HTMLAnchorElement} link
 */
function restoreEdsLink(link) {
  const text = link.textContent.trim();
  if (!/^https?:\/\//i.test(text)) return;
  let textUrl;
  try {
    textUrl = new URL(text);
  } catch (e) {
    return;
  }
  if (EDS_HOST_RE.test(textUrl.hostname) && link.href !== textUrl.href) {
    link.href = textUrl.href;
  }
}

/**
 * Restores cross-site EDS links (see restoreEdsLink) and opens every <a> inside
 * `root` in a new tab, except links inside the left nav, breadcrumb, or home hub.
 * @param {Element} root - The element to scope the search to (defaults to <main>)
 */
export function decorateMainLinks(root = document.querySelector('main')) {
  if (!root) return;
  root.querySelectorAll('a[href]').forEach((link) => {
    restoreEdsLink(link);
    if (link.closest('.leftnav-container') || link.closest('.page-breadcrumb') || link.closest('.home-hub')) return;
    link.setAttribute('target', '_blank');
    link.setAttribute('rel', 'noopener noreferrer');
  });
}

export function decorateMain(main) {
  decorateButtons(main);
  decorateIcons(main);
  buildAutoBlocks(main);
  decorateSections(main);
  decorateBlocks(main);
  decorateMainLinks(main);
}

// ---------------------------------------------------------------------------
// Page Metadata Banner (author + lastModified)
// ---------------------------------------------------------------------------

/**
 * Pages on which the author/last-modified banner should NOT appear.
 * Add any future paths here.
 */
const PAGE_META_BANNER_EXCLUDED_PATHS = [
  '/',
  '/contact',
  '/contact-us',
];

/**
 * Fetches all query-index entries.
 * @returns {Promise<Array>}
 */
async function fetchIndexEntries() {
  try {
    const resp = await fetch('/query-index.json');
    if (!resp.ok) throw new Error(`query-index fetch failed: ${resp.status}`);
    const json = await resp.json();
    return json.data || json || [];
  } catch (error) {
    console.error('Failed to fetch query-index.json:', error);
    return [];
  }
}

/**
 * Converts a Unix timestamp (seconds) to a human-readable date string.
 * e.g. 1772560358 → "January 15, 2026"
 * @param {string|number} timestamp
 * @returns {string}
 */
function formatTimestamp(timestamp) {
  if (!timestamp) return '';
  const ms = Number(timestamp) * 1000;
  if (Number.isNaN(ms)) return '';
  return new Date(ms).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Resolves a breadcrumb label for a path. Prefers the page's real title (correct
 * casing, no slug artifacts); otherwise de-slugs the segment WITHOUT capitalizing.
 * @param {string} path Full accumulated path for this crumb
 * @param {string} segment The last URL segment of that path
 * @param {Map<string, string>} titleByPath path -> page title
 * @returns {string}
 */
function segmentLabel(path, segment, titleByPath) {
  const title = titleByPath.get(path);
  if (title) return title;
  if (segment.toLowerCase() === 'aem') return 'AEM';
  return segment.replace(/-/g, ' ');
}

/**
 * Builds breadcrumb items from the current pathname.
 * @param {Map<string, string>} titleByPath path -> page title
 * @returns {Array<{path: string, label: string}>}
 */
function buildBreadcrumbItems(titleByPath) {
  const { pathname } = window.location;
  const segments = pathname.split('/').filter((s) => s && s !== 'index.html');
  const items = [];
  let acc = '';
  segments.forEach((seg) => {
    acc += `/${seg}`;
    items.push({ path: acc, label: segmentLabel(acc, seg, titleByPath) });
  });
  return items;
}

/**
 * Creates the breadcrumb nav element.
 * @param {Map<string, string>} titleByPath path -> page title
 * @returns {HTMLElement}
 */
function createBreadcrumb(titleByPath) {
  const items = buildBreadcrumbItems(titleByPath);
  const nav = document.createElement('nav');
  nav.className = 'page-breadcrumb';
  nav.setAttribute('aria-label', 'Breadcrumb');
  const ol = document.createElement('ol');
  ol.className = 'page-breadcrumb-list';
  items.forEach((item, i) => {
    const li = document.createElement('li');
    li.className = 'page-breadcrumb-item';
    if (i === items.length - 1) {
      li.setAttribute('aria-current', 'page');
    }
    li.textContent = item.label;
    ol.appendChild(li);
  });
  nav.appendChild(ol);
  return nav;
}

/**
 * Injects the page-meta wrapper (author/last-modified + breadcrumb) before default-content-wrapper.
 * Falls back to <meta> tags if the query-index entry has no value.
 * Skips rendering on any path listed in PAGE_META_BANNER_EXCLUDED_PATHS.
 * @param {Element} main
 */
/**
 * Sole-author pages show the author's uploaded avatar (published per display name
 * by the per-user metadata service) in place of the generic author icon.
 * Only the Okta hosts proxy /api/kv, and only signed-in readers can fetch it.
 */
async function showAuthorAvatar(authorRow, name) {
  const { isAuthHost } = await import('../blocks/header/auth.mjs'); // eslint-disable-line import/extensions
  if (!isAuthHost(window.location.hostname)) return;
  try {
    const { loadAuthorAvatar } = await import('../blocks/header/avatar.mjs'); // eslint-disable-line import/extensions
    const blob = await loadAuthorAvatar(name);
    if (!blob) return;
    const icon = authorRow.querySelector('.page-meta-icon');
    const img = document.createElement('img');
    img.src = URL.createObjectURL(blob);
    img.alt = '';
    icon.replaceChildren(img);
    icon.classList.add('page-meta-avatar');
  } catch (e) { /* keep the generic icon */ }
}

async function loadPageMetaBanner(main) {
  const { pathname } = window.location;
  if (window.isErrorPage || PAGE_META_BANNER_EXCLUDED_PATHS.includes(pathname)) return;

  const firstSection = main.querySelector('.section');
  if (!firstSection) return;

  const defaultContentWrapper = firstSection.querySelector('.default-content-wrapper');
  const insertBefore = defaultContentWrapper || firstSection.firstChild;

  const entries = await fetchIndexEntries();
  const titleByPath = new Map(entries.map((e) => [e.path, e.title]));

  const wrapper = document.createElement('div');
  wrapper.className = 'page-meta-wrapper';

  const breadcrumb = createBreadcrumb(titleByPath);
  wrapper.appendChild(breadcrumb);

  const indexMeta = entries.find((e) => e.path === window.location.pathname) || null;
  const author = (indexMeta && indexMeta.author) || getMetadata('author');
  const lastModifiedRaw = (indexMeta && indexMeta.lastModified) || getMetadata('lastModified');
  const lastModified = formatTimestamp(lastModifiedRaw);

  if (author || lastModified) {
    const AUTHOR_ICON = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" fill="currentColor"><path d="M10 10a3.4 3.4 0 100-6.8A3.4 3.4 0 0010 10zm0 1.6c-3.4 0-6.2 1.85-6.2 4.1 0 .6.48 1.1 1.08 1.1h10.24c.6 0 1.08-.5 1.08-1.1 0-2.25-2.78-4.1-6.2-4.1z"/></svg>';
    const MODIFIED_ICON = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10" cy="10" r="7"/><path d="M10 5.75V10l2.9 1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    const banner = document.createElement('div');
    banner.className = 'page-meta-banner';

    const row = (cls, icon, label, value) => {
      const el = document.createElement('span');
      el.className = cls;
      el.innerHTML = `<span class="page-meta-icon">${icon}</span><span class="page-meta-text"><span class="page-meta-label">${label}</span><span class="page-meta-value">${value}</span></span>`;
      return el;
    };

    if (author) {
      const authors = author.split(',').map((a) => a.trim()).filter(Boolean);
      const label = authors.length > 1 ? 'Authors' : 'Author';
      const authorRow = row('page-meta-author', AUTHOR_ICON, label, authors.join(', '));
      banner.appendChild(authorRow);
      if (authors.length === 1) showAuthorAvatar(authorRow, authors[0]);
    }

    if (lastModified) {
      banner.appendChild(row('page-meta-modified', MODIFIED_ICON, 'Last Modified', lastModified));
    }

    wrapper.appendChild(banner);
  }

  firstSection.insertBefore(wrapper, insertBefore);

  if (!document.getElementById('page-meta-banner-style')) {
    const style = document.createElement('style');
    style.id = 'page-meta-banner-style';
    style.textContent = `
      .page-meta-wrapper {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        margin-bottom: 0.5rem;
        width: 100%;
        
      }
      @media (width >= 768px) {
        /* Take the author card out of flow (pinned top-right) so the wrapper is
           only as tall as the breadcrumb — otherwise the tall card forces a gap
           between the breadcrumb and the article title. */
        .page-meta-wrapper {
          display: block;
          position: relative;
          margin: 1rem 0 0 !important;
        }
        .page-meta-wrapper .page-meta-banner {
          position: absolute;
          top: 0;
          right: 0;
          margin: 0;
        }
        /* Reserve space on the right for the pinned author card so the
           breadcrumb and the first heading don't run underneath it. */
        .page-meta-wrapper .page-breadcrumb,
        .page-meta-wrapper + .default-content-wrapper > :first-child {
          padding-right: clamp(240px, 32%, 360px);
        }
        /* Pull the first article title up to sit just under the breadcrumb
           (the tall author card no longer reserves vertical space). */
        .page-meta-wrapper + .default-content-wrapper {
          margin-top: 0;
        }
        .page-meta-wrapper + .default-content-wrapper > :first-child {
          margin-top: 0.5rem;
        }
      }
      .page-meta-banner {
        display: flex;
        flex-direction: column;
        gap: 0.7rem;
        padding: 0.85rem 1rem !important;
        background:
          linear-gradient(180deg, color-mix(in srgb, var(--surface-1), #fff 10%) 0%, var(--surface-1) 55%, color-mix(in srgb, var(--surface-1), #000 3%) 100%);
        border: 1px solid var(--border);
        border-radius: var(--radius-sm);
        box-shadow:
          var(--shadow-md),
          inset 0 1px 0 color-mix(in srgb, var(--surface-1), #fff 55%);
        font-size: 0.8125rem;
        line-height: 1.35;
        width: fit-content;
        min-width: 210px;
        max-width: 440px;
        backdrop-filter: saturate(1.1);
      }
      .page-meta-author,
      .page-meta-modified {
        display: flex;
        align-items: flex-start;
        gap: 0.6rem;
      }
      .page-meta-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        width: 24px;
        height: 24px;
        margin-top: 1px;
        border-radius: var(--radius-pill);
        background:
          linear-gradient(180deg, color-mix(in srgb, var(--accent-soft), #fff 45%) 0%, var(--accent-soft) 100%);
        color: var(--accent);
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.55),
          inset 0 0 0 1px var(--accent-soft);
      }
      .page-meta-icon.page-meta-avatar {
        width: 32px;
        height: 32px;
        margin-top: 0;
        overflow: hidden;
        background: var(--surface-0);
        box-shadow: inset 0 0 0 1px var(--border);
      }
      .page-meta-avatar img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .page-meta-text {
        display: flex;
        flex-direction: column;
        gap: 1px;
        min-width: 0;
      }
      .page-meta-label {
        font-size: 0.6875rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--text-muted);
      }
      .page-meta-value {
        color: var(--text-primary);
        font-weight: 500;
      }
      /* Dark mode: drop the gloss for a flat, quiet card. */
      body.dark-mode .page-meta-banner {
        background: var(--surface-1);
        border-color: rgba(255, 255, 255, 0.07);
        box-shadow: none;
        backdrop-filter: none;
        gap: 0.85rem;
      }
      body.dark-mode .page-meta-icon {
        background: var(--accent-soft);
        box-shadow: none;
      }
      body.dark-mode .page-meta-label {
        font-weight: 600;
        letter-spacing: 0.08em;
        color: rgba(255, 255, 255, 0.45);
      }
      body.dark-mode .page-meta-value {
        font-weight: 400;
        color: rgba(255, 255, 255, 0.92);
      }
      .page-breadcrumb {
        font-size: 0.8125rem;
        color: #555;
        text-transform: uppercase;
        letter-spacing: 0.02em;
      }
      .page-breadcrumb-list {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.25rem 0.5rem;
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .page-breadcrumb-item {
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }
      .page-breadcrumb-item:not(:last-child)::after {
        content: '/';
        color: #999;
        font-weight: 400;
      }
      .page-breadcrumb-item a {
        color: var(--link-color);
        text-decoration: none;
      }
      .page-breadcrumb-item a:hover {
        text-decoration: underline;
      }
      .page-breadcrumb-item[aria-current="page"] {
        font-weight: 600;
        color: #222;
      }
    `;
    document.head.appendChild(style);
  }
}

// ---------------------------------------------------------------------------
// Global Image Lightbox
// ---------------------------------------------------------------------------

function createLightbox() {
  const overlay = document.createElement('div');
  overlay.id = 'global-lightbox';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Image lightbox');
  overlay.setAttribute('tabindex', '-1');

  overlay.innerHTML = `
    <div class="lightbox-backdrop"></div>
    <div class="lightbox-content" role="document">
      <button class="lightbox-close" aria-label="Close image">&times;</button>
      <figure class="lightbox-figure">
        <img class="lightbox-img" src="" alt="" />
        <figcaption class="lightbox-caption"></figcaption>
      </figure>
    </div>
  `;

  const style = document.createElement('style');
  style.textContent = `
    #global-lightbox {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 99999;
      align-items: center;
      justify-content: center;
    }
    #global-lightbox.is-open {
      display: flex;
      padding: 2rem;
    }
    .lightbox-backdrop {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.85);
      cursor: pointer;
      animation: lightbox-fade-in 0.25s ease forwards;
    }
    .lightbox-content {
      position: relative;
      z-index: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      max-width: min(95vw, 1600px);
      max-height: 95vh;
      animation: lightbox-scale-in 0.25s ease forwards;
    }
    .lightbox-close {
      position: absolute;
      top: 5px;
      right: 5px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(0, 0, 0, 0.5);
      box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.3);
      border-radius: 6px;
      color: rgba(0, 0, 0, 0.85);
      font-size: 1.5rem;
      line-height: 1;
      cursor: pointer;
      padding: 0.35rem 0.65rem;
      opacity: 1;
      transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
      margin: 0;
      padding-top: 0;
    }
    .lightbox-close:hover,
    .lightbox-close:focus {
      background: rgba(255, 255, 255, 0.95);
      border-color: rgba(0, 0, 0, 0.7);
      box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.5), 0 2px 8px rgba(0, 0, 0, 0.2);
      color: #000;
      opacity: 1;
      outline: none;
      transform: scale(1.08);
    }
    .lightbox-figure {
      margin: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.75rem;
    }
    .lightbox-img {
      display: block;
      max-width: 100%;
      max-height: calc(95vh - 3rem);
      width: auto;
      height: auto;
      object-fit: contain;
      border-radius: 4px;
      box-shadow: 0 8px 40px rgba(0, 0, 0, 0.6);
    }
    .lightbox-caption {
      color: rgba(255, 255, 255, 0.75);
      font-size: 0.875rem;
      text-align: center;
      max-width: 60ch;
    }
    .lightbox-caption:empty { display: none; }
    img.lightbox-trigger { cursor: zoom-in; }
    @keyframes lightbox-fade-in {
      from { opacity: 0; }
      to   { opacity: 1; }
    }
    @keyframes lightbox-scale-in {
      from { opacity: 0; transform: scale(0.93); }
      to   { opacity: 1; transform: scale(1); }
    }
    @media (prefers-reduced-motion: reduce) {
      .lightbox-backdrop, .lightbox-content { animation: none; }
    }
  `;

  document.head.appendChild(style);
  document.body.appendChild(overlay);
  return overlay;
}

function openLightbox(src, alt) {
  const overlay = document.getElementById('global-lightbox') || createLightbox();
  const img = overlay.querySelector('.lightbox-img');
  const caption = overlay.querySelector('.lightbox-caption');
  img.src = src;
  img.alt = alt || '';
  caption.textContent = alt || '';
  overlay.classList.add('is-open');
  document.body.style.overflow = 'hidden';
  overlay.focus();
}

function closeLightbox() {
  const overlay = document.getElementById('global-lightbox');
  if (!overlay) return;
  overlay.classList.remove('is-open');
  document.body.style.overflow = '';
  const img = overlay.querySelector('.lightbox-img');
  if (img) img.src = '';
}

function decorateLightboxImages(root = document) {
  const images = root.querySelectorAll(
    'img:not(.lightbox-trigger):not(.lightbox-img):not([data-no-lightbox])',
  );
  images.forEach((img) => {
    if (img.closest('a[href]')) return;
    if (img.width > 0 && img.width <= 32 && img.height > 0 && img.height <= 32) return;
    img.classList.add('lightbox-trigger');
    img.addEventListener('click', () => {
      const rawSrc = img.dataset.lightboxSrc || img.src;
      const url = new URL(rawSrc);
      url.searchParams.delete('width');
      url.searchParams.delete('format');
      url.searchParams.delete('optimize');
      openLightbox(url.toString(), img.dataset.lightboxAlt || img.alt || '');
    });
  });
}

function initLightbox() {
  createLightbox();
  const overlay = document.getElementById('global-lightbox');
  overlay.querySelector('.lightbox-backdrop').addEventListener('click', closeLightbox);
  overlay.querySelector('.lightbox-close').addEventListener('click', closeLightbox);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLightbox(); });
  decorateLightboxImages(document);
  const observer = new MutationObserver((mutations) => {
    mutations.forEach(({ addedNodes }) => {
      addedNodes.forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        decorateLightboxImages(node.tagName === 'IMG' ? node.parentElement : node);
      });
    });
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

// ---------------------------------------------------------------------------
// Recent pages — the last few pages visited, surfaced in the ⌘K empty state
// ---------------------------------------------------------------------------

const RECENT_PAGES_KEY = 'cmdk-recent-pages';

function recordRecentPage() {
  try {
    const path = window.location.pathname;
    if (!path || path === '/' || path === '/index' || window.isErrorPage) return;
    const title = (document.title || '').trim();
    if (!title) return;
    const prev = JSON.parse(localStorage.getItem(RECENT_PAGES_KEY) || '[]');
    const prevList = Array.isArray(prev) ? prev.filter((p) => p && p.path !== path) : [];
    const list = [{ path, title }, ...prevList].slice(0, 3);
    localStorage.setItem(RECENT_PAGES_KEY, JSON.stringify(list));
  } catch (e) { /* ignore */ }
}

// ---------------------------------------------------------------------------
// Command palette (⌘K) — global fuzzy search over the whole knowledge hub
// ---------------------------------------------------------------------------

function initCommandPalette() {
  // Skip on error pages (e.g. 404). They load a standalone HTML that does not
  // include uikit.min.css, so the modal would have no `display: none` rule and
  // render visible — and there's nothing to search on an error page anyway.
  if (window.isErrorPage || document.getElementById('cmdk-modal') || !window.UIkit) return;

  const modal = document.createElement('div');
  modal.id = 'cmdk-modal';
  modal.className = 'cmdk uk-modal';
  modal.setAttribute('uk-modal', 'bg-close: true; esc-close: true');
  modal.innerHTML = `
    <div class="uk-modal-dialog cmdk-dialog">
      <div class="cmdk-search">
        <span uk-icon="icon: search"></span>
        <input type="text" class="cmdk-input" placeholder="Search the knowledge hub…" aria-label="Search the knowledge hub" autocomplete="off" spellcheck="false" />
        <button type="button" class="cmdk-close" aria-label="Close search"><span uk-icon="icon: close"></span></button>
      </div>
      <ul class="cmdk-results" role="listbox" aria-label="Search results"></ul>
      <div class="cmdk-empty" hidden></div>
    </div>`;
  document.body.appendChild(modal);
  window.UIkit.modal(modal);
  modal.querySelector('.cmdk-close').addEventListener('click', () => window.UIkit.modal(modal).hide());

  const input = modal.querySelector('.cmdk-input');
  const results = modal.querySelector('.cmdk-results');
  const empty = modal.querySelector('.cmdk-empty');
  let data = [];
  let items = [];
  let active = -1;
  let loaded = false;

  // Recent searches (last 5, persisted) with a suggested-topics fallback.
  const RECENT_KEY = 'cmdk-recent';
  const SEARCH_SUGGESTIONS = ['AEM', 'Assets', 'Dynamic Media', 'Experience Modernization Agent', 'Experience Workspace'];

  function getRecent() {
    try {
      const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      return Array.isArray(v) ? v.slice(0, 5) : [];
    } catch (e) { return []; }
  }

  function addRecent(term) {
    const t = (term || '').trim();
    if (!t) return;
    try {
      const list = [t, ...getRecent().filter((x) => x.toLowerCase() !== t.toLowerCase())]
        .slice(0, 5);
      localStorage.setItem(RECENT_KEY, JSON.stringify(list));
    } catch (e) { /* ignore */ }
  }

  function getRecentPages() {
    try {
      const v = JSON.parse(localStorage.getItem(RECENT_PAGES_KEY) || '[]');
      return Array.isArray(v) ? v.filter((p) => p && p.path && p.title).slice(0, 3) : [];
    } catch (e) { return []; }
  }

  // Escape authored/user text before injecting into results markup.
  const escHtml = (s) => (s || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  const clearBtn = (which) => `<button type="button" class="cmdk-clear" data-clear="${which}">Clear</button>`;
  const groupLi = (label) => `<li class="cmdk-group">${label}</li>`;

  // ---- Relevance scoring ---------------------------------------------------
  // Naive `title+path+body` substring matching returned a third of the site for
  // short queries (e.g. "ema" matched "sch-ema", "d-ema-nd"). We tokenize on word
  // boundaries and score by WHERE a term hits — title/path count far more than
  // body — plus acronym matching so "ema" finds "Experience Modernization Agent"
  // (its initials) rather than every page with those three letters mid-word.
  const STOP_WORDS = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'vs', 'via', 'how', 'your']);
  const tokenize = (s) => (s || '').toLowerCase().match(/[a-z0-9]+/g) || [];
  const someStartsWith = (list, prefix) => list.some((w) => w.startsWith(prefix));

  // Initials of a title, with and without stop words, so "voc" matches
  // "Voice of the Customer" and "ema" matches "Experience Modernization Agent".
  function titleAcronyms(title) {
    const words = tokenize(title);
    return [
      words.map((w) => w[0]).join(''),
      words.filter((w) => !STOP_WORDS.has(w)).map((w) => w[0]).join(''),
    ];
  }

  function buildSearchMeta(e) {
    const titleTokens = tokenize(e.title);
    const pathTokens = tokenize(e.path);
    const bodyTokens = tokenize(e.body);
    // Body word -> occurrence count, so frequent terms rank higher in a full-text
    // (body) match, e.g. a page that says "adaptive" 15 times outranks one that
    // mentions it once.
    const bodyFreq = new Map();
    bodyTokens.forEach((w) => bodyFreq.set(w, (bodyFreq.get(w) || 0) + 1));
    const [allInitials, noStopInitials] = titleAcronyms(e.title);
    return {
      titleLc: (e.title || '').toLowerCase(),
      titleTokens,
      titleSet: new Set(titleTokens),
      pathTokens,
      pathSet: new Set(pathTokens),
      pathNorm: ` ${pathTokens.join(' ')} `,
      descSet: new Set(tokenize(e.description)),
      bodyFreq,
      bodyNorm: ` ${bodyTokens.join(' ')} `,
      allInitials,
      noStopInitials,
    };
  }

  function scoreEntry(entry, query, terms) {
    const m = entry.searchMeta;
    if (!m) return 0;
    let s = 0;
    // Whole-query signals.
    if (m.titleLc === query) s += 100; // exact title
    if (query === m.allInitials || query === m.noStopInitials) {
      s += 80; // exact acronym — "ema" === initials of "Experience Modernization Agent"
    } else if (query.length >= 2
      && (m.allInitials.startsWith(query) || m.noStopInitials.startsWith(query))) {
      s += 45; // acronym prefix
    }
    // Multi-word phrase adjacency — the words appearing together is a strong
    // signal, weighted by which field they appear together in.
    if (terms.length >= 2) {
      if (m.titleLc.includes(query)) s += 50;
      else if (m.pathNorm.includes(` ${query}`)) s += 30;
      else if (m.bodyNorm.includes(` ${query}`)) s += 20;
    }
    // Per-term signals — a hit in the title/path is worth far more than in the body.
    terms.forEach((t) => {
      if (m.titleSet.has(t)) s += 30; // whole word in title
      else if (someStartsWith(m.titleTokens, t)) s += 16; // word-prefix in title
      else if (m.titleLc.includes(t)) s += 5; // substring in title (fallback)
      if (m.pathSet.has(t)) s += 12;
      else if (someStartsWith(m.pathTokens, t)) s += 5;
      if (m.descSet.has(t)) s += 8; // whole word in description
      const freq = m.bodyFreq.get(t); // whole word in body, weighted by frequency
      if (freq) s += Math.min(freq, 6) * 3;
    });
    return s;
  }

  // A term counts as present only when it hits a prominent field — title, path,
  // or description — never the body alone.
  function prominentMatch(m, t) {
    return m.titleSet.has(t)
      || someStartsWith(m.titleTokens, t)
      || m.titleLc.includes(t)
      || m.pathSet.has(t)
      || someStartsWith(m.pathTokens, t)
      || m.descSet.has(t);
  }

  // An entry qualifies only when EVERY query term is prominently present, so a
  // two-word query like "experience modernization" no longer surfaces pages that
  // merely contain the common word "experience". A whole-query acronym qualifies too.
  function qualifies(entry, query, terms) {
    const m = entry.searchMeta;
    if (!m) return false;
    if (query === m.allInitials || query === m.noStopInitials) return true;
    if (query.length >= 2 && query.indexOf(' ') === -1
      && (m.allInitials.startsWith(query) || m.noStopInitials.startsWith(query))) return true;
    return terms.every((t) => prominentMatch(m, t));
  }

  // Fallback tier: the query is present in the body content — the whole phrase
  // for multi-word queries, or a whole word for single-word queries. Used only
  // when no page qualifies prominently, so full-text noise never pollutes precise
  // title/path matches (e.g. "adaptive form" still finds the Forms Overview page).
  function bodyQualifies(entry, query, terms) {
    const m = entry.searchMeta;
    if (!m) return false;
    if (terms.length >= 2) return m.bodyNorm.includes(` ${query}`);
    return m.bodyFreq.has(terms[0]);
  }

  async function ensureData() {
    if (loaded) return;
    loaded = true;
    try {
      const resp = await fetch('/query-index.json');
      if (resp.ok) {
        const json = await resp.json();
        data = (json.data || json || []).filter((e) => e.path
          && !e.path.startsWith('/tools/')
          && !e.path.includes('/non-nav/')
          && e.path !== '/nav');
        // Precompute per-entry search tokens once, not on every keystroke.
        data.forEach((e) => { e.searchMeta = buildSearchMeta(e); });
      }
    } catch (e) { /* palette still opens, just empty */ }
  }

  function itemsHtml(list, offset = 0) {
    return list.map((it, i) => {
      const di = offset + i;
      if (it.type === 'term') {
        return `<li class="cmdk-item" role="option" data-i="${di}">
        <span class="cmdk-item-icon" uk-icon="icon: ${it.icon}"></span>
        <span class="cmdk-item-body"><span class="cmdk-item-title">${escHtml(it.term)}</span></span>
      </li>`;
      }
      const e = it.entry;
      const title = e.title || sectionLabelFromPath(e.path);
      return `<li class="cmdk-item" role="option" data-i="${di}">
        <span class="cmdk-item-icon" uk-icon="icon: file-text"></span>
        <span class="cmdk-item-body">
          <span class="cmdk-item-title">${escHtml(title)}</span>
          <span class="cmdk-item-path">${escHtml(e.path)}</span>
        </span>
        <span class="cmdk-item-tag">${escHtml(sectionLabelFromPath(e.path))}</span>
      </li>`;
    }).join('');
  }

  // Rich empty state (mirrors the leftnav): icon + "No results found" + the
  // query + a FluffyJaws deep link to ask the assistant about the term.
  function renderNoResults(term) {
    const message = encodeURIComponent(`Tell me more about ${term}`);
    const fluffyUrl = `https://fluffyjaws.adobe.com/?message=${message}`;
    empty.innerHTML = `
      <span class="cmdk-noresults-icon" uk-icon="icon: search; ratio: 1.4"></span>
      <p class="cmdk-noresults-text">No results found</p>
      <p class="cmdk-noresults-hint">Can't find "${escHtml(term)}"</p>
      <a class="cmdk-noresults-link" href="${fluffyUrl}"
        target="_blank" rel="noopener noreferrer">Try FluffyJaws ↗</a>`;
  }

  function render(q) {
    const query = q.trim().toLowerCase();
    const rawQuery = q.trim();

    // Empty state: recent pages, then recent searches (persisted) or suggestions.
    if (!query) {
      empty.hidden = true;
      results.hidden = false;
      const recentSearches = getRecent();
      const usingRecent = recentSearches.length > 0;
      const suggestions = usingRecent ? recentSearches : SEARCH_SUGGESTIONS;
      const icon = usingRecent ? 'clock' : 'search';
      const pageItems = getRecentPages().map((p) => ({ type: 'page', entry: p }));
      const termItems = suggestions.map((t) => ({ type: 'term', term: t, icon }));
      items = [...pageItems, ...termItems];
      // Nothing pre-highlighted — selection only appears on keyboard nav.
      let html = '';
      if (pageItems.length) {
        html += groupLi(`Recent pages${clearBtn('pages')}`) + itemsHtml(pageItems, 0);
      }
      const label = usingRecent ? `Recent searches${clearBtn('searches')}` : 'Suggestions';
      html += groupLi(label) + itemsHtml(termItems, pageItems.length);
      results.innerHTML = html;
      active = -1;
      return;
    }

    // Two-tier search. Tier 1: pages with every query term in a prominent field
    // (title/path/description). Tier 2, only when Tier 1 is empty: full-text body
    // search — so "adaptive form" still finds a page whose body is about Adaptive
    // Forms, without body noise polluting precise title/path matches.
    const terms = tokenize(query);
    let pool = data.filter((entry) => qualifies(entry, query, terms));
    if (!pool.length) pool = data.filter((entry) => bodyQualifies(entry, query, terms));
    const scored = pool
      .map((entry) => ({ entry, score: scoreEntry(entry, query, terms) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score
        || (a.entry.title || '').localeCompare(b.entry.title || ''));
    const cutoff = scored.length ? Math.max(10, scored[0].score * 0.3) : 0;
    items = scored
      .filter((r) => r.score >= cutoff)
      .slice(0, 40)
      .map((r) => ({ type: 'page', entry: r.entry }));

    if (!items.length) {
      results.innerHTML = '';
      renderNoResults(rawQuery);
      empty.hidden = false;
      results.hidden = true;
      active = -1;
      return;
    }
    empty.hidden = true;
    results.hidden = false;
    // No item pre-highlighted — selection only appears once the user navigates
    // with the keyboard (arrow keys). Mouse users still get :hover feedback.
    results.innerHTML = itemsHtml(items, 0);
    active = -1;
  }

  function setActive(next) {
    const lis = [...results.querySelectorAll('.cmdk-item')];
    if (!lis.length) return;
    active = (next + lis.length) % lis.length;
    lis.forEach((li, i) => li.classList.toggle('active', i === active));
    lis[active].scrollIntoView({ block: 'nearest' });
  }

  function go(i) {
    const it = items[i];
    if (!it) return;
    if (it.type === 'term') {
      input.value = it.term;
      render(it.term);
      input.focus();
      return;
    }
    const { entry } = it;
    if (entry && entry.path) {
      addRecent(input.value);
      window.UIkit.modal(modal).hide();
      window.location.href = entry.path;
    }
  }

  input.addEventListener('input', () => render(input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive(active < 0 ? 0 : active + 1); // first press selects the first item
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(active < 0 ? -1 : active - 1); // first press selects the last item
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (active >= 0) go(active); // opens only once an item is keyboard-selected
    }
  });
  results.addEventListener('click', (e) => {
    const clear = e.target.closest('.cmdk-clear');
    if (clear) {
      const key = clear.dataset.clear === 'pages' ? RECENT_PAGES_KEY : RECENT_KEY;
      try { localStorage.removeItem(key); } catch (err) { /* ignore */ }
      render('');
      input.focus();
      return;
    }
    const li = e.target.closest('.cmdk-item');
    if (li) go(Number(li.dataset.i));
  });

  // Reset to the empty state BEFORE the open animation, so the modal never
  // animates in showing the previous query/results and then snaps to empty
  // (that snap is the flicker). ensureData is fire-and-forget: the empty state
  // needs no data, and once it loads we re-render if the user already typed.
  window.UIkit.util.on(modal, 'beforeshow', () => {
    input.value = '';
    render('');
    ensureData().then(() => { if (input.value.trim()) render(input.value); });
  });
  window.UIkit.util.on(modal, 'shown', () => input.focus());
  // Reset once closed — runs after the fade completes (modal already hidden),
  // so it's invisible and the palette always reopens in a clean state.
  window.UIkit.util.on(modal, 'hidden', () => {
    input.value = '';
    render('');
  });

  window.openCommandPalette = () => window.UIkit.modal(modal).show();
}

// ---------------------------------------------------------------------------
// Page lifecycle
// ---------------------------------------------------------------------------

function hideLoader() {
  document.body.classList.add('appear');
  const loader = document.getElementById('page-loader');
  if (loader) {
    loader.classList.add('loaded');
    loader.addEventListener('transitionend', () => loader.remove(), { once: true });
  }
}

async function loadEager(doc) {
  window.adobeDataLayer = window.adobeDataLayer || [];
  const showPage = () => { try { hideLoader(); } catch (e) { document.body.classList.add('appear'); } };
  setTimeout(showPage, 8000);
  try {
    document.documentElement.lang = 'en';
    decorateTemplateAndTheme();
    const main = doc.querySelector('main');
    if (main && isAnonymousHomePath(window.location.pathname)) {
      // The signed-out landing page: branded hero only. The nav, footer, and
      // search data are CUG-protected, so none of that chrome is loaded here.
      document.body.classList.add('anonymous-home');
      decorateAnonymousHome(main);
      await loadCSS(`${window.hlx.codeBasePath}/blocks/hero/hero.css`);
    } else if (main) {
      decorateMain(main);
      if (!window.isErrorPage) wrapMainContent(main);
      // The homepage (root "/") centers its content and keeps its full-width
      // hero (see hero.css). Its left nav loads collapsed and, when opened,
      // overlays the content instead of pushing it (see leftnav.css body.home).
      const { pathname } = window.location;
      const isHome = pathname === '/' || pathname === '/index';
      const isTools = pathname.startsWith('/tools/');
      const isDrafts = pathname.includes('/drafts/');
      // On the homepage start collapsed so the nav is closed on page load.
      if (isHome) document.body.classList.add('home', 'leftnav-collapsed');
      // Left nav loads on the homepage and article pages — not /tools/** pages
      // or anything inside a /drafts/ folder.
      if (window.self === window.top && !window.isErrorPage && !isTools && !isDrafts) {
        await loadLeftNav(main);
      }
      await loadSection(main.querySelector('.section'), waitForFirstImage);
    }
  } finally {
    showPage();
  }
}

async function loadLazy(doc) {
  if (isAnonymousHomePath(window.location.pathname)) {
    loadCSS(`${window.hlx.codeBasePath}/styles/lazy-styles.css`);
    loadFonts();
    return;
  }
  const main = doc.querySelector('main');
  await loadSections(main);
  const { hash } = window.location;
  const element = hash ? doc.getElementById(hash.substring(1)) : false;
  if (hash && element) element.scrollIntoView();
  loadHeader(doc.querySelector('header'));
  loadFooter(doc.querySelector('footer'));
  loadCSS(`${window.hlx.codeBasePath}/styles/lazy-styles.css`);
  loadFonts();

  // Re-run link decoration after lazy sections load, catching any
  // links injected by blocks that rendered after the eager phase.
  decorateMainLinks(main);
}

function loadDelayed() {
  window.setTimeout(() => import('./delayed.js'), 3000);
}

async function loadPage() {
  await loadEager(document);
  await loadLazy(document);
  loadDelayed();
  if (isAnonymousHomePath(window.location.pathname)) return;
  initLightbox();
  initFormModal(document);
  loadCSS(`${window.hlx.codeBasePath}/styles/form-modal.css`);
  initCommandPalette();
  recordRecentPage();

  // Inject author + last modified banner into the first section
  const main = document.querySelector('main');
  if (main) loadPageMetaBanner(main);
}

loadPage();
