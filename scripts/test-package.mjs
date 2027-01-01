import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const cwd = mkdtempSync(join(tmpdir(), 'driftwatch-consumer-'));
const npm = (...args) => execFileSync(process.execPath, [process.env.npm_execpath, ...args],
  { encoding: 'utf8', env: { ...process.env, npm_config_update_notifier: 'false' } });

try {
  const name = npm('pack', '--silent', '--pack-destination', cwd).trim().split('\n').at(-1);
  writeFileSync(join(cwd, 'package.json'), '{"private":true}');
  npm('install', '--prefix', cwd, '--offline', '--ignore-scripts', '--no-audit', '--no-fund', join(cwd, name));
  const dir = join(cwd, 'node_modules', '@piyushh62', 'driftwatch');
  const readme = readFileSync(join(dir, 'README.md'), 'utf8');
  const demo = readme.match(/```js\n([\s\S]*?)\n```/);
  const expected = readme.match(/```text\n([\s\S]*?)\n```/);
  assert.ok(demo && expected, 'Keep a runnable JavaScript example with expected output');
  writeFileSync(join(cwd, 'demo.mjs'), demo[1]);
  const actual = execFileSync(process.execPath, ['demo.mjs'], { cwd, encoding: 'utf8' });
  assert.equal(actual.trim(), expected[1]);
  console.log(name, actual.trim());
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
