import { compare, emptyShape, isIdLike, learn, type Change, type Shape } from './shape.js';

export type { Change, Shape };
export type DriftEvent = Change & { key: string };
export interface Baseline { v: 1; key: string; samples: number; root: Shape; reported: string[] }
export interface Store {
  load(key: string): Promise<Baseline | undefined>;
  save(key: string, baseline: Baseline): Promise<void>;
  clear(): Promise<void>;
}
export interface Options {
  store?: Store;
  minSamples?: number;
  routes?: string[];
  maps?: string[];
  maxBodyBytes?: number;
  maxEndpoints?: number;
  onDrift?: (event: DriftEvent) => void;
  onError?: (error: unknown) => void;
}
export type Watched = typeof fetch & { flush(): Promise<void>; reset(): Promise<void> };

export function memoryStore(): Store {
  const data = new Map<string, Baseline>();
  return {
    load: async (key) => data.get(key),
    save: async (key, baseline) => void data.set(key, baseline),
    clear: async () => data.clear(),
  };
}

function normalisePath(pathname: string, routes: string[]): string {
  const parts = pathname.split('/');
  const route = routes.find((r) => {
    const wanted = r.split('/');
    return wanted.length === parts.length && wanted.every((w, i) => w.startsWith(':') || w === parts[i]);
  });
  if (route) return route;
  return parts
    .map((part) => {
      let text = part;
      try { text = decodeURIComponent(part); } catch { /* keep the raw segment */ }
      return text.includes('@') || isIdLike(text) ? ':id' : part;
    })
    .join('/');
}

async function readJson(response: Response, limit: number): Promise<{ value: unknown } | undefined> {
  const reader = response.body?.getReader();
  if (!reader) return undefined;
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      void reader.cancel().catch(() => {}); // not awaited: the caller still holds the other branch
      return undefined;
    }
    text += decoder.decode(value, { stream: true });
  }
  try {
    return { value: JSON.parse(text + decoder.decode()) };
  } catch {
    return undefined; // parse errors can quote the body, so they are not reported
  }
}

export function watch(baseFetch: typeof fetch, options: Options = {}): Watched {
  const {
    store = memoryStore(), minSamples = 20, routes = [], maps = [], maxBodyBytes = 1_000_000, maxEndpoints = 500,
    onDrift = (e: DriftEvent) => {
      if (e.severity === 'info') return; // new fields are too noisy to log by default
      console.warn(`[driftwatch] ${e.severity} ${e.key} ${e.path}: ${e.expected} -> ${e.actual}`);
    },
    onError = () => {},
  } = options;
  const pending = new Set<Promise<void>>();
  const queues = new Map<string, Promise<void>>();
  const endpoints = new Set<string>();
  let full = false;

  // Bounds memory when URLs contain slugs that are not grouped by a route pattern.
  function admit(key: string): boolean {
    if (endpoints.has(key)) return true;
    if (endpoints.size < maxEndpoints) return !!endpoints.add(key);
    if (!full) console.warn(`[driftwatch] more than ${maxEndpoints} endpoints; new ones are ignored. Add "routes" patterns.`);
    full = true;
    return false;
  }
  const report = (error: unknown) => { try { onError(error); } catch { /* never throw into the app */ } };

  async function analyse(key: string, value: unknown) {
    const base = (await store.load(key)) ?? { v: 1 as const, key, samples: 0, root: emptyShape(), reported: [] };
    const changes = base.samples >= minSamples ? compare(base.root, value, maps, minSamples) : [];
    const fresh: DriftEvent[] = [];
    for (const change of changes) {
      const id = `${change.path}|${change.rule}`;
      if (base.reported.includes(id)) continue;
      base.reported.push(id);
      fresh.push({ key, ...change });
    }
    // New fields are additive and get learned. Breaking changes and new nulls do not.
    if (changes.every((c) => c.severity === 'info')) {
      learn(base.root, value, maps);
      base.samples++;
    }
    await store.save(key, base);
    for (const event of fresh) {
      try { onDrift(event); } catch (error) { report(error); }
    }
  }

  const watched = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const response = await baseFetch(input, init);
    try {
      const type = (response.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
      if (type === 'application/json' || type.endsWith('+json')) {
        const request = input instanceof Request ? input : undefined;
        const url = new URL(request ? request.url : String(input), globalThis.location?.href);
        const method = (init?.method ?? request?.method ?? 'GET').toUpperCase();
        const key = `${method} ${url.host}${normalisePath(url.pathname, routes)} ${response.status}`;
        if (!admit(key)) return response;
        const job: Promise<void> = readJson(response.clone(), maxBodyBytes)
          .then((body) => {
            if (!body) return;
            const next = (queues.get(key) ?? Promise.resolve()).then(() => analyse(key, body.value)).catch(report);
            queues.set(key, next);
            void next.then(() => { if (queues.get(key) === next) queues.delete(key); });
            return next;
          })
          .catch(report)
          .finally(() => pending.delete(job));
        pending.add(job);
      }
    } catch (error) {
      report(error);
    }
    return response;
  }) as Watched;

  watched.flush = async () => { while (pending.size) await Promise.all(pending); };
  watched.reset = async () => { await watched.flush(); await store.clear(); endpoints.clear(); full = false; };
  return watched;
}
