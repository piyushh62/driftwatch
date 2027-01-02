#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { diff, htmlReport } from './tools.js';

const args = process.argv.slice(2);
const [before, after, flag, report] = args;
if (!before || !after || !(args.length === 2 || (args.length === 4 && flag === '--html' && report))) {
  console.error('Usage: driftwatch-check baseline.json current.json [--html new-report.html]');
  process.exitCode = 2;
} else {
  try {
    const read = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));
    const changes = diff([read(before)], read(after));
    if (report) writeFileSync(report, htmlReport(changes), { flag: 'wx' });
    console.log(JSON.stringify(changes));
    process.exitCode = changes.some(c => c.severity === 'breaking') ? 1 : 0;
  } catch {
    console.error('Check JSON inputs and use a new, writable report path.');
    process.exitCode = 2;
  }
}
