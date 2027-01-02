import { compare, emptyShape, isIdLike, learn } from './shape.js';
export function memoryStore() {
    const data = new Map();
    return {
        load: async (key) => data.get(key),
        save: async (key, baseline) => void data.set(key, baseline),
        delete: async (key) => void data.delete(key),
        clear: async () => data.clear(),
    };
}
function normalisePath(pathname, routes) {
    const parts = pathname.split('/');
    const route = routes.find((r) => {
        const wanted = r.split('/');
        return wanted.length === parts.length && wanted.every((w, i) => w.startsWith(':') || w === parts[i]);
    });
    if (route)
        return route;
    return parts
        .map((part) => {
        let text = part;
        try {
            text = decodeURIComponent(part);
        }
        catch { /* keep the raw segment */ }
        return text.includes('@') || isIdLike(text) ? ':id' : part;
    })
        .join('/');
}
async function readJson(response, limit) {
    const reader = response.body?.getReader();
    if (!reader)
        return undefined;
    const decoder = new TextDecoder();
    let text = '';
    let size = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done)
            break;
        size += value.byteLength;
        if (size > limit) {
            void reader.cancel().catch(() => { }); // not awaited: the caller still holds the other branch
            return undefined;
        }
        text += decoder.decode(value, { stream: true });
    }
    try {
        return { value: JSON.parse(text + decoder.decode()) };
    }
    catch {
        return undefined; // parse errors can quote the body, so they are not reported
    }
}
function monitor(options) {
    const { store = memoryStore(), minSamples = 20, maps = [], maxEndpoints = 500, onDrift = (e) => {
        if (e.severity === 'info')
            return; // new fields are too noisy to log by default
        console.warn(`[driftwatch] ${e.severity} ${e.key} ${e.path}: ${e.expected} -> ${e.actual}`);
    }, onError = () => { }, } = options;
    const confirmations = options.confirmations ?? 1;
    if (!Number.isSafeInteger(confirmations) || confirmations < 1)
        throw new RangeError('Invalid confirmations');
    const streaks = new Map();
    const pending = new Set();
    const queues = new Map();
    const endpoints = new Set();
    let full = false;
    // Bounds memory when URLs contain slugs that are not grouped by a route pattern.
    function admit(key) {
        if (endpoints.has(key))
            return true;
        if (endpoints.size < maxEndpoints)
            return !!endpoints.add(key);
        if (!full)
            console.warn(`[driftwatch] more than ${maxEndpoints} endpoints; new ones are ignored. Add "routes" patterns.`);
        full = true;
        return false;
    }
    const report = (error) => { try {
        onError(error);
    }
    catch { /* never throw into the app */ } };
    async function analyse(key, value) {
        const base = (await store.load(key)) ?? { v: 1, key, samples: 0, root: emptyShape(), reported: [] };
        const changes = base.samples >= minSamples ? compare(base.root, value, maps, minSamples)
            .filter(c => c.rule !== 'missing' || !options.optionalPaths?.includes(c.path)) : [];
        const fresh = [];
        const next = new Map();
        for (const change of changes) {
            const id = `${change.path}|${change.rule}`;
            if (base.reported.includes(id))
                continue;
            if (confirmations > 1 && change.severity !== 'info') {
                const token = JSON.stringify([change.path, change.rule, change.actual]);
                const count = (streaks.get(key)?.get(token) ?? 0) + 1;
                next.set(token, count);
                if (count < confirmations)
                    continue;
            }
            base.reported.push(id);
            fresh.push({ key, ...change });
        }
        if (next.size)
            streaks.set(key, next);
        else
            streaks.delete(key);
        // New fields are additive and get learned. Breaking changes and new nulls do not.
        const canLearn = changes.every(c => c.severity === 'info');
        if (canLearn) {
            learn(base.root, value, maps);
            base.samples++;
        }
        if (fresh.length || canLearn)
            await store.save(key, base);
        for (const event of fresh) {
            try {
                onDrift(event);
            }
            catch (error) {
                report(error);
            }
        }
    }
    // Reserve a queue slot before reading so slow responses cannot reorder the baseline.
    function submit(key, read, graphql = false) {
        if (!admit(key))
            return;
        const body = read().catch(error => { report(error); return undefined; });
        const job = (queues.get(key) ?? Promise.resolve()).then(async () => {
            const result = await body;
            if (!result)
                return;
            const value = result.value;
            if (graphql && (!value || typeof value !== 'object' || !('data' in value) ||
                ('errors' in value && Array.isArray(value.errors) && value.errors.length)))
                return;
            await analyse(key, value);
        }).catch(report).finally(() => {
            if (queues.get(key) === job)
                queues.delete(key);
            pending.delete(job);
        });
        queues.set(key, job);
        pending.add(job);
    }
    const flush = async () => { while (pending.size)
        await Promise.all(pending); };
    const reset = async () => { await flush(); await store.clear(); endpoints.clear(); streaks.clear(); full = false; };
    async function resetEndpoint(key) {
        if (!store.delete)
            throw new Error('Endpoint reset requires Store.delete');
        const remove = store.delete.bind(store);
        const task = (queues.get(key) ?? Promise.resolve()).then(async () => {
            await remove(key);
            streaks.delete(key);
            if (queues.get(key) === barrier)
                endpoints.delete(key);
            full = false;
        });
        // Later observations must wait for deletion even if the caller does not await reset.
        const barrier = task.catch(report).finally(() => {
            pending.delete(barrier);
            if (queues.get(key) === barrier)
                queues.delete(key);
        });
        pending.add(barrier);
        queues.set(key, barrier);
        return task;
    }
    return { submit, flush, reset, resetEndpoint, report };
}
function endpoint(options, url, method, status, body) {
    const graphql = options.graphqlPaths?.includes(url.pathname) ?? false;
    let key = `${method.toUpperCase()} ${url.host}${normalisePath(url.pathname, options.routes ?? [])} ${status}`;
    if (graphql) {
        let name = url.searchParams.get('operationName');
        if (method.toUpperCase() !== 'GET') {
            if (typeof body === 'string') {
                if (body.length > (options.maxBodyBytes ?? 1_000_000))
                    return;
                try {
                    body = JSON.parse(body);
                }
                catch {
                    return;
                }
            }
            name = body && typeof body === 'object' && 'operationName' in body ? body.operationName : null;
        }
        if (typeof name !== 'string' || !/^[_a-zA-Z][_a-zA-Z0-9]{0,127}$/.test(name))
            return;
        key += ' graphql:' + name;
    }
    for (const [param, allowed] of Object.entries(options.variants ?? {})) {
        const value = url.searchParams.get(param);
        if (value === null)
            continue;
        if (!allowed.includes(value) || url.searchParams.getAll(param).length !== 1)
            return;
        key += ' ' + encodeURIComponent(param) + '=' + encodeURIComponent(value);
    }
    return { key, graphql };
}
function isJson(type) {
    const mime = (String(type).split(';', 1)[0] ?? '').trim().toLowerCase();
    return mime === 'application/json' || mime.endsWith('+json');
}
export function watch(baseFetch, options = {}) {
    const { submit, flush, reset, resetEndpoint, report } = monitor(options);
    const watched = async (input, init) => {
        const response = await baseFetch(input, init);
        try {
            if (isJson(response.headers.get('content-type'))) {
                const request = input instanceof Request ? input : undefined;
                const url = new URL(request?.url ?? String(input), globalThis.location?.href);
                const id = endpoint(options, url, init?.method ?? request?.method ?? 'GET', response.status, init?.body);
                if (id)
                    submit(id.key, () => readJson(response.clone(), options.maxBodyBytes ?? 1_000_000), id.graphql);
            }
        }
        catch (error) {
            report(error);
        }
        return response;
    };
    return Object.assign(watched, { flush, reset, resetEndpoint });
}
// Snapshot before handing mutable objects back to the caller.
function snapshot(value, limit) {
    const json = JSON.stringify(value);
    if (json === undefined || json.length > limit || new TextEncoder().encode(json).length > limit)
        return;
    return { value: JSON.parse(json) };
}
export function watchJson(options = {}) {
    const { submit, flush, reset, resetEndpoint, report } = monitor(options);
    function observe(label, value) {
        try {
            if (!/^[A-Za-z0-9_.:-]{1,128}$/.test(label))
                throw new Error('Expected a short static label');
            submit('JSON ' + label, async () => snapshot(value, options.maxBodyBytes ?? 1_000_000));
        }
        catch (error) {
            report(error);
        }
    }
    return { observe, flush, reset, resetEndpoint };
}
export function watchAxios(client, options = {}) {
    const { submit, flush, reset, resetEndpoint, report } = monitor(options);
    function intercept(response) {
        try {
            const { config, status, headers, data } = response;
            if (config.responseType && config.responseType !== 'json')
                return response;
            if (!isJson(headers['content-type']))
                return response;
            const url = new URL(client.getUri(config), globalThis.location?.href);
            const id = endpoint(options, url, config.method ?? 'GET', status, config.data);
            if (id)
                submit(id.key, async () => snapshot(data, options.maxBodyBytes ?? 1_000_000), id.graphql);
        }
        catch (error) {
            report(error);
        }
        return response;
    }
    return { intercept, flush, reset, resetEndpoint };
}
