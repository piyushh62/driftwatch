#!/usr/bin/env node
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ignored = new Set(['node_modules', 'dist', 'build', 'coverage']);
function* sources(path: string): Generator<string> {
  const stat = lstatSync(path);
  if (stat.isDirectory()) {
    for (const name of readdirSync(path).sort()) {
      if (!name.startsWith('.') && !ignored.has(name)) yield* sources(join(path, name));
    }
  } else if (stat.isFile() && /\.[cm]?[jt]sx?$/.test(path) && !path.endsWith('.d.ts')) {
    yield path;
  }
}

async function main() {
  const [target, root, ...flags] = process.argv.slice(2);
  if (!target || !root || flags.some(f => f !== '--fail-on-match') ||
      !/^[a-zA-Z_$][\w$]*(?:\[\]|\.[\w$]+)+$/.test(target)) {
    throw new Error('Usage: driftwatch-impact user.name src [--fail-on-match]');
  }
  const { candidates } = await import('./impact.js').catch(error => {
    if (error.code === 'ERR_MODULE_NOT_FOUND') throw new Error('Install @babel/parser@7 alongside DriftWatch for impact scans');
    throw error;
  });
  let scanned = 0;
  let found = false;
  for (const file of sources(root)) {
    const source = readFileSync(file, 'utf8');
    try {
      for (const hit of candidates(file, source, target)) {
        console.log(JSON.stringify(hit));
        found = true;
      }
    } catch (error) {
      throw new Error(`Cannot scan ${file}: ${String(error)}`);
    }
    scanned++;
  }
  if (!scanned) throw new Error('No supported source files found');
  if (found && flags.includes('--fail-on-match')) process.exitCode = 1;
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 2;
});
