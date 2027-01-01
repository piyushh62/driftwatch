# @piyushh62/driftwatch

Warns when a JSON API stops looking the way it did. It wraps `fetch`, learns response shapes from
real traffic and keeps everything local. No dependencies, no config file. **Early version.**

    npm install @piyushh62/driftwatch

```ts
import { watch } from '@piyushh62/driftwatch';
import { fileStore } from '@piyushh62/driftwatch/node';

const api = watch(fetch, { store: fileStore('.drift') });
await api('https://api.example.com/users/1'); // same result as fetch
```

Options: `store`, `minSamples` (20), `routes`, `maps`, `maxBodyBytes` (1 MB), `onDrift`, `onError`.

By default only breaking changes and warnings are logged. Pass `onDrift` to receive new fields too.

## Limitations

- Each change is reported once per endpoint and path. Call `api.reset()` to learn again.
- Not tested in browsers yet.
- Nothing is reported until an endpoint has `minSamples` responses.
- Plain slugs (`/users/rahul`) need a `routes` pattern. Name-like object keys need a `maps` entry,
  otherwise they are stored as field names.
- An object with more than 200 keys is treated as a map, so its field names are not checked.
- A field that was always `null` while learning is reported when it first gets a value.
- Several processes sharing one store: the last write wins. The memory store forgets on restart.

## Develop

    npm ci
    npm run typecheck
    npm test
    npm run build

Similar tools are listed in [docs/STEP0.md](docs/STEP0.md).
