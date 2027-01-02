import { performance } from 'node:perf_hooks';
import { watchJson } from '../dist/index.js';

const payload = { items: Array.from({ length: 10 }, (_, id) => ({ id, total: 99, paid: true })) };
const watcher = watchJson();
const batch = 100;
async function run() {
  for (let i = 0; i < batch; i++) watcher.observe('orders', payload);
  await watcher.flush();
}
for (let i = 0; i < 5; i++) await run();
const initial = process.memoryUsage().heapUsed;
let peak = initial;
const timings = [];
for (let i = 0; i < 100; i++) {
  const start = performance.now();
  await run();
  timings.push((performance.now() - start) * 1000 / batch);
  peak = Math.max(peak, process.memoryUsage().heapUsed);
}
timings.sort((a, b) => a - b);
console.log(JSON.stringify({
  node: process.version, bytes: Buffer.byteLength(JSON.stringify(payload)),
  observations: batch * timings.length, batchSize: batch,
  medianBatchUsPerObservation: timings[49], p95BatchUsPerObservation: timings[94],
  sampledHeapGrowthBytes: peak - initial,
}, null, 2));
