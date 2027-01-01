import { watchJson } from './runtime/index.js';

import { highlight } from './highlight.js';
let revision = 0;
function invalidate() {
  revision++;
  setEditing(true);
}
const byId = id => document.getElementById(id);
function setEditing(editing) {
  byId('diff').hidden = editing;
  byId('editor').hidden = !editing;
  byId('preview').setAttribute('aria-pressed', String(!editing));
  byId('edit').setAttribute('aria-pressed', String(editing));
}
const baseline = { order: { id: 42, total: 99 } };
const samples = [
  { id: 42, total: '99' }, { id: 42 }, { id: 42, total: 99, paid: true },
  { id: 42, total: null }, { id: 43, total: 55 },
];
const result = byId('result');
function display(message, alert = false) {
  result.dataset.alert = String(alert);
  result.textContent = message;
}
function showError(message) {
  setEditing(true);
  display(message, true);
}
async function compare() {
  const current = ++revision;
  const values = [];
  const events = [];
  let failed = false;
  const tracker = watchJson({
    minSamples: 1,
    onDrift: event => events.push(event),
    onError: () => { failed = true; },
  });
  for (const id of ['before', 'after']) {
    const input = byId(id).value;
    if (input.length > 16000) return showError('Use at most 16,000 characters per response.');
    let value;
    try { value = JSON.parse(input); }
    catch { return showError('Invalid JSON in ' + (id === 'before' ? 'baseline.' : 'incoming response.')); }
    values.push(value);
    tracker.observe('demo', value);
  }
  await tracker.flush();
  if (revision !== current) return;
  if (failed) return showError('Could not process this response. Try a smaller example.');
  try {
    highlight(byId('left'), values[0], events);
    highlight(byId('right'), values[1], events);
    setEditing(false);
  } catch { return showError('Unable to render deeply nested JSON.'); }
  display(events.map(e => e.severity.toUpperCase() + '   ' + e.path + '   ' + e.expected + ' → ' + e.actual).join('\n')
    || 'No structural change detected.', events.some(e => e.severity !== 'info'));
}
function reset() {
  byId('before').value = JSON.stringify(baseline, null, 2);
  byId('after').value = JSON.stringify({ order: samples[byId('sample').querySelector(':checked').value] }, null, 2);
  return compare();
}
byId('edit').onclick = () => {
  revision++;
  setEditing(true);
  byId('before').focus();
};
byId('preview').onclick = compare;
byId('run').onclick = async () => {
  await compare();
  if (!byId('diff').hidden) byId('preview').focus({preventScroll:true});
};
byId('reset').onclick = reset;
byId('sample').onchange = reset;
for (const id of ['before', 'after']) byId(id).oninput = () => { invalidate(); display('Compare again to update the result.'); };
// Installation controls live in site.js.
reset();
