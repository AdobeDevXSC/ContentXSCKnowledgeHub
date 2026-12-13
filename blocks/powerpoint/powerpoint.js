export function getPowerPointEmbedUrl(href) {
  const url = new URL(href);
  if (url.protocol !== 'https:' || !/(^|\.)sharepoint\.com$/i.test(url.hostname)) {
    throw new Error('Use an HTTPS SharePoint presentation link.');
  }

  if (/\/_layouts\/15\/embed\.aspx$/i.test(url.pathname)) return url.href;
  if (/\/_layouts\/15\/Doc\.aspx$/i.test(url.pathname) && url.searchParams.has('sourcedoc')) {
    url.searchParams.set('action', 'embedview');
    return url.href;
  }

  const path = url.pathname.replace(/^\/:p:\/r\//i, '/');
  const fileId = url.searchParams.get('d')?.match(/^w([a-f0-9]{32})$/i);
  if (!/\.pptx$/i.test(path) || !fileId) {
    throw new Error('Use a PowerPoint Copy link containing a file ID, or a SharePoint embed URL.');
  }

  const sitePath = path.match(/^\/(?:sites|teams|personal)\/[^/]+/i)?.[0] || '';
  const uniqueId = fileId[1].replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
  url.pathname = `${sitePath}/_layouts/15/Doc.aspx`;
  url.search = '';
  url.hash = '';
  url.searchParams.set('sourcedoc', `{${uniqueId}}`);
  url.searchParams.set('action', 'embedview');
  return url.href;
}

export default function decorate(block) {
  const anchor = block.querySelector('a');
  const href = anchor ? anchor.href : block.textContent.trim();
  let src;
  try {
    src = getPowerPointEmbedUrl(href);
  } catch (error) {
    console.error('Unable to embed PowerPoint presentation:', error); // eslint-disable-line no-console
    const message = document.createElement('p');
    message.className = 'powerpoint-error';
    message.textContent = 'Unable to embed this presentation. Use a SharePoint PowerPoint Copy link or embed URL.';
    block.append(message);
    return;
  }

  const title = anchor?.textContent.trim() || 'PowerPoint presentation';
  const viewer = document.createElement('div');
  viewer.className = 'powerpoint-viewer';
  const iframe = document.createElement('iframe');
  iframe.src = src;
  iframe.title = title;
  iframe.loading = 'lazy';
  iframe.allowFullscreen = true;
  viewer.append(iframe);

  const fallback = document.createElement('p');
  fallback.className = 'powerpoint-link';
  const link = document.createElement('a');
  link.href = href;
  link.textContent = `Open presentation: ${title}`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  fallback.append(link);

  block.replaceChildren(viewer, fallback);
}
