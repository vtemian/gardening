import { allowList } from './allow.mjs'
import { perFile, standalone } from './findings.mjs'
import { enclosing, nodes, startLine, typescript } from './source.mjs'

export const name = 'no_cast'
export const advice =
  'narrow it instead: check the value and throw, parse it at the boundary, or use `satisfies`; `as const` is fine'

const ALLOWED = allowList(name)

function isConst(ts, type) {
  return ts.isTypeReferenceNode(type) && type.typeName.getText() === 'const'
}

function finding(ts, file, node) {
  if ((ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)) && !isConst(ts, node.type)) {
    const inner = node.expression

    return ts.isAsExpression(inner) ? null : `cast: as ${node.type.getText(file).replace(/\s+/g, ' ')}`
  }

  if (ts.isNonNullExpression(node)) {
    return `non-null assertion: ${node.expression.getText(file).replace(/\s+/g, ' ').slice(0, 60)}!`
  }

  return null
}

function find(file, path) {
  const ts = typescript()

  return nodes(file)
    .map(node => [node, finding(ts, file, node)])
    .filter(([node, text]) => text && !ALLOWED.has(path, enclosing(ts, node)))
    .map(([node, text]) => [startLine(file, node), text])
}

export const rows = perFile(name, 'source', find, ALLOWED.stale)

await standalone(import.meta.url, { name, advice, rows })
