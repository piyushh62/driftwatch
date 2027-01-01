import { expect, it } from 'vitest';

it('loads both entry points', async () => {
  await expect(import('../src/index.js')).resolves.toBeDefined();
  await expect(import('../src/node.js')).resolves.toBeDefined();
});
