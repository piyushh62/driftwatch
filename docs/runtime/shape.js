const ID_PATTERNS = [
    /^\d+$/,
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    /^[0-9A-HJKMNP-TV-Z]{26}$/i,
    /^[0-9a-f]{12,}$/i,
    /^[a-z]+_\d{3,}$/i,
    /^(?=(?:.*\d){3})[\w-]{16,}$/,
];
// Email addresses only: keys such as "@type" or "@odata.context" are ordinary field names.
const EMAIL = /^[^@\s]+@(?!odata\.)[^@\s]+\.[a-z]{2,}$/i;
export const isIdLike = (text) => EMAIL.test(text) || ID_PATTERNS.some((p) => p.test(text));
export const emptyShape = () => ({ n: 0, kinds: [], objects: 0 });
const kindOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const join = (path, name) => (path ? `${path}.${name}` : name);
// Real records can be wide (a GitHub repository has about 90 fields), so the cut-off is generous.
const MAX_FIELDS = 200;
const looksLikeMap = (keys, path, maps) => maps.includes(path) || keys.length > MAX_FIELDS || keys.some(isIdLike);
// Fold previous observations into a dictionary without keeping the data keys.
function promote(shape) {
    const map = (shape.map ??= emptyShape());
    for (const child of Object.values(shape.fields ?? {}))
        mergeShape(map, child);
    delete shape.fields;
    return map;
}
function mergeShape(target, source) {
    target.n += source.n;
    target.objects += source.objects;
    for (const kind of source.kinds)
        if (!target.kinds.includes(kind))
            target.kinds.push(kind);
    if (source.items)
        mergeShape((target.items ??= emptyShape()), source.items);
    if (source.map)
        mergeShape(promote(target), source.map);
    for (const [key, child] of Object.entries(source.fields ?? {})) {
        if (target.map)
            mergeShape(target.map, child);
        else {
            const fields = (target.fields ??= {});
            if (!Object.hasOwn(fields, key))
                fields[key] = emptyShape();
            mergeShape(fields[key], child);
            if (Object.keys(fields).length > MAX_FIELDS)
                promote(target);
        }
    }
}
export function learn(shape, value, maps, path = '') {
    const kind = kindOf(value);
    shape.n++;
    if (!shape.kinds.includes(kind))
        shape.kinds.push(kind);
    if (kind === 'array') {
        for (const item of value)
            learn((shape.items ??= emptyShape()), item, maps, `${path}[]`);
        return;
    }
    if (kind !== 'object')
        return;
    shape.objects++;
    const entries = Object.entries(value);
    const distinct = new Set([...Object.keys(shape.fields ?? {}), ...entries.map(([k]) => k)]);
    if (shape.map || looksLikeMap([...distinct], path, maps)) {
        const map = shape.map ?? promote(shape);
        for (const [key, v] of entries)
            if (key !== '__proto__')
                learn(map, v, maps, join(path, '*'));
        return;
    }
    const fields = (shape.fields ??= {});
    for (const [name, v] of entries) {
        if (name === '__proto__')
            continue;
        if (!Object.hasOwn(fields, name))
            fields[name] = emptyShape();
        learn(fields[name], v, maps, join(path, name));
    }
}
// minSeen: how often an object must have been seen before its fields can count as required.
export function compare(shape, value, maps, minSeen, path = '', out = []) {
    const kind = kindOf(value);
    if (!shape.kinds.includes(kind)) {
        const isNull = kind === 'null';
        // A field that has only ever been null has no type to break yet.
        const onlyNull = shape.kinds.length === 1 && shape.kinds[0] === 'null';
        out.push({ path: path || '$', rule: isNull ? 'null' : 'type', severity: isNull ? 'warning' : onlyNull ? 'info' : 'breaking',
            expected: shape.kinds.join(' | '), actual: kind });
        return out;
    }
    if (kind === 'array' && shape.items) {
        for (const item of value)
            compare(shape.items, item, maps, minSeen, `${path}[]`, out);
    }
    if (kind !== 'object')
        return out;
    const object = value;
    if (shape.map) {
        if (shape.map.n)
            for (const [key, v] of Object.entries(object))
                if (key !== '__proto__')
                    compare(shape.map, v, maps, minSeen, join(path, '*'), out);
        return out;
    }
    if (looksLikeMap(Object.keys(object), path, maps))
        return out; // never report data keys
    const fields = shape.fields ?? {};
    for (const [name, child] of Object.entries(fields)) {
        if (!Object.hasOwn(object, name) && child.n === shape.objects && shape.objects >= minSeen) {
            out.push({ path: join(path, name), rule: 'missing', severity: 'breaking', expected: child.kinds.join(' | '), actual: 'missing' });
        }
    }
    for (const [name, v] of Object.entries(object)) {
        if (Object.hasOwn(fields, name))
            compare(fields[name], v, maps, minSeen, join(path, name), out);
        else if (name !== '__proto__') {
            out.push({ path: join(path, name), rule: 'new-field', severity: 'info', expected: 'absent', actual: kindOf(v) });
        }
    }
    return out;
}
