import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Only non-secret values may be embedded. XSC_PROD_* are the production build's keys.
const isBuildKey = (key) => key === 'XSC_SITE'
  || /^XSC_(PROD_)?(OKTA_ISSUER|OKTA_CLIENT_ID|OKTA_SCOPES|OKTA_GROUPS_CLAIM|KV_URL)$/.test(key);
let contents = '';
try {
  contents = await readFile(resolve(root, '.env'), 'utf8');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const entries = {};
contents.split(/\r?\n/).forEach((line) => {
  const match = line.match(/^\s*(?:export\s+)?(XSC_[A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
  if (!match) return;
  const key = match[1];
  if (!isBuildKey(key)) return;
  let value = match[2];
  if (
    (value.startsWith('"') && value.endsWith('"'))
    || (value.startsWith("'") && value.endsWith("'"))
  ) value = value.slice(1, -1);
  entries[key] = value;
});

// XSC_SITE from the shell (e.g. `XSC_SITE=prod npm run build`) wins over .env.
if (process.env.XSC_SITE) entries.XSC_SITE = process.env.XSC_SITE;
entries.XSC_SITE = (entries.XSC_SITE || 'stage').trim().toLowerCase();
if (!['stage', 'prod'].includes(entries.XSC_SITE)) {
  throw new Error(`Unknown XSC_SITE '${entries.XSC_SITE}'; expected stage or prod`);
}
console.log(`Building Knowledge Hub CUG for site: ${entries.XSC_SITE}`);

const output = resolve(root, 'src/generated/build-env.js');
await mkdir(dirname(output), { recursive: true });
await writeFile(output, `export default ${JSON.stringify(entries)};\n`);
