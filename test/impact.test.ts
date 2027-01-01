import { expect, it } from 'vitest';
import { candidates } from '../src/impact.js';

it('locates direct, optional and bracket reads in TSX, skipping strings and comments', () => {
  const code = [
    'const text = "user.name"; // user.name',
    'const render = (user: User) => <b>{user?.name}</b>;',
    'user["name"].trim();',
    'other.name; user.fullName;',
  ].join('\n');
  expect(candidates('view.tsx', code, 'user.name').map(hit => hit.line)).toEqual([2, 3]);
});

it('normalizes literal numeric indexes and rejects ambiguous dotted keys', () => {
  expect(candidates('view.js', 'data[0].name; data[3]?.name;', 'data[].name')).toHaveLength(2);
  expect(candidates('view.js', 'data["field.name"]', 'data.field.name')).toEqual([]);
});

it('surfaces invalid input instead of returning an empty result', () => {
  expect(() => candidates('broken.ts', 'const x =', 'user.name')).toThrow();
});
