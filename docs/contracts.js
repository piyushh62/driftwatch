import { contracts } from './runtime/tools.js';
const input = document.querySelector('#samples');
const output = document.querySelector('#generated');
const status = document.querySelector('#sample-status');
const buttons = document.querySelectorAll('#formats button');
const save = document.querySelector('#save');
const example = input.value;
let format = 'typescript';
function render() {
  output.textContent = '';
  save.disabled = true;
  document.querySelector('.generator .copy').disabled = true;
  try {
    const samples = JSON.parse(input.value);
    if (!Array.isArray(samples) || !samples.length) throw new Error();
    const result = contracts(samples)[format];
    output.textContent = typeof result === 'string' ? result : JSON.stringify(result, null, 2);
    status.textContent = samples.length + (samples.length === 1 ? ' response' : ' responses') + ' · Generated locally';
    save.disabled = false;
    document.querySelector('.generator .copy').disabled = false;
  } catch {
    status.textContent = 'Enter a nonempty JSON array of response samples. Check brackets and commas.';
  }
}
for (const button of buttons) button.onclick = () => {
  format = button.dataset.format;
  for (const tab of buttons) tab.setAttribute('aria-pressed', String(tab === button));
  render();
};
input.addEventListener('input', render);
document.querySelector('#restore').onclick = () => { input.value = example; render(); };
save.onclick = () => {
  const link = document.createElement('a');
  const ts = format === 'typescript' || format === 'zod';
  link.href = URL.createObjectURL(new Blob([output.textContent], { type: ts ? 'text/plain' : 'application/json' }));
  link.download = format + (ts ? '.ts' : '.json');
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
render();
