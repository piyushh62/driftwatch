import assert from 'node:assert/strict';
const controls = Object.fromEntries(['before','after','sample','result','run','reset','copy'].map(id => [id, {dataset:{}, selectedIndex:0}]));
globalThis.document = {getElementById: id => controls[id]};
await import('../docs/demo.js');
for (const [index, pattern] of [/BREAKING.*number → string/, /BREAKING.*missing/, /INFO.*paid/, /WARNING.*null/, /No structural/].entries()) {
  controls.sample.selectedIndex = index;
  await controls.sample.onchange();
  assert.match(controls.result.textContent, pattern);
}
controls.after.value = '{';
await controls.run.onclick();
assert.match(controls.result.textContent, /Invalid JSON/);
console.log('Playground checks passed');
