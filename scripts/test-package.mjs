import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const cwd = mkdtempSync(join(tmpdir(), 'driftwatch-consumer-'));
const npm = (...args) => execFileSync(process.execPath, [process.env.npm_execpath, ...args],
  { encoding: 'utf8', env: { ...process.env, npm_config_update_notifier: 'false' } });

try {
  const [packed] = JSON.parse(npm('pack', '--json', '--pack-destination', cwd));
  const name = packed.filename;
  const expectedFiles = ['package.json', 'LICENSE', 'README.md'];
  for (const entry of ['index', 'node', 'shape', 'impact', 'cli', 'tools', 'check']) {
    expectedFiles.push('dist/' + entry + '.js', 'dist/' + entry + '.d.ts');
  }
  assert.deepEqual(packed.files.map(file => file.path).sort(), expectedFiles.sort(),
    'Review changes to files shipped to npm');
  writeFileSync(join(cwd, 'package.json'), '{"private":true}');
  npm('install', '--prefix', cwd, '--offline', '--ignore-scripts', '--no-audit', '--no-fund', join(cwd, name));
  const dir = join(cwd, 'node_modules', '@piyushh62', 'driftwatch');
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  for (const hook of ['preinstall', 'install', 'postinstall', 'prepare']) {
    assert.ok(!Object.hasOwn(manifest.scripts ?? {}, hook), 'Unexpected lifecycle script: ' + hook);
  }
  assert.deepEqual(Object.keys(manifest.dependencies ?? {}), [], 'Review new runtime dependencies');
  assert.deepEqual(Object.keys(manifest.optionalDependencies ?? {}), [], 'Review optional installs');
  for (const peer of Object.keys(manifest.peerDependencies ?? {})) {
    assert.equal(manifest.peerDependenciesMeta?.[peer]?.optional, true, 'Unexpected required peer: ' + peer);
  }
  const exec = (args) => execFileSync(process.execPath, args, { cwd, encoding: 'utf8' });
  const generated = exec(['--input-type=module', '-e',
    "import { contracts } from '@piyushh62/driftwatch/tools'; console.log(contracts([{x:1}]).typescript)"]);
  assert.match(generated, /"x": number/);
  const cli = join(dir, manifest.bin['driftwatch-check']);
  writeFileSync(join(cwd, 'fixture.json'), '{"total":42}');
  assert.equal(exec([cli, 'fixture.json', 'fixture.json', '--html', 'diff.html']).trim(), '[]');
  assert.match(readFileSync(join(cwd, 'diff.html'), 'utf8'), /No changes detected/);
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
