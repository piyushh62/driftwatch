import assert from 'node:assert/strict';
const controls = Object.fromEntries(['before','after','sample','editor','edit','preview','result','run','reset','copy','diff','left','right'].map(id => [id, {dataset:{}, value:0, setAttribute(key,value) { this[key] = value; }, focus() {}}]));
controls.sample.querySelector = () => controls.sample;
const element = () => ({ children: [], append(...items) { this.children.push(...items); } });
globalThis.document = {getElementById: id => controls[id], createDocumentFragment: element, createElement: element};
for (const side of ['left','right']) controls[side].replaceChildren = fragment => { controls[side].rows = fragment.children; };
await import('../docs/demo.js');
for (const [index, pattern] of [/BREAKING.*number → string/, /BREAKING.*missing/, /INFO.*paid/, /WARNING.*null/, /No structural/].entries()) {
  controls.sample.value = index;
  await controls.sample.onchange();
  assert.match(controls.result.textContent, pattern);
  assert.equal(controls.diff.hidden, false);
  const changed = side => controls[side].rows.some(row => row.className.includes("changed"));
  assert.equal(changed("left"), [0,1,3].includes(index));
  assert.equal(changed("right"), [0,2,3].includes(index));
}
controls.edit.onclick();
assert.equal(controls.editor.hidden, false);
assert.equal(controls.edit['aria-pressed'], 'true');
controls.after.value = '{';
await controls.run.onclick();
assert.match(controls.result.textContent, /Invalid JSON/);

assert.equal(controls.diff.hidden, true);
assert.equal(controls.editor.hidden, false);
await controls.reset.onclick();
assert.equal(controls.editor.hidden, true);
assert.equal(controls.preview['aria-pressed'], 'true');
console.log('Playground checks passed');
