window.dwIndex = [
 ["JSON to schema","Generate from JSON samples","contracts.html","TypeScript Zod JSON Schema OpenAPI contract generator"],
 ["API","CI contract checks","api.html#tools","driftwatch-check diff HTML reports resetEndpoint confirmations"],
 [
  "Quick start",
  "Install DriftWatch",
  "guide.html#install-driftwatch",
  "Use Node.js 22.12 or later. The runtime includes TypeScript declarations. Choose your package manager below. INSTALL"
 ],
 [
  "Quick start",
  "Run an offline example",
  "guide.html#run-an-offline-example",
  "Save this as demo.mjs and run node demo.mjs. The first observation establishes a baseline. The second changes the type of the same field. import { watchJson } from '@piyushh62/driftwatch'\n\nconst orders = watchJson({\n  minSamples: 1,\n  onDrift: e => console.log(e.severity, e.path, e.expected, '→', e.actual)\n})\norders.observe('order', { total: 99 })\norders.observe('order', { total: '99' })\nawait orders.flush()"
 ],
 [
  "Quick start",
  "Check the result",
  "guide.html#check-the-result",
  "You should see the line below. Change the second value to 100 and run again. A different number has the same type, so the watcher stays silent. breaking total number → string"
 ],
 [
  "Quick start",
  "Move to real traffic",
  "guide.html#move-to-real-traffic",
  "Create a single watcher outside the request handler. Replace the example domain with your service. In production, start with the default 20 samples per group. import { watch } from '@piyushh62/driftwatch'\n\nconst api = watch(fetch, { routes: ['/orders/:id'] })\nexport async function getOrder(id) {\n  const res = await api('https://api.example.com/orders/' + encodeURIComponent(id))\n  if (!res.ok) throw new Error('HTTP ' + res.status)\n  return res.json()\n}"
 ],
 [
  "Quick start",
  "Before deployment",
  "guide.html#before-deployment",
  "Observe a mix of responses, including empty results and the last page. Configure expected variations before learning. Call await api.flush() before a short job exits. "
 ],
 [
  "How detection works",
  "Group requests",
  "concepts.html#group-requests",
  "An HTTP group combines method, host including port, normalized path and exact status. A 404 cannot teach the baseline for a 200. Numeric IDs and UUIDs are normalized automatically. GET api.example.com/orders/42   200   →   GET api.example.com/orders/:id 200\nGET api.example.com/orders/256  404   →   GET api.example.com/orders/:id 404"
 ],
 [
  "How detection works",
  "Learn a baseline",
  "concepts.html#learn-a-baseline",
  "The first 20 observations in each group teach the default baseline. Comparison starts on observation 21. A field counts as required only when present in every learned instance of its parent and that parent has appeared at least minSamples times. "
 ],
 [
  "How detection works",
  "Compare nested data",
  "concepts.html#compare-nested-data",
  "Array elements share an item shape. A change at items[].price may apply to only one item. Keys are joined with dots, so literal dotted keys can collide with nested paths. Empty arrays supply no evidence about item types. {\"items\":[{\"price\":40}]}    →    {\"items\":[{\"price\":\"40\"}]}\nitems[].price  ·  breaking  ·  number → string"
 ],
 [
  "How detection works",
  "Update or retain",
  "concepts.html#update-or-retain",
  "An observation containing only informational changes can extend the learned shape. A warning or breaking change prevents that response from updating the baseline. Alerts are deduplicated by group, path and rule. "
 ],
 [
  "How detection works",
  "Know the boundary",
  "concepts.html#know-the-boundary",
  "A value changing from 20 to −20 still has type number. Use explicit validation for ranges, enum membership, permissions and business rules. A watcher cannot report an endpoint that receives no traffic. "
 ],
 [
  "Fetch and Axios",
  "Fetch responses",
  "integrations.html#fetch-responses",
  "Only application/json and +json content types are inspected. A clone is read in the background. Network errors still reject the original request. This example uses a local stub so it can run offline. import { watch } from '@piyushh62/driftwatch'\n\nlet count = 0\nconst api = watch(async () => Response.json({\n  id: count++ === 0 ? 42 : '42'\n}), { minSamples: 1, onDrift: console.log })\n\nfor (const id of [1, 2]) {\n  const response = await api('https://example.com/users/' + id)\n  console.log(await response.json())\n}\nawait api.flush()"
 ],
 [
  "Fetch and Axios",
  "Axios interceptors",
  "integrations.html#axios-interceptors",
  "Install axios separately. Register the interceptor once on a dedicated instance. Only fulfilled JSON responses are monitored. Remove the interceptor when disposing the client to avoid duplicate processing. import axios from 'axios'\nimport { watchAxios } from '@piyushh62/driftwatch'\n\nconst client = axios.create({ baseURL: 'https://api.example.com' })\nconst tracker = watchAxios(client, { onError: console.error })\nconst handle = client.interceptors.response.use(tracker.intercept)\ntry {\n  await client.get('/orders/7')\n} finally {\n  client.interceptors.response.eject(handle)\n  await tracker.flush()\n}"
 ],
 [
  "Fetch and Axios",
  "Response limits",
  "integrations.html#response-limits",
  "Fetch checks the byte count while reading. Axios and direct JSON observations serialize the object first. Avoid oversized responses and custom objects with expensive serialization. Streams and binary Axios responses are skipped. "
 ],
 [
  "GraphQL and REST variants",
  "Named GraphQL operations",
  "graphql.html#named-graphql-operations",
  "Use the exact GraphQL path. Include operationName in the GET query or in a JSON string passed as init.body for POST. Use different names for different selection sets. import { watch } from '@piyushh62/driftwatch'\nconst api = watch(fetch, { graphqlPaths: ['/graphql'] })\nawait api('https://api.example.com/graphql', {\n  method: 'POST',\n  headers: { 'Content-Type': 'application/json' },\n  body: JSON.stringify({\n    operationName: 'OrderSummary',\n    query: 'query OrderSummary { orders { id total } }'\n  })\n})"
 ],
 [
  "GraphQL and REST variants",
  "Skipped operations",
  "graphql.html#skipped-operations",
  "Anonymous queries, batches and opaque POST Request bodies are skipped on configured paths. A monitored reply must contain data. A nonempty errors array skips even partial data. Names must match the pattern below. ^[_a-zA-Z][_a-zA-Z0-9]{0,127}$"
 ],
 [
  "GraphQL and REST variants",
  "Separate REST variants",
  "graphql.html#separate-rest-variants",
  "Only declared query parameters split the group. A missing parameter uses the default group. A repeated or unlisted value for a configured parameter skips the observation. Never include tokens among variant values. const api = watch(fetch, {\n  routes: ['/users/:slug'],\n  variants: { view: ['summary', 'detail'] },\n  optionalPaths: ['nextCursor', 'items[].subtitle']\n})"
 ],
 [
  "GraphQL and REST variants",
  "Optional pagination",
  "graphql.html#optional-pagination",
  "A missing nextCursor on the last page is allowed with these settings. A change from a string to a number still produces an alert. The policy applies to the whole watcher. Use separate watchers for unrelated APIs. "
 ],
 [
  "SDK and framework recipes",
  "AI and MCP structured output",
  "recipes.html#ai-and-mcp-structured-output",
  "Pass parsed JSON rather than raw model text. Separate tool versions using static labels. This can detect a missing citations array but cannot assess whether a citation is correct. import { watchJson } from '@piyushh62/driftwatch'\nconst tracker = watchJson({ minSamples: 1, onDrift: console.log })\ntracker.observe('search.v1', { answer: 'A', citations: [] })\ntracker.observe('search.v1', { answer: 'B' })\nawait tracker.flush()"
 ],
 [
  "SDK and framework recipes",
  "Zod validation",
  "recipes.html#zod-validation",
  "Observe the raw payload before parsing. A schema may strip unknown fields or transform a string into a number, hiding upstream drift. import { watchJson } from '@piyushh62/driftwatch'\nimport { z } from 'zod'\nconst product = z.object({ price: z.number().positive() })\nconst tracker = watchJson()\nexport function validate(raw) {\n  tracker.observe('product', raw)\n  return product.parse(raw)\n}"
 ],
 [
  "SDK and framework recipes",
  "Ky and ofetch",
  "recipes.html#ky-and-ofetch",
  "For REST calls, pass a watched fetch implementation to Ky. With ofetch you can observe the returned object directly. Reuse both clients. import { watch, watchJson } from '@piyushh62/driftwatch'\nimport ky from 'ky'\nimport { ofetch } from 'ofetch'\nconst client = ky.create({ fetch: watch(fetch) })\nconst monitor = watchJson()\nconst data = await ofetch('https://api.example.com/catalog')\nmonitor.observe('catalog', data)"
 ],
 [
  "SDK and framework recipes",
  "TanStack Query",
  "recipes.html#tanstack-query",
  "Call the watcher inside queryFn. Cache hits do not count as network samples. Each actual retry can produce an observation. import { watch } from '@piyushh62/driftwatch'\nconst api = watch(fetch)\nexport const ordersQuery = {\n  queryKey: ['orders'],\n  queryFn: async ({ signal }) => {\n    const res = await api('/orders', { signal })\n    if (!res.ok) throw new Error('HTTP ' + res.status)\n    return res.json()\n  }\n}"
 ],
 [
  "API reference",
  "watch",
  "api.html#watch",
  "Returns a Fetch-compatible function with flush and reset. Awaiting fetch does not wait for analysis. Pass standard input and RequestInit arguments. A custom baseFetch is useful in tests. watch(baseFetch: typeof fetch, options?: Options): Watched"
 ],
 [
  "API reference",
  "watchAxios",
  "api.html#watchaxios",
  "Returns an interceptor plus flush and reset. The client must expose getUri(config). The interceptor returns the original response object. Axios is supplied by your app. const { intercept, flush, reset } = watchAxios(client, options)"
 ],
 [
  "API reference",
  "watchJson",
  "api.html#watchjson",
  "observe queues a snapshot and returns immediately. A label must be 1–128 ASCII letters, digits, dots, underscores, colons or hyphens. Use the same label for comparable payloads. Circular data and BigInt can cause serialization errors. const { observe, flush, reset } = watchJson(options)\nobserve('catalog.v1', payload)"
 ],
 [
  "API reference",
  "memoryStore and fileStore",
  "api.html#memorystore-and-filestore",
  "memoryStore() is the default per watcher. A shared store reuses baselines by key. Supply fileStore(directory) for Node persistence. See the storage guide before sharing a directory. import { memoryStore } from '@piyushh62/driftwatch'\nimport { fileStore } from '@piyushh62/driftwatch/node'\nconst temporary = memoryStore()\nconst persistent = fileStore('.drift')"
 ],
 [
  "API reference",
  "flush and reset",
  "api.html#flush-and-reset",
  "flush waits for submitted analysis jobs. It cannot wait for a request that has not returned yet or promises started inside your callbacks. reset drains pending analysis and clears the entire store and endpoint list. Stop incoming work before resetting. await tracker.flush()\n// Only after intentionally retiring every baseline in this store\nawait tracker.reset()"
 ],
 [
  "API reference",
  "TypeScript exports",
  "api.html#typescript-exports",
  "The package ships declarations for Options, Watched, DriftEvent, Change, Shape, Store and Baseline. Keep this module in the browser bundle and import the Node store only in server code. import type { Options, DriftEvent } from '@piyushh62/driftwatch'\nconst onDrift = (event: DriftEvent) => console.log(event.rule)\nconst options = { minSamples: 20, onDrift } satisfies Options"
 ],
 [
  "Configuration",
  "All options",
  "options.html#all-options",
  "Defaults apply when an option is omitted. minSamples maxBodyBytes maxEndpoints routes graphqlPaths variants maps optionalPaths store onDrift onError"
 ],
 [
  "Configuration",
  "Dynamic keys",
  "options.html#dynamic-keys",
  "A dictionary keyed by usernames should learn the shape of each value. Mark its path explicitly to avoid learning usernames as field names. Groups of more than 200 keys and ID-like keys may automatically become maps. const api = watch(fetch, {\n  maps: ['usersByName', 'teams[].membersByName'],\n  optionalPaths: ['nextCursor'],\n  routes: ['/teams/:team/members/:member']\n})"
 ],
 [
  "Configuration",
  "Tuning the limits",
  "options.html#tuning-the-limits",
  "A watcher admits up to 500 distinct groups by default. It keeps existing groups and skips further new ones when full. If many path slugs represent the same resource, add a route pattern before raising the cap. The byte limit is a separate per-response check. "
 ],
 [
  "Configuration",
  "Changing grouping rules",
  "options.html#changing-grouping-rules",
  "A route change can put new observations under a different key. Start a separate store when changing grouping or map policies. Verify the new baseline before retiring the old one. "
 ],
 [
  "Events and alerts",
  "Event fields",
  "events.html#event-fields",
  "The key identifies a response group. path points to the property, or $ for a root change. expected and actual describe kinds rather than raw field values. {\n  \"key\": \"GET api.example.com/orders/:id 200\",\n  \"path\": \"items[].price\",\n  \"rule\": \"type\",\n  \"severity\": \"breaking\",\n  \"expected\": \"number\",\n  \"actual\": \"string\"\n}"
 ],
 [
  "Events and alerts",
  "Filter by severity",
  "events.html#filter-by-severity",
  "The rules are missing, type, null and new-field. A first non-null value after an all-null baseline is informational. Filter on severity rather than assuming that every type event is breaking. import { watch } from '@piyushh62/driftwatch'\nconst api = watch(fetch, {\n  onDrift({ severity, rule, path }) {\n    if (severity === 'breaking') console.warn(rule, path)\n  },\n  onError() { console.warn('Monitoring failed') }\n})"
 ],
 [
  "Events and alerts",
  "Avoid repeated notifications",
  "events.html#avoid-repeated-notifications",
  "One group, path and rule produces one notification until reset or a fresh baseline. Changing the actual type again may reuse that rule. Track frequency separately if you need per-request metrics. "
 ],
 [
  "Events and alerts",
  "Callback failures",
  "events.html#callback-failures",
  "Store and synchronous monitoring failures are sent to onError. Handle asynchronous rejections inside your own callback. Invalid JSON and oversized bodies can be skipped without a notification. "
 ],
 [
  "Storage and privacy",
  "Persist across restarts",
  "storage.html#persist-across-restarts",
  "Use a dedicated non-public directory. Exclude it from version control and choose an appropriate retention policy. An observation can trigger a disk write even without an alert. import { watch } from '@piyushh62/driftwatch'\nimport { fileStore } from '@piyushh62/driftwatch/node'\n\nconst api = watch(fetch, {\n  store: fileStore('.drift/orders'),\n  onError: () => console.error('Check the baseline directory')\n})"
 ],
 [
  "Storage and privacy",
  "Implement a store",
  "storage.html#implement-a-store",
  "The key, sample count, shape and reported rule identifiers form a versioned baseline. Use a separate namespace for each application and environment. clear must only delete the records owned by that store. interface Store {\n  load(key: string): Promise<Baseline | undefined>\n  save(key: string, baseline: Baseline): Promise<void>\n  clear(): Promise<void>\n}"
 ],
 [
  "Storage and privacy",
  "Multiple workers",
  "storage.html#multiple-workers",
  "In-process ordering is per watcher and per group. Separate processes writing one directory can overwrite each other. Use isolated directories or centralize observations. A malformed JSON file causes relearning. "
 ],
 [
  "Storage and privacy",
  "What may be sensitive",
  "storage.html#what-may-be-sensitive",
  "The built-in stores retain structure rather than raw response bodies. URL segments, field names, labels, operation names and allowlisted query values can still identify people. Configure routes and maps first. Never use real credentials in the playground. "
 ],
 [
  "Impact CLI",
  "Install and search",
  "cli.html#install-and-search",
  "Run from the project root. If the alert path is total and the local response variable is order, search for order.total. npm install -D @babel/parser@7.29.21\nnpx driftwatch-impact order.total src\nnpx driftwatch-impact 'result.items[].price' src --fail-on-match"
 ],
 [
  "Impact CLI",
  "Interpret the result",
  "cli.html#interpret-the-result",
  "Output is one JSON record per match. Lines and columns start at 1. The example below shows a potential use site that needs review. {\"file\":\"src/Order.tsx\",\"line\":12,\"column\":9}"
 ],
 [
  "Impact CLI",
  "Exit status in CI",
  "cli.html#exit-status-in-ci",
  "Exit 0 means the scan completed. With --fail-on-match, matches return 1. Errors including invalid syntax, a missing parser or no supported files return 2. Check the outcome before treating silence as a clean scan. - name: Check removed order field\n  run: npx --no-install driftwatch-impact order.total src --fail-on-match"
 ],
 [
  "Impact CLI",
  "What the scanner misses",
  "cli.html#what-the-scanner-misses",
  "The scanner recognizes direct reads, optional chaining, literal string keys and numeric array indexes. It cannot resolve aliases, destructuring, dynamic indexes or data flow between files. Unrelated variables can match. Hidden directories, symlinks and common build folders are skipped. "
 ],
 [
  "Testing and CI",
  "Assert an event",
  "testing.html#assert-an-event",
  "Save as drift.test.mjs. The test intentionally changes the response and checks that the detector reports it. The fixture uses one sample to keep the test deterministic. import test from 'node:test'\nimport assert from 'node:assert/strict'\nimport { watchJson } from '@piyushh62/driftwatch'\n\ntest('reports a missing total', async () => {\n  const events = []\n  const tracker = watchJson({\n    minSamples: 1,\n    onDrift: e => events.push(e)\n  })\n  tracker.observe('order', { total: 99 })\n  tracker.observe('order', {})\n  await tracker.flush()\n  assert.equal(events.length, 1)\n  assert.equal(events[0].path, 'total')\n  assert.equal(events[0].rule, 'missing')\n})"
 ],
 [
  "Testing and CI",
  "Run the test",
  "testing.html#run-the-test",
  "Run after installing the package. In CI, commit the lockfile and run npm ci on Node 22.12 or later before this command. node --test drift.test.mjs"
 ],
 [
  "Testing and CI",
  "Fail on a regression",
  "testing.html#fail-on-a-regression",
  "For an API contract check, compare a reviewed fixture with the actual response and require zero breaking events. Assert that a response was received and parsed separately. Silent skips cannot establish that a contract passed. assert.deepEqual(events.filter(e => e.severity === 'breaking'), [])"
 ],
 [
  "Troubleshooting",
  "No drift alert",
  "troubleshooting.html#no-drift-alert",
  "Check that the request reached the watcher and has a supported JSON content type. Confirm the method, status, route and operation name match. Verify the body fits the byte limit. Wait for the learning window and call flush before reading results. "
 ],
 [
  "Troubleshooting",
  "Only one warning appears",
  "troubleshooting.html#only-one-warning-appears",
  "Repeated events are intentionally suppressed. Reproduce with a fresh in-memory watcher rather than resetting a shared production store. Supply onDrift to see info events. "
 ],
 [
  "Troubleshooting",
  "Unexpected missing fields",
  "troubleshooting.html#unexpected-missing-fields",
  "Compare a complete list page with its final page. Add known optional paths or separate response variants. A field inside an array uses the path items[].name. "
 ],
 [
  "Troubleshooting",
  "GraphQL replies are ignored",
  "troubleshooting.html#graphql-replies-are-ignored",
  "Check the exact pathname, including trailing slashes. Provide operationName in the JSON body string for POST. Verify the reply has data and no nonempty errors array. "
 ],
 [
  "Troubleshooting",
  "File state disappears",
  "troubleshooting.html#file-state-disappears",
  "Check the working directory, write permissions, application restarts and other writers. A new directory or malformed JSON baseline starts a new learning period. Do not log the original payload when debugging. "
 ],
 [
  "Troubleshooting",
  "Report a reproducible issue",
  "troubleshooting.html#report-a-reproducible-issue",
  "Include the package and Node versions, watcher options, two synthetic JSON samples and expected versus actual events. Remove tokens, people’s names and internal URLs. ISSUE"
 ]
];
