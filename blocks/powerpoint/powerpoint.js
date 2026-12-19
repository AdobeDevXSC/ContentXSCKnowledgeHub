export function getPowerPointLinkUrl(href) {
  const url = new URL(href);
  if (url.protocol !== 'https:' || !/(^|\.)sharepoint\.com$/i.test(url.hostname)) {
    throw new Error('Use an HTTPS SharePoint presentation link.');
  }
  return url.href;
}

export default function decorate(block) {
  const anchor = block.querySelector('a');
  const href = anchor ? anchor.href : block.textContent.trim();
  let url;
  try {
    url = getPowerPointLinkUrl(href);
  } catch (error) {
    console.error('Invalid PowerPoint presentation link:', error); // eslint-disable-line no-console
    const message = document.createElement('p');
    message.className = 'powerpoint-error';
    message.textContent = 'Unable to open this presentation. Use an HTTPS SharePoint presentation link.';
    block.append(message);
    return;
  }

  const title = anchor?.textContent.trim() || 'PowerPoint presentation';
  const container = document.createElement('p');
  container.className = 'button-container';
  const link = document.createElement('a');
  link.href = url;
  link.className = 'button';
  link.textContent = `Open presentation: ${title}`;
  link.setAttribute('aria-label', `Open presentation: ${title} (opens in a new tab)`);
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  container.append(link);

  block.replaceChildren(container);
}
