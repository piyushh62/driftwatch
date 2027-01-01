import { expect, it } from 'vitest';
import { watch, type DriftEvent } from '../src/index.js';

it('treats a wide record as fields, not as a map', async () => {
  let body: Record<string, unknown> = Object.fromEntries(Array.from({ length: 120 }, (_, i) => [`field${i}`, i]));
  const events: DriftEvent[] = [];
  const api = watch(async () => Response.json(body), { minSamples: 3, onDrift: (e) => events.push(e) });
  const send = async () => { await api('https://x.test/repo'); await api.flush(); };
  for (let i = 0; i < 3; i++) await send();
  body = { ...body, field1: 'one' };
  delete body.field2;
  await send();
  expect(events.map((e) => [e.rule, e.path])).toEqual([['missing', 'field2'], ['type', 'field1']]);
});

it('does not call a field required after seeing its object only once', async () => {
  let body: unknown = { extra: { a: 1, b: 2 } };
  const events: DriftEvent[] = [];
  const api = watch(async () => Response.json(body), { minSamples: 3, onDrift: (e) => events.push(e) });
  const send = async () => { await api('https://x.test/item'); await api.flush(); };
  await send();
  body = {};
  await send();
  await send();
  body = { extra: { a: 1 } };
  await send();
  expect(events).toEqual([]);
});
