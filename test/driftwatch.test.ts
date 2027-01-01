import { mkdtemp, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { memoryStore, watch, type DriftEvent, type Options } from '../src/index.js';
import { fileStore } from '../src/node.js';

const USER = 'https://x.test/users/1';
function setup(options: Options = {}) {
  let body = '{}';
  let type = 'application/json';
  const events: DriftEvent[] = [];
  const store = options.store ?? memoryStore();
  const fake = (async () => new Response(body, { headers: { 'content-type': type } })) as typeof fetch;
  const api = watch(fake, { minSamples: 3, onDrift: (e) => events.push(e), ...options, store });
  const send = async (value: unknown, url = USER, contentType = 'application/json') => {
    body = JSON.stringify(value);
    type = contentType;
    const response = await api(url);
    await api.flush();
    return response;
  };
  const train = async (value: unknown, url = USER) => { for (let i = 0; i < 3; i++) await send(value, url); };
  const samples = async (key = 'GET x.test/users/:id 200') => (await store.load(key))?.samples;
  return { api, events, send, train, samples };
}

describe('watch', () => {
  it('leaves the response usable even when the store fails', async () => {
    const errors: unknown[] = [];
    const broken = { load: async () => { throw new Error('disk'); }, save: async () => {}, clear: async () => {} };
    const { send } = setup({ store: broken, onError: (e) => errors.push(e) });
    expect(await (await send({ a: 1 })).json()).toEqual({ a: 1 });
    expect(errors).toHaveLength(1);
  });

  it('stays quiet while learning', async () => {
    const { send, events } = setup();
    for (const price of [1, '2', null]) await send({ price });
    expect(events).toEqual([]);
  });

  it('reports a type change exactly once', async () => {
    const { send, train, events } = setup();
    await train({ data: [{ price: 1 }] });
    await send({ data: [{ price: '1' }, { price: '2' }] });
    await send({ data: [{ price: '3' }] });
    expect(events).toMatchObject([{ path: 'data[].price', rule: 'type', severity: 'breaking' }]);
  });

  it('separates optional, missing and null', async () => {
    const { send, events } = setup();
    await send({ id: 1, name: 'a', nick: 'b' });
    await send({ id: 2, name: 'c' });
    await send({ id: 3, name: 'd' });
    await send({ id: 4, name: 'e' });
    expect(events).toEqual([]);
    await send({ id: null });
    expect(events.map((e) => [e.path, e.severity])).toEqual([['name', 'breaking'], ['id', 'warning']]);
  });

  it('groups IDs and honours route patterns', async () => {
    const { send, samples } = setup({ routes: ['/people/:name'] });
    await send({}, 'https://x.test/users/1');
    await send({}, 'https://x.test/users/2');
    await send({}, 'https://x.test/people/rahul');
    expect(await samples()).toBe(2);
    expect(await samples('GET x.test/people/:name 200')).toBe(1);
  });

  it('keeps values, query strings and email keys out of files and events', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dw-'));
    const { send, train, events } = setup({ store: fileStore(dir) });
    const url = 'https://x.test/list?token=SECRET1';
    await train({ users: { 'rahul@example.com': { age: 1, note: 'SECRET2' } } }, url);
    await send({ users: { 'priya@example.com': { age: 'SECRET3', note: 'SECRET4' } } }, url);
    const files = await Promise.all((await readdir(dir)).map((f) => readFile(join(dir, f), 'utf8')));
    const everything = files.join() + JSON.stringify(events);
    expect(events).toMatchObject([{ path: 'users.*.age' }]);
    expect(everything).not.toMatch(/SECRET|rahul|priya/);
  });

  it('skips non-JSON, event streams and large bodies', async () => {
    const { send, samples } = setup({ maxBodyBytes: 20 });
    await send({ a: 1 }, USER, 'text/html');
    await send({ a: 1 }, USER, 'text/event-stream');
    const big = await send({ a: 'x'.repeat(100) });
    expect(await samples()).toBeUndefined();
    expect((await big.json()).a).toHaveLength(100);
  });

  it('counts concurrent requests and can reset', async () => {
    const { api, samples } = setup();
    await Promise.all(Array.from({ length: 50 }, () => api(USER)));
    await api.flush();
    expect(await samples()).toBe(50);
    await api.reset();
    expect(await samples()).toBeUndefined();
  });
});
