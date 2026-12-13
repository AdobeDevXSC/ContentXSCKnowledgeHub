import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

// Load the browser ES module without changing the repository's CommonJS package type.
const source = await readFile(new URL('../blocks/powerpoint/powerpoint.js', import.meta.url), 'utf8');
const { getPowerPointLinkUrl } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

const presentation = 'https://adobe.sharepoint.com/:p:/r/sites/ContentXSCKnowledgeHub/Shared%20Documents/Knowledge%20Hub/AEM/Sites/EDS%20Intro%20and%20Project%20Architectures.pptx?d=wec2ef0a87cbb4e118a743eacd1c51613&csf=1&web=1&e=IaGhuB';

test('preserves the original presentation URL including sharing parameters and fragment', () => {
  assert.equal(getPowerPointLinkUrl(`${presentation}#slide=2`), `${presentation}#slide=2`);
});

test('accepts SharePoint presentation links without a file GUID or PPTX suffix', () => {
  [
    'https://adobe.sharepoint.com/teams/Design/Shared%20Documents/Slides.pptx',
    'https://adobe.sharepoint.com/:p:/s/Hub/opaque-sharing-token',
    'https://adobe.sharepoint.com/sites/Hub/_layouts/15/Doc.aspx?sourcedoc=%7Babc%7D&action=view',
  ].forEach((href) => assert.equal(getPowerPointLinkUrl(href), href));
});

test('rejects malformed URLs, unsafe schemes, and lookalike SharePoint hosts', () => {
  [
    '', '/slides.pptx', 'javascript:alert(1)', // eslint-disable-line no-script-url
    presentation.replace('https:', 'http:'),
    presentation.replace('adobe.sharepoint.com', 'adobe.sharepoint.com.evil.example'),
    presentation.replace('adobe.sharepoint.com', 'evilsharepoint.com'),
  ].forEach((href) => assert.throws(() => getPowerPointLinkUrl(href), undefined, href));
});
