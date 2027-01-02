import { compare, emptyShape, learn, type Change, type Shape } from './shape.js';

type Schema = Record<string, unknown>;
interface Output { schema: Schema; ts: string; zod: string }

function emit(shape?: Shape): Output {
  if (!shape?.kinds.length) return { schema: {}, ts: 'unknown', zod: 'z.unknown()' };
  const parts = shape.kinds.map((type): Output => {
    if (type === 'array') {
      const item = emit(shape.items);
      return { schema: { type, items: item.schema }, ts: 'Array<' + item.ts + '>', zod: 'z.array(' + item.zod + ')' };
    }
    if (type !== 'object') return { schema: { type }, ts: type, zod: 'z.' + type + '()' };
    if (shape.map) {
      const child = emit(shape.map);
      return {
        schema: { type, additionalProperties: child.schema },
        ts: 'Record<string, ' + child.ts + '>',
        zod: 'z.record(z.string(), ' + child.zod + ')',
      };
    }
    const required: string[] = [];
    const properties: Schema = Object.create(null);
    const fields: string[] = [];
    const validators: string[] = [];
    for (const [name, value] of Object.entries(shape.fields ?? {})) {
      const child = emit(value);
      const optional = value.n < shape.objects;
      if (!optional) required.push(name);
      properties[name] = child.schema;
      const quoted = JSON.stringify(name);
      fields.push(quoted + (optional ? '?' : '') + ': ' + child.ts);
      validators.push(quoted + ': ' + child.zod + (optional ? '.optional()' : ''));
    }
    return {
      schema: { type, properties, required },
      ts: fields.length ? '{ ' + fields.join('; ') + ' }' : 'Record<string, unknown>',
      zod: 'z.looseObject({ ' + validators.join(', ') + ' })',
    };
  });
  if (parts.length === 1) return parts[0]!;
  return {
    schema: { anyOf: parts.map(p => p.schema) },
    ts: parts.map(p => p.ts).join(' | '),
    zod: 'z.union([' + parts.map(p => p.zod).join(', ') + '])',
  };
}

function infer(samples: readonly unknown[], maps: string[]) {
  if (!samples.length) throw new Error('Provide at least one baseline sample');
  const root = emptyShape();
  for (const sample of samples) learn(root, JSON.parse(JSON.stringify(sample)), maps);
  return root;
}

export function contracts(samples: readonly unknown[], maps: string[] = []) {
  const { schema, ts, zod } = emit(infer(samples, maps));
  return {
    jsonSchema: { $schema: 'https://json-schema.org/draft/2020-12/schema', ...schema },
    openapi: {
      openapi: '3.1.0', paths: {}, info: { title: 'DriftWatch', version: '1.0.0' },
      components: { schemas: { ApiResponse: schema } },
    },
    typescript: 'export type ApiResponse = ' + ts + ';',
    zod: 'import { z } from "zod";\nexport const ApiResponse = ' + zod + ';',
  };
}

export function diff(samples: readonly unknown[], current: unknown, maps: string[] = []): Change[] {
  const changes = compare(infer(samples, maps), JSON.parse(JSON.stringify(current)), maps, 1);
  return [...new Map(changes.map(change => [JSON.stringify(change), change])).values()];
}

function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

export function htmlReport(changes: readonly Change[]) {
  const rows = changes.map(c => '<tr>' + [c.severity, c.path, c.rule, c.expected, c.actual]
    .map(s => '<td>' + escapeHtml(s) + '</td>').join('') + '</tr>').join('');
  const breaking = changes.filter(c => c.severity === 'breaking').length;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>DriftWatch · Contract report</title>
<style>body{font:16px/1.6 system-ui;background:#f5f8fc;color:#152743;margin:6vw auto;padding:0 5%;max-width:980px}
header{font-weight:700;color:#046456}h1{font-size:clamp(24px,5vw,40px);margin:.45em 0}
section{overflow:auto;border:1px solid #d8e1eb;border-radius:12px}table{border-collapse:collapse;width:100%;text-align:left;background:white}
th,td{padding:12px;border-bottom:1px solid #e7edf4}th{background:#132744;color:white}td{font:14px monospace;overflow-wrap:anywhere}
td:first-child{font-weight:bold}td:nth-child(4){color:#97321b;background:#fff5ef}td:last-child{color:#006758;background:#edfdf6}</style>
<header>DriftWatch / API contract</header><h1>${changes.length ? breaking + ' breaking · ' + changes.length + (changes.length === 1 ? ' change' : ' changes') : 'No changes detected'}</h1>
<section><table><thead><tr><th>Severity</th><th>Field</th><th>Rule</th><th>Baseline</th><th>Current</th></tr></thead><tbody>${rows}</tbody></table></section>
<p>Only field paths and inferred types are shown.</p></html>`;
}
