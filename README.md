# DriftWatch — API schema drift detection for JavaScript and TypeScript

[![npm version](https://img.shields.io/npm/v/@piyushh62/driftwatch)](https://www.npmjs.com/package/@piyushh62/driftwatch)
[![Weekly downloads](https://img.shields.io/npm/dw/@piyushh62/driftwatch)](https://www.npmjs.com/package/@piyushh62/driftwatch)
[![CI](https://github.com/piyushh62/driftwatch/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/piyushh62/driftwatch/actions/workflows/ci.yml)
[![CodeQL](https://github.com/piyushh62/driftwatch/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/piyushh62/driftwatch/actions/workflows/codeql.yml)
[![OpenSSF Scorecard workflow](https://github.com/piyushh62/driftwatch/actions/workflows/scorecard.yml/badge.svg?branch=main)](https://github.com/piyushh62/driftwatch/actions/workflows/scorecard.yml)
[![Line coverage threshold](https://img.shields.io/badge/line_coverage_gate-95%25-257555)](https://github.com/piyushh62/driftwatch/actions/workflows/ci.yml)
[![Required dependencies](https://img.shields.io/badge/required_dependencies-0-257555)](https://www.npmjs.com/package/@piyushh62/driftwatch?activeTab=dependencies)
[![Browser entry gzip size](https://img.shields.io/badge/v0.2.1_browser_gzip-2.69_kB-257555)](#bundle-measurement)
[![Security report](https://img.shields.io/badge/security-Snyk-5145a5)](https://security.snyk.io/package/npm/@piyushh62%2Fdriftwatch)

[Interactive JSON playground](https://piyushh62.github.io/driftwatch/#play) · [Quick start](https://piyushh62.github.io/driftwatch/#docs) · [Report an issue](https://github.com/piyushh62/driftwatch/issues)

Catch missing JSON fields and unexpected type changes in REST and GraphQL responses.
DriftWatch learns from calls your app already makes with Fetch or Axios. It reports changes
locally and passes the response through. No schema, API key or required runtime dependency.

## Install

```sh
npm install @piyushh62/driftwatch
```

Node.js 22.12+ · TypeScript declarations included · MIT

## See a breaking change offline

Save as `demo.mjs` and run `node demo.mjs`. This example needs no server.

```js
import { watchJson } from '@piyushh62/driftwatch';

const orders = watchJson({
  minSamples: 1,
  onDrift: e => console.log(e.severity, e.path, e.expected, '->', e.actual),
});

orders.observe('order', { total: 42 });
orders.observe('order', { total: '42' });
await orders.flush();
```

Expected output

```text
breaking total number -> string
```

The demo learns from one sample. In an app, start with the default **20 samples per group**
and include representative responses such as the last page of a list.

## Monitor a REST API with Fetch

```js
import { watch } from '@piyushh62/driftwatch';

const api = watch(fetch, { routes: ['/users/:id'] });

export async function getUser(id) {
  const response = await api('https://api.example.com/users/' + encodeURIComponent(id));
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}
```

Replace the example host with your own. Create one watcher outside request handlers.
Only JSON and `+json` responses are observed. Method, host, normalized path and exact status
form the default group. A 404 response therefore learns separately from a 200 response.

## Understand the alerts

| What changed | Severity | Example |
| --- | --- | --- |
| Previously required field disappeared | breaking | `user.id` is missing |
| Unexpected non-null type | breaking | `price` changed from number to string |
| First unexpected null | warning | `email` is now null |
| New field or first value after only nulls | info | `nickname` appeared |

Default logging skips info. Supply `onDrift` to replace logging and get all levels.
Events contain `key`, `path`, `rule`, `severity`, `expected` and `actual`. A missing field is
flagged only when it appeared in every learned instance of its parent and that parent
has enough samples. A successful learning period cannot prove a field is required.

## Reduce noisy alerts

```ts
import { watch } from '@piyushh62/driftwatch';

const api = watch(fetch, {
  graphqlPaths: ['/graphql'],
  variants: { type: ['list', 'detail'] },
  optionalPaths: ['nextCursor', 'items[].subtitle'],
});
```

- On configured paths, supply a stable, unique GraphQL `operationName` in the GET query or JSON string in `init.body` for POST. Anonymous operations, batches, opaque Request bodies and replies with GraphQL errors are skipped. Selection sets with the same name share a baseline.
- Only allowlisted query values become part of the stored key. Missing parameters use the default group. Unknown or repeated configured values skip observation. Other query parameters are ignored.
- Optional paths apply to every endpoint on this watcher. They suppress missing-field alerts only. Use separate watchers for different policies.

## Axios

```ts
import axios from 'axios';
import { watchAxios } from '@piyushh62/driftwatch';

const client = axios.create({ baseURL: 'https://api.example.com' });
const tracker = watchAxios(client);
const id = client.interceptors.response.use(tracker.intercept);
await client.get('/users/1');
await tracker.flush();
client.interceptors.response.eject(id);
```

Register once on a dedicated client. Only fulfilled JSON responses are observed. Streams and binary responses are skipped. Axios is supplied by your application.

## Structured JSON from an SDK, AI model or MCP tool

```ts
import { watchJson } from '@piyushh62/driftwatch';

const tracker = watchJson({ minSamples: 1, onDrift: console.log });
tracker.observe('catalog.lookup', { price: 25 });
tracker.observe('catalog.lookup', { price: '25' });
await tracker.flush(); // price changed from number to string
```

Pass parsed JSON and a stable non-sensitive label. This checks structure only. No model or MCP connection is required. Axios and direct observations serialize data synchronously before applying the byte limit. Avoid very large objects. Labels, operation names, URL paths, selected variant values and field names can appear in storage and alerts. Never use secrets in them.


## Client and validation recipes

| Already using | Where to observe |
| --- | --- |
| Ky | Pass `watch(fetch)` as the `fetch` option to `ky.create` for REST calls. |
| ofetch | Call `tracker.observe('catalog', data)` on the parsed result. |
| TanStack Query | Use a shared watched Fetch client inside `queryFn`. Cache hits make no new HTTP observation. |
| Zod | Observe raw JSON before parsing so a transform or stripped field cannot hide a change. |

For example, keep explicit validation for rules like positive prices. DriftWatch observes
structural changes, so a negative number can still match a numeric baseline.

```js
import { z } from 'zod';
import { watchJson } from '@piyushh62/driftwatch';

const tracker = watchJson();
const product = z.object({ price: z.number().positive() });

export function parseProduct(raw) {
  tracker.observe('product', raw);
  return product.parse(raw);
}
```

Install only the integrations you use. These libraries are supplied by your application.

## Options and storage

All three watchers accept the same options. URL grouping options apply only to HTTP clients.

| Option | Default | Purpose |
| --- | --- | --- |
| `minSamples` | 20 | Learn before comparing each group. |
| `routes` | [] | Group slugs with patterns like `/users/:id`. |
| `maps` | [] | Treat dynamic object keys as data at paths like `usersByName`. |
| `graphqlPaths` | [] | Separate named operations on exact URL paths. |
| `variants` | {} | Split groups by allowlisted query values. |
| `optionalPaths` | [] | Ignore missing fields at exact paths. |
| `maxBodyBytes` | 1,000,000 | Skip large bodies. Fetch reads a clone up to this limit. |
| `maxEndpoints` | 500 | Stop admitting new groups at this limit until reset. |
| `store` | memory | Supply a store with async `load(key)`, `save(key, baseline)` and `clear()`. |
| `onDrift` | console warning | Receive each new event. |
| `onError` | silent | Handle monitoring errors such as store failures. |

For persistence on Node.js, use a dedicated directory outside your public web root.

```js
import { watch } from '@piyushh62/driftwatch';
import { fileStore } from '@piyushh62/driftwatch/node';

const api = watch(fetch, { store: fileStore('.drift') });
```

Call `await api.flush()` before a short-lived process exits. `await api.reset()` clears
**all groups in the store**, including those shared with other watchers. Use separate
stores where isolation matters. File storage can write on each learned response.

## Troubleshooting

- **No alert?** Check the sample count, status, JSON content type, size and endpoint cap.
  Pass `onError: console.error` during local debugging and call `flush()` in tests.
- **Too many alerts?** Separate variants first. Mark only genuinely optional paths.
- **Unexpected grouping?** Numeric IDs are normalized. Configure explicit routes for slugs.
  Never place secrets in path segments or labels. Keep baseline files out of source control.

## Find possible call sites after an alert

The optional CLI parses local JS, JSX, TS and TSX without running your code.
Install the parser in the same project. Runtime monitoring does not import it.

```sh
npm install -D @babel/parser@7.29.21
npx driftwatch-impact user.name src
npx driftwatch-impact 'result.items[].price' src --fail-on-match
```

If a response lost `name` and your code stores that response in `user`, search for `user.name`.
Each match prints one JSON line with a file, 1-based line and column. Exit status is 0 on success,
1 on a match with `--fail-on-match`, or 2 for errors including invalid syntax and empty directories.

This is a candidate list for review. It matches syntax such as `user?.name` and `user["name"]`.
Unrelated variables with the same name can match. Aliases, destructuring, dynamic keys and data flow
between files are outside its scope. Array paths match literal numeric indexes. Hidden directories,
symlinks, node_modules, build, dist and coverage are skipped during directory scans.

## Limitations

- Each change is reported once per group, path and rule. Call `api.reset()` to learn again.
- Fetch smoke-tested in Chromium 158. Other browsers remain unverified.
- Nothing is reported until an endpoint has `minSamples` responses.
- Plain slugs (`/users/rahul`) need a `routes` pattern. Name-like object keys need a `maps` entry,
  otherwise they are stored as field names.
- An object with more than 200 keys is treated as a map, so its field names are not checked.
- A field that was always `null` while learning has no known type, so its first value is only `info`.
- Several processes sharing one store: the last write wins. The memory store forgets on restart.

## License

MIT. See the LICENSE file included in the package.

## Bundle measurement

The v0.2.1 browser entry measured 2,687 bytes after minification and gzip. This excludes the Node store and CLI. Run the following after `npm ci` and `npm run build` in the repository.

```sh
node --input-type=module <<'JS'
import { rolldown } from 'rolldown'
import { gzipSync } from 'node:zlib'
const build = await rolldown({ input: 'dist/index.js', platform: 'browser' })
const { output } = await build.generate({ format: 'esm', minify: true })
console.log(gzipSync(output[0].code).length)
JS
```

## Updating the playground

After editing the browser runtime, run `npm run build`, copy `dist/index.js` and `dist/shape.js` to `docs/runtime/`, then run `node scripts/check-demo.mjs`. CI compares the deployed modules with the build.

## Project resources

[Contributing](https://github.com/piyushh62/driftwatch/blob/main/CONTRIBUTING.md) · [Security reporting](https://github.com/piyushh62/driftwatch/blob/main/SECURITY.md) · [Changelog](https://github.com/piyushh62/driftwatch/blob/main/CHANGELOG.md)
