import fc from 'fast-check';
import { expect, it } from 'vitest';
import { compare, emptyShape, learn } from '../src/shape.js';

const options = {
  numRuns: 500,
  ...(process.env.DRIFT_SEED ? { seed: Number(process.env.DRIFT_SEED) | 0 } : {}),
};

it('preserves all previous observations when a record becomes a map', () => {
  fc.assert(fc.property(fc.jsonValue(), fc.jsonValue(), fc.nat(), (a, b, id) => {
    const before = { customer: { value: a } };
    const after = { [String(id)]: { value: b } };
    for (const samples of [[before, after], [after, before]]) {
      const shape = emptyShape();
      for (const sample of samples) learn(shape, sample, []);
      const restored = JSON.parse(JSON.stringify(shape));
      expect(restored.fields).toBeUndefined();
      for (const sample of samples) expect(compare(restored, sample, [], 1)).toEqual([]);
    }
  }), options);
}, 30000);

it('detects required fields inside dictionaries without leaking dynamic keys', () => {
  fc.assert(fc.property(fc.uuid(), fc.uuid(), fc.integer(), (oldId, newId, amount) => {
    const shape = emptyShape();
    learn(shape, { orders: { [oldId]: { amount } } }, []);
    const changes = compare(shape, { orders: { [newId]: {} } }, [], 1);
    expect(changes).toEqual([{
      path: 'orders.*.amount', rule: 'missing', severity: 'breaking',
      expected: 'number', actual: 'missing',
    }]);
    expect(JSON.stringify(shape)).not.toContain(oldId);
  }), options);
});
