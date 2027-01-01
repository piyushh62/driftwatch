import { expect, it } from 'vitest';
import { compare, emptyShape, learn } from '../src/shape.js';
import { watchJson, type DriftEvent } from '../src/index.js';

const seed = Number(process.env.DRIFT_SEED ?? 20270101);
const rounds = Number(process.env.DRIFT_ROUNDS ?? 1000);
if (!Number.isSafeInteger(seed) || !Number.isInteger(rounds) || rounds < 1 || rounds > 50000) {
  throw new Error('Use an integer seed and 1–50000 rounds');
}

function generator(initial: number) {
  let state = initial >>> 0;
  const pick = (n: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor(state * n / 4294967296);
  };
  const keys = ['name', 'children', 'constructor', 'toString', '__proto__', 'total', '@type', 'β', 'a.b', '0', '', 'x@y.test'];
  function value(depth: number): unknown {
    switch (pick(depth ? 6 : 4)) {
      case 0: return null;
      case 1: return pick(2) === 1;
      case 2: return pick(100000);
      case 3: return 'synthetic-' + pick(10000);
      case 4: return Array.from({ length: pick(5) }, () => value(depth - 1));
      default: return Object.fromEntries(Array.from({ length: pick(5) }, () => [keys[pick(keys.length)]!, value(depth - 1)]));
    }
  }
  return value;
}

it(`round-trips learned JSON shapes (seed ${seed}, ${rounds} cases)`, () => {
  const value = generator(seed);
  for (let i = 0; i < rounds; i++) {
    const input = value(5);
    const shape = emptyShape();
    learn(shape, input, []);
    const saved = JSON.stringify(shape);
    const changes = compare(JSON.parse(saved), input, [], 1);
    expect(changes, 'case ' + i).toEqual([]);
    expect(saved).not.toContain('synthetic-');
  }
}, 60000);

it('detects mutations once even with randomized neighboring fields', async () => {
  const value = generator(seed);
  const events: DriftEvent[] = [];
  const errors: unknown[] = [];
  const watcher = watchJson({ minSamples: 1, onDrift: e => events.push(e), onError: e => errors.push(e) });
  for (let i = 0; i < 100; i++) {
    const label = 'sample.' + i;
    const payload = value(4);
    watcher.observe(label, { payload, total: i });
    const changed = i % 2 ? { payload } : { payload, total: String(i) };
    watcher.observe(label, changed);
    watcher.observe(label, changed);
  }
  await watcher.flush();
  expect(errors).toEqual([]);
  expect(events).toHaveLength(100);
  for (let i = 0; i < 100; i++) {
    expect(events.find(e => e.key === 'JSON sample.' + i)).toMatchObject({
      rule: i % 2 ? 'missing' : 'type', severity: 'breaking', path: 'total',
    });
  }
});

it('preserves earlier nested shapes without retaining keys when a dictionary is detected late', () => {
  const input = [{ alice: { tags: ['blue'] } }, { '123': { tags: [1] } }];
  const shape = emptyShape();
  learn(shape, input, []);
  expect(JSON.stringify(shape)).not.toContain('alice');
  expect(compare(shape, input, [], 1)).toEqual([]);
  expect(compare(shape, [{ '456': { tags: [false] } }], [], 1)).toMatchObject([
    { rule: 'type', path: '[].*.tags[]', actual: 'boolean' },
  ]);
});
