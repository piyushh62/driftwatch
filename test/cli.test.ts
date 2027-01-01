import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';

async function run(args: string[]) {
  const argv = process.argv;
  const exitCode = process.exitCode;
  const out = vi.spyOn(console, 'log').mockImplementation(() => {});
  const err = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    process.argv = ['node', 'driftwatch-impact', ...args];
    process.exitCode = 0;
    vi.resetModules();
    await import('../src/cli.js');
    await vi.dynamicImportSettled();
    return { status: process.exitCode, lines: out.mock.calls.map(([line]) => line), error: err.mock.calls[0]?.[0] };
  } finally {
    process.argv = argv;
    process.exitCode = exitCode;
    out.mockRestore();
    err.mockRestore();
  }
}

it('scans nested sources, skips generated files and fails only on request', async () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-cli-'));
  try {
    for (const dir of ['src', 'dist', '.cache', 'node_modules']) {
      mkdirSync(join(root, dir));
      writeFileSync(join(root, dir, 'user.ts'), 'user.name;');
    }
    writeFileSync(join(root, 'other.d.ts'), 'invalid!');
    const hits = await run(['user.name', root]);
    expect(hits.status).toBe(0);
    expect(hits.lines.map(line => JSON.parse(line))).toEqual([{file: join(root, 'src', 'user.ts'), line: 1, column: 1}]);
    expect((await run(['user.name', root, '--fail-on-match'])).status).toBe(1);
    expect((await run(['user.email', root, '--fail-on-match'])).status).toBe(0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

it('returns status 2 for usage errors, empty directories and invalid syntax', async () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-invalid-'));
  try {
    expect(await run(['user', root])).toMatchObject({status: 2, error: expect.stringContaining('Usage:')});
    expect(await run(['user.name', root])).toMatchObject({status: 2, error: expect.stringContaining('No supported')});
    writeFileSync(join(root, 'broken.ts'), 'const x =');
    expect(await run(['user.name', root])).toMatchObject({status: 2, error: expect.stringContaining('Cannot scan')});
  } finally { rmSync(root, { recursive: true, force: true }); }
});
