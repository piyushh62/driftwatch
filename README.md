# driftwatch: build brief for an AI coding agent
 
You are building an npm package in TypeScript. Read this whole file before doing anything.
Reply to me in Gujarati (Latin script). Write code, comments and package docs in English.
 
## 1. Working rules
 
1. Work only in one new repository for this project. Do not touch my other repositories.
2. Work on a feature branch and open a pull request per milestone. No force push. I merge.
3. **Never run `npm publish`.** I publish myself.
4. Never commit or ask me to paste tokens, passwords or `.env` files.
5. Ask me first before: creating a public repository, adding any runtime dependency, or changing the API below.
6. Run the tests and show me the real output. Never say something passes if you did not run it.
7. Ask me for my npm username and use it in place of `SCOPE`.
 
## 2. Problem
 
TypeScript types are checked at compile time only. When a third-party API silently changes a response
(`price: 100` becomes `price: "100"`), nothing complains until production breaks.
 
## 3. Product
 
`@SCOPE/driftwatch` wraps `fetch`, learns the shape of JSON responses from real app traffic, and warns when
a response no longer matches. Local only: no account, no server, no config file, no network calls of its own.
 
## 4. Step 0: check the competition (do this first)
 
Search npm and GitHub. Read `api-drift-detector`, `undrift-sdk` and `api-tape`. Do not copy their code.
Our difference must be: **passive, local-only learning from real traffic through a `fetch` wrapper.**
If a maintained package already does exactly this, stop and tell me before writing code.
 
## 5. Public API
 
```ts
import { watch } from '@SCOPE/driftwatch';
import { fileStore } from '@SCOPE/driftwatch/node';
 
const api = watch(fetch, {
  store: fileStore('.drift'),            // default: in-memory store
  minSamples: 20,                        // no alerts before this many samples
  routes: ['/users/:username'],          // optional URL patterns
  maps: ['data.usersByName'],            // objects whose keys are data, not field names
  maxBodyBytes: 1_000_000,
  onDrift: (event) => console.warn(event) // default: one-line console.warn
});
 
const res = await api('https://api.example.com/users/1'); // behaves exactly like fetch
await api.flush();   // wait for pending analysis (tests, serverless)
await api.reset();   // forget baselines and learn again
```
 
`DriftEvent`: `{ key, path, rule, severity, expected, actual }`, for example path `data[].price`.
 
## 6. Behaviour
 
**Never break the app**
- Return the original `Response`. Analyse `response.clone()` in the background and never delay the caller.
- Catch every internal error. Report it through an optional `onError`.
- Analyse only `application/json` and `+json`. Skip event streams and bodies over `maxBodyBytes`
  (read incrementally and stop at the limit).
 
**Endpoint key:** method + host + normalised path + status code.
- Accept `string`, `URL` and `Request` input.
- Drop the query string and hash completely.
- Replace ID-like segments (digits, UUID, ULID, long hex or token-like, anything with `@`) with `:id`.
- `routes` patterns override the guess. Document that plain slugs such as `/users/rahul` need a pattern.
 
**Shape**
- Per path, record observed types (`string`, `number`, `boolean`, `null`, `object`, `array`) and how often
  each object field was present. Merge all array items. Empty arrays teach nothing about items.
- **Never store values.** Collapse an object into a `*` map if it is listed in `maps`, has ID-like or
  email-like keys, or has more than 50 distinct keys. Those keys must not be stored or printed.
 
**Drift rules** (only after `minSamples`)
 
| Rule | Severity |
|---|---|
| New non-null type at a path | breaking |
| A field present in every sample is now missing | breaking |
| `null` where it was never seen | warning |
| New field | info |
 
- Optional fields never raise a "missing" alert.
- Report each (key, path, rule) once. Do not merge a drifting response into the baseline.
 
**Storage**
- Interface: `load`, `save`, `clear`. Include a schema version in saved data.
- Core code must run in browsers: no Node imports outside the `/node` entry.
- `fileStore`: one hashed filename per key, atomic write (temp file, then rename).
- Serialise updates per key so concurrent requests do not lose samples.
- Document limits: multiple processes are last-write-wins; memory store relearns after restart.
 
## 7. Package setup
 
- ESM only, `strict` TypeScript, Node 22+, built with `tsc`, tested with Vitest.
- Zero runtime dependencies and no install scripts.
- `exports` for `.` and `./node`, `"files": ["dist"]`, MIT license, `publishConfig.access: "public"`.
- Use current stable tool versions that are at least 14 days old. Commit the lockfile.
- Add `.drift/` to `.gitignore`. Add a GitHub Actions workflow for typecheck, test and build.
 
## 8. Tests that must pass
 
1. Caller can still read the body; a store that throws does not affect the request.
2. No alerts before `minSamples`.
3. `number` to `string` raises exactly one breaking event.
4. Missing optional field: no alert. Missing required field: breaking. New `null`: warning.
5. `/users/1` and `/users/2` share a key.
6. Sentinel values, query strings and email map keys never appear in stored files or events.
7. Non-JSON, event streams and oversized bodies are skipped.
8. 50 concurrent requests to one key count as 50 samples.
 
## 9. Milestones (stop for my review after each)
 
1. Step 0 findings.
2. Project setup.
3. Shape inference and merge (pure functions, tests).
4. Drift rules.
5. `fetch` wrapper, URL keys, memory store.
6. File store.
7. Public `README.md` (move this brief to `docs/SPEC.md`), with a 5-line example and a "Limitations" section.
8. Release check: show me `npm pack --dry-run`, then give me the publish command:
   `npm publish --access public`
 
## Not in version 1
 
CI mode, CLI, Axios adapter, Zod export, dashboard, alert integrations.
 
