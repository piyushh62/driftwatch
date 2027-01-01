import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { fileStore } from '../src/node.js';
import { watchJson } from '../src/index.js';

it('resets before first use and preserves unrelated files on disk', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dw-reset-'));
  try {
    const dir = join(root, 'baselines');
    const tracker = watchJson({store: fileStore(dir)});
    await tracker.reset();
    tracker.observe('orders', { total: 25 });
    await tracker.flush();
    expect(await readdir(dir)).toHaveLength(1);
    await writeFile(join(dir, 'notes.json'), '{}');
    await tracker.reset();
    expect(await readdir(dir)).toEqual(['notes.json']);
    await expect(fileStore(join(dir, 'notes.json')).clear()).rejects.toBeDefined();
    await expect(fileStore(join(dir, 'notes.json')).load('key')).rejects.toBeDefined();
  } finally { await rm(root, { recursive: true, force: true }); }
});
