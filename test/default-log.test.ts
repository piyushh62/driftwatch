import { expect, it, vi } from 'vitest';
import { watch } from '../src/index.js';

it('logs breaking changes but not new fields by default', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  let body: unknown = { a: 1 };
  const api = watch(async () => Response.json(body), { minSamples: 1 });
  const send = async () => { await api('https://x.test/log'); await api.flush(); };
  await send();
  body = { a: 1, b: 2 };
  await send();
  expect(warn).not.toHaveBeenCalled();
  body = { a: 'one', b: 2 };
  await send();
  expect(warn).toHaveBeenCalledOnce();
  warn.mockRestore();
});
