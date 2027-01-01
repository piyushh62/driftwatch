import { expect, it } from 'vitest';
import { watch, watchAxios, watchJson, type DriftEvent } from '../src/index.js';

function fixture() {
  const events: DriftEvent[] = [];
  const options = { minSamples: 1, onDrift: (event: DriftEvent) => events.push(event) };
  return { options, events };
}

it('isolates operations and ignores anonymous, malformed and failed GraphQL calls', async () => {
  const { options, events } = fixture();
  let value: unknown;
  const api = watch(async () => Response.json(value), { ...options, graphqlPaths: ['/graphql'] });
  async function post(name: string, data: unknown) {
    value = data;
    await api('https://example.org/graphql', {
      method: 'POST', body: name === 'invalid' ? '{' : JSON.stringify({ operationName: name }),
    });
  }
  await post('User', { data: { id: 1 } });
  await post('List', { data: [] });
  await post('User', { data: null, errors: [{}] });
  await post('', { data: [] });
  await post('invalid', { data: [] });
  await api.flush();
  expect(events).toEqual([]);
  await post('User', { data: { id: '1' } });
  await api.flush();
  expect(events).toMatchObject([{ key: 'POST example.org/graphql 200 graphql:User', path: 'data.id' }]);
});

it('groups only approved variants and ignores missing optional paths, not type changes', async () => {
  const { options, events } = fixture();
  let value: unknown;
  const api = watch(async () => Response.json(value), {
    ...options, variants: { type: ['list', 'detail'] }, optionalPaths: ['nextCursor'],
  });
  async function send(type: string, data: unknown) {
    value = data;
    await api('https://example.org/items?type=' + type + '&token=private');
    await api.flush();
  }
  await send('list', { items: [], nextCursor: 'abc' });
  await send('detail', { id: 1 });
  await send('list', { items: [] });
  await send('private', {});
  await send('private', []);
  expect(events).toEqual([]);
  await send('list', { items: [], nextCursor: 1 });
  expect(events).toMatchObject([{ key: 'GET example.org/items 200 type=list', path: 'nextCursor' }]);
});

it('snapshots mutable tool results, keeps labels separate and resets', async () => {
  const { options, events } = fixture();
  const api = watchJson(options);
  const data = { answer: 1 };
  api.observe('tool.one', data);
  Object.assign(data, { answer: 'changed' });
  api.observe('tool.two', []);
  api.observe('tool.one', data);
  await api.reset();
  api.observe('tool.one', []);
  await api.flush();
  expect(events).toMatchObject([{ path: 'answer', expected: 'number', actual: 'string' }]);
});

it('preserves Axios response identity and ignores streams', async () => {
  const { options, events } = fixture();
  const api = watchAxios({ getUri: () => 'https://example.org/items' }, options);
  const response = { config: {}, headers: { 'content-type': 'application/json' }, status: 200, data: { id: 1 } };
  expect(api.intercept(response)).toBe(response);
  api.intercept({ ...response, config: { responseType: 'stream' }, data: [] });
  api.intercept({ ...response, data: {} });
  await api.flush();
  expect(events).toMatchObject([{ path: 'id', rule: 'missing' }]);
});

it('isolates serialization errors and skips oversized JSON', async () => {
  const { options, events } = fixture();
  const errors: unknown[] = [];
  const api = watchJson({ ...options, maxBodyBytes: 8, onError: e => errors.push(e) });
  api.observe('tool', 1n);
  api.observe('tool', '🌍🌍');
  api.observe('tool', 1);
  await api.flush();
  expect(errors).toHaveLength(1);
  expect(events).toEqual([]);
});
