// Use text nodes for all user input, including JSON property names.
export function highlight(target, value, changes) {
  const fragment = document.createDocumentFragment();
  const paths = new Set(changes.map(e => e.path));
  function render(item, path, level, key, comma) {
    const row = document.createElement('span');
    row.className = 'line' + (paths.has(path || '$') ? ' changed' : '');
    row.append('  '.repeat(level));
    function token(type, text) {
      const span = document.createElement('span');
      span.className = type;
      span.textContent = text;
      row.append(span);
    }
    if (key !== undefined) token('key', JSON.stringify(key) + ': ');
    fragment.append(row);
    if (item === null || typeof item !== 'object') {
      token(typeof item === 'string' ? 'string' : 'literal', JSON.stringify(item));
      row.append(comma);
      return;
    }
    const array = Array.isArray(item);
    row.append(array ? '[' : '{');
    const entries = Object.entries(item);
    entries.forEach(([name, child], i) => {
      const nested = array ? path + '[]' : (path ? path + '.' : '') + name;
      render(child, nested, level + 1, array ? undefined : name, i < entries.length - 1 ? ',' : '');
    });
    const end = document.createElement('span');
    end.className = 'line';
    end.textContent = '  '.repeat(level) + (array ? ']' : '}') + comma;
    fragment.append(end);
  }
  render(value, '', 0, undefined, '');
  target.replaceChildren(fragment);
}
