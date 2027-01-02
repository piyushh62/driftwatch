import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const pages = readdirSync('docs').filter(p => p.endsWith('.html'));
const sitemap = readFileSync('docs/sitemap.xml', 'utf8');
const snippets = [];
for (const file of pages) {
  const page = readFileSync('docs/' + file, 'utf8');
  assert(sitemap.includes('/driftwatch/' + (file === 'index.html' ? '' : file) + '</loc>'));
  assert.equal(page.match(/<h1>/g)?.length, 1);
  for (const [, target] of page.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (target.startsWith('https:')) continue;
    const [path, anchor] = target.split('#');
    const dest = 'docs/' + (path === './' ? 'index.html' : path.split('?')[0] || file);
    assert(existsSync(dest), file + ' → ' + dest);
    if (anchor) assert(readFileSync(dest, 'utf8').includes('id="' + anchor + '"'), target);
  }
  for (const [, code] of page.matchAll(/<pre data-test="offline"><code>(.*?)<\/code><\/pre>/gs)) {
    snippets.push(code);
  }
}
assert.equal(snippets.length, 6, 'Review changes to the offline example set');
const entry = pathToFileURL(resolve('dist/index.js')).href;
for (const raw of snippets) {
  const code = raw.replaceAll('&#x27;', "'").replaceAll('&quot;', '"').replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&amp;', '&').replaceAll('@piyushh62/driftwatch', entry);
  const offline = "globalThis.fetch = () => { throw new Error('Unexpected network fetch in docs example') };\n";
  const run = spawnSync(process.execPath, ['--input-type=module'], { input: offline + code, encoding: 'utf8', timeout: 8000 });
  assert.equal(run.status, 0, run.stderr);
  if (code.includes('orders.observe')) assert.match(run.stdout, /breaking total number → string/);
}
console.log('Checked links, sitemap and local examples across', pages.length, 'pages');
