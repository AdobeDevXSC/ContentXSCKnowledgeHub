import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

// Load the browser ES module without changing the repository's CommonJS package type.
const source = await readFile(new URL('../blocks/powerpoint/powerpoint.js', import.meta.url), 'utf8');
const { getPowerPointEmbedUrl } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

const presentation = 'https://adobe.sharepoint.com/:p:/r/sites/ContentXSCKnowledgeHub/Shared%20Documents/Knowledge%20Hub/AEM/Sites/EDS%20Intro%20and%20Project%20Architectures.pptx?d=wec2ef0a87cbb4e118a743eacd1c51613&csf=1&web=1&e=IaGhuB';

test('converts the authored presentation link to the site PowerPoint viewer', () => {
  const url = new URL(getPowerPointEmbedUrl(presentation));
  assert.equal(url.origin, 'https://adobe.sharepoint.com');
  assert.equal(url.pathname, '/sites/ContentXSCKnowledgeHub/_layouts/15/Doc.aspx');
  assert.deepEqual([...url.searchParams], [
    ['sourcedoc', '{ec2ef0a8-7cbb-4e11-8a74-3eacd1c51613}'],
    ['action', 'embedview'],
  ]);
});

test('handles team sites and root-site PPTX links without the sharing prefix', () => {
  ['/teams/Design', ''].forEach((sitePath) => {
    const url = new URL(getPowerPointEmbedUrl(`https://adobe.sharepoint.com${sitePath}/Shared%20Documents/Slides.PPTX?d=wEC2EF0A87CBB4E118A743EACD1C51613#slide=2`));
    assert.equal(url.pathname, `${sitePath}/_layouts/15/Doc.aspx`);
    assert.equal(url.searchParams.get('action'), 'embedview');
    assert.equal(url.hash, '');
  });
});

test('preserves supplied embed URLs and switches document URLs to embedded viewing', () => {
  const embed = 'https://adobe.sharepoint.com/sites/Hub/_layouts/15/embed.aspx?UniqueId=abc';
  assert.equal(getPowerPointEmbedUrl(embed), embed);
  const doc = new URL(getPowerPointEmbedUrl('https://adobe.sharepoint.com/sites/Hub/_layouts/15/Doc.aspx?sourcedoc=%7Babc%7D&action=edit'));
  assert.equal(doc.searchParams.get('sourcedoc'), '{abc}');
  assert.equal(doc.searchParams.get('action'), 'embedview');
});

test('rejects unsafe hosts, schemes, malformed links, and unsupported sharing links', () => {
  [
    '', '/slides.pptx', 'javascript:alert(1)', // eslint-disable-line no-script-url
    presentation.replace('https:', 'http:'),
    presentation.replace('adobe.sharepoint.com', 'adobe.sharepoint.com.evil.example'),
    presentation.replace('adobe.sharepoint.com', 'evilsharepoint.com'),
    presentation.replace('d=wec2ef0a87cbb4e118a743eacd1c51613', 'd=invalid'),
    presentation.replace('.pptx?', '.mp4?'),
    'https://adobe.sharepoint.com/:p:/s/Hub/opaque-sharing-token',
  ].forEach((href) => assert.throws(() => getPowerPointEmbedUrl(href), undefined, href));
});
