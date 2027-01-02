import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Baseline, Store } from './index.js';

const OWN_FILE = /^[0-9a-f]{32}\.json$/;

export function fileStore(dir: string): Store {
  const file = (key: string) => join(dir, `${createHash('sha256').update(key).digest('hex').slice(0, 32)}.json`);
  const missing = (error: unknown) => (error as NodeJS.ErrnoException).code === 'ENOENT';
  return {
    async load(key) {
      try {
        const data = JSON.parse(await readFile(file(key), 'utf8')) as Baseline;
        return data.v === 1 ? data : undefined;
      } catch (error) {
        if (missing(error) || error instanceof SyntaxError) return undefined; // corrupt file: relearn
        throw error;
      }
    },
    async save(key, baseline) {
      await mkdir(dir, { recursive: true });
      const temp = `${file(key)}.${randomUUID()}.tmp`;
      await writeFile(temp, JSON.stringify(baseline));
      await rename(temp, file(key));
    },
    async delete(key) { await rm(file(key), { force: true }); },
    async clear() {
      let names: string[];
      try { names = await readdir(dir); } catch (error) { if (missing(error)) return; throw error; }
      // Only remove files this store created.
      for (const name of names) if (OWN_FILE.test(name)) await rm(join(dir, name), { force: true });
    },
  };
}
