import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { expect, it, vi } from 'vitest';
import { contracts, diff, htmlReport } from '../src/tools.js';
import { watchJson, memoryStore, type DriftEvent } from '../src/index.js';
import { fileStore } from '../src/node.js';

it('isolates resets, preserving queued writes that follow deletion', async () => {
  const events: DriftEvent[] = [];
  const w = watchJson({ minSamples: 1, onDrift: e => events.push(e) });
  w.observe('a', 1);
  w.observe('b', 1);
  const done = w.resetEndpoint('JSON a');
  w.observe('a', 'new');
  w.observe('b', 'bad');
  await done;
  await w.flush();
  expect(events.map(e => e.key)).toEqual(['JSON b']);
  w.observe('a', 2);
  await w.flush();
  expect(events.at(-1)?.expected).toBe('string');
});

it('deletes only the selected file and frees an endpoint slot', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-'));
  try {
    const store = fileStore(dir);
    const w = watchJson({ store, maxEndpoints: 2 });
    w.observe('a', 1);
    w.observe('b', 2);
    await w.flush();
    await w.resetEndpoint('JSON a');
    w.observe('c', 3);
    await w.flush();
    expect(await store.load('JSON a')).toBeUndefined();
    for (const key of ['JSON b', 'JSON c']) expect(await store.load(key)).toBeDefined();
  } finally { rmSync(dir, { recursive: true }); }
});

it('never clears an unsupported store and rejects invalid thresholds', async () => {
  const store = memoryStore();
  delete store.delete;
  await expect(watchJson({ store }).resetEndpoint('JSON a')).rejects.toThrow('Store.delete');
  expect(() => watchJson({ confirmations: 0 })).toThrow();
});

it('counts consecutive responses, not repeated array entries or unrelated types', async () => {
  const events: DriftEvent[] = [];
  const w = watchJson({ minSamples: 1, confirmations: 2, onDrift: e => events.push(e) });
  for (const value of [1, 'x', 1, 'x', false, 'x']) w.observe('a', [value, value]);
  await w.flush();
  expect(events).toHaveLength(0);
  w.observe('a', ['x']);
  await w.flush();
  expect(events).toHaveLength(1);
  await w.resetEndpoint('JSON a');
  w.observe('a', {});
  w.observe('a', { extra: 42 });
  await w.flush();
  expect(events.at(-1)?.rule).toBe('new-field');
});

it('infers nullable unions, maps, optional keys and unknown items', () => {
  expect(() => contracts([])).toThrow();
  const c = contracts([{ list: [], ok: null, note: 'secret', data: { '123': true } },
    { list: [], ok: 1, data: { '456': false } }]);
  expect(c.jsonSchema).toMatchObject({ required: ['list','ok','data'], properties: {
    list: { items: {} }, ok: { anyOf: [{type:'null'}, {type:'number'}] },
    data: { additionalProperties: { type: 'boolean' } },
  }});
  expect(c.openapi.paths).toEqual({});
  expect(c.openapi.components.schemas.ApiResponse).toMatchObject({ type: 'object' });
  expect(c.typescript).toContain('"note"?: string');
  expect(c.zod).toContain('z.string().optional()');
  expect(JSON.stringify(c)).not.toMatch(/secret|123|456/);
  expect(contracts([{}]).typescript).toContain('Record<string, unknown>');
  expect(contracts([[1]]).typescript).toContain('Array<number>');
});

it('escapes field names and does not include response values in reports', () => {
  const key = `<ScRiPt>"&'</ScRiPt>`;
  const changes = diff([[{ [key]: 1 }]], [{ [key]: 'private' }, { [key]: 'private' }]);
  expect(changes).toHaveLength(1);
  const html = htmlReport(changes);
  expect(html).not.toContain(key);
  expect(html).not.toContain('private');
  expect(html).toContain('<td>[].&lt;ScRiPt&gt;&quot;&amp;&#39;&lt;/ScRiPt&gt;</td>');
  expect(htmlReport([])).toContain('No changes detected');
  expect(diff([{ a: 1 }, {}], {})).toEqual([]);
});

it('checks fixtures, returns distinct statuses and refuses to overwrite a file', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-'));
  const a = join(dir,'a'), b = join(dir,'b'), report = join(dir,'r');
  const { argv, exitCode } = process;
  const stdout = vi.spyOn(console,'log').mockImplementation(() => {});
  const stderr = vi.spyOn(console,'error').mockImplementation(() => {});
  async function run(...args: string[]) {
    process.argv = ['node','check', ...args];
    vi.resetModules();
    await import('../src/check.js');
    return process.exitCode;
  }
  try {
    writeFileSync(a, '{"x":1}');
    writeFileSync(b, '{}');
    expect(await run()).toBe(2);
    expect(await run(a,a)).toBe(0);
    expect(await run(a,b,'--html',report)).toBe(1);
    expect(readFileSync(report,'utf8')).toContain('missing');
    expect(await run(a,b,'--html',a)).toBe(2);
    expect(readFileSync(a,'utf8')).toBe('{"x":1}');
    writeFileSync(b,'bad input');
    expect(await run(a,b)).toBe(2);
  } finally {
    process.argv = argv;
    process.exitCode = exitCode;
    stdout.mockRestore();
    stderr.mockRestore();
    rmSync(dir, { recursive: true });
  }
});
