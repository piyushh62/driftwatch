# @piyushh62/driftwatch

**Detect breaking API response changes at runtime**, without writing schemas. Warns when a JSON API stops looking the way it did. It wraps `fetch`, learns response shapes from
real traffic and keeps everything local. No dependencies, no config file. **Early version.**

    npm install @piyushh62/driftwatch

```ts
import { watch } from '@piyushh62/driftwatch';
import { fileStore } from '@piyushh62/driftwatch/node';

const api = watch(fetch, { store: fileStore('.drift') });
await api('https://api.example.com/users/1'); // same result as fetch
```

Options: `store`, `minSamples` (20), `routes`, `maps`, `maxBodyBytes` (1 MB), `maxEndpoints` (500), `onDrift`, `onError`.

By default only breaking changes and warnings are logged. Pass `onDrift` to receive new fields too.

## Reduce noisy alerts

```ts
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

- Each change is reported once per endpoint and path. Call `api.reset()` to learn again.
- Fetch smoke-tested in Chromium 158. Other browsers remain unverified.
- Nothing is reported until an endpoint has `minSamples` responses.
- Plain slugs (`/users/rahul`) need a `routes` pattern. Name-like object keys need a `maps` entry,
  otherwise they are stored as field names.
- An object with more than 200 keys is treated as a map, so its field names are not checked.
- A field that was always `null` while learning has no known type, so its first value is only `info`.
- Several processes sharing one store: the last write wins. The memory store forgets on restart.

## Develop

    npm ci
    npm run typecheck
    npm test
    npm run build

Similar tools are listed in [docs/STEP0.md](docs/STEP0.md).
