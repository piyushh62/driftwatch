import { parse } from '@babel/parser';

import type { Node } from '@babel/types';

function pathOf(node: Node): string | undefined {
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'TSNonNullExpression' || node.type === 'TSAsExpression') return pathOf(node.expression);
  if (node.type !== 'MemberExpression' && node.type !== 'OptionalMemberExpression') return;
  const base = pathOf(node.object);
  if (!base) return;
  const prop = node.property;
  if (!node.computed && prop.type === 'Identifier') return base + '.' + prop.name;
  if (node.computed && prop.type === 'NumericLiteral') return base + '[]';
  if (node.computed && prop.type === 'StringLiteral' && /^[\w$]+$/.test(prop.value)) return base + '.' + prop.value;
  return undefined;
}

export function candidates(filename: string, source: string, target: string) {
  const ast = parse(source, {
    sourceType: 'unambiguous',
    plugins: [...(/\.[cm]?tsx?$/.test(filename) ? ['typescript' as const] : []),
      ...(/\.[cm]?ts$/.test(filename) ? [] : ['jsx' as const])],
  });
  const hits: { file: string; line: number; column: number }[] = [];
  function visit(value: unknown): void {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!value || typeof value !== 'object' || !('type' in value)) return;
    const node = value as Node;
    if ((node.type === 'MemberExpression' || node.type === 'OptionalMemberExpression')
      && pathOf(node) === target && node.loc) {
      hits.push({ file: filename, line: node.loc.start.line, column: node.loc.start.column + 1 });
    }
    for (const child of Object.values(node)) visit(child);
  }
  visit(ast.program);
  return hits;
}
