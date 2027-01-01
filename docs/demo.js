import { watchJson } from './runtime/index.js';

const byId = id => document.getElementById(id);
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
async function compare() {
  const events = [];
  let failed = false;
  const tracker = watchJson({
    minSamples: 1,
    onDrift: event => events.push(event),
    onError: () => { failed = true; },
  });
  for (const id of ['before', 'after']) {
    const input = byId(id).value;
    if (input.length > 16000) return display('Use at most 16,000 characters per response.', true);
    let value;
    try { value = JSON.parse(input); }
    catch { return display('Invalid JSON in ' + (id === 'before' ? 'baseline.' : 'incoming response.'), true); }
    tracker.observe('demo', value);
  }
  await tracker.flush();
  if (failed) return display('Could not process this response. Try a smaller example.', true);
  display(events.map(e => e.severity.toUpperCase() + '   ' + e.path + '   ' + e.expected + ' → ' + e.actual).join('\n')
    || 'No structural change detected.', events.some(e => e.severity !== 'info'));
}
function reset() {
  byId('before').value = JSON.stringify(baseline, null, 2);
  byId('after').value = JSON.stringify({ order: samples[byId('sample').selectedIndex] }, null, 2);
  return compare();
}
byId('run').onclick = compare;
byId('reset').onclick = reset;
byId('sample').onchange = reset;
for (const id of ['before', 'after']) byId(id).oninput = () => display('Compare again to update the result.');
byId('copy').onclick = async event => {
  const button = event.currentTarget;
  try {
    await navigator.clipboard.writeText('npm i @piyushh62/driftwatch');
    button.textContent = 'Copied';
  } catch { button.textContent = 'Select text to copy'; }
};
reset();
