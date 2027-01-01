import { mkdtemp, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { memoryStore, watch, type DriftEvent, type Options } from '../src/index.js';
import { fileStore } from '../src/node.js';

const URL_ = 'https://x.test/item';
function setup(options: Options = {}) {
  let body: unknown;
  const events: DriftEvent[] = [];
  const api = watch(async () => Response.json(body), { minSamples: 3, onDrift: (e) => events.push(e), ...options });
  const send = async (value: unknown, url = URL_) => { body = value; await api(url); await api.flush(); };
  return { send, events };
}

it('does not call it breaking when an always-null field gets a value', async () => {
  const { send, events } = setup();
  for (let i = 0; i < 3; i++) await send({ at: null });
  await send({ at: 'today' });
  expect(events.map((e) => e.severity)).toEqual(['info']);
});

it('treats @ keys such as JSON-LD and OData as field names', async () => {
  const { send, events } = setup();
  const full = { '@type': 'Person', '@odata.context': 'u', 'members@odata.count': 1, name: 'a' };
  for (let i = 0; i < 3; i++) await send(full);
  const { name: _name, ...rest } = full;
  await send(rest);
  expect(events.map((e) => [e.rule, e.path])).toEqual([['missing', 'name']]);
});

it('stops adding endpoints at maxEndpoints', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const store = memoryStore();
  const { send } = setup({ store, maxEndpoints: 2 });
  for (const slug of ['a', 'b', 'c', 'd']) await send({}, `https://x.test/u/${slug}`);
  expect(await store.load('GET x.test/u/b 200')).toBeDefined();
  expect(await store.load('GET x.test/u/c 200')).toBeUndefined();
  expect(warn).toHaveBeenCalledOnce();
  warn.mockRestore();
});

it('relearns when a stored file is corrupt', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dw-'));
  const errors: unknown[] = [];
  const { send } = setup({ store: fileStore(dir), onError: (e) => errors.push(e) });
  await send({ a: 1 });
  await writeFile(join(dir, (await readdir(dir))[0]!), '{broken');
  await send({ a: 1 });
  expect(errors).toEqual([]);
});
