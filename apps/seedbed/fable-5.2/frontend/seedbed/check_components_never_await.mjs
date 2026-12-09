import { perFile, standalone } from './findings.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'components_never_await'
export const advice =
  'move the work into a .ts module or a hook: a read is a query, a write is a mutation, a parse that can fail is a function'
const CHAINED = /^(then|catch|finally)$/

function finding(ts, node) {
  const modifiers = ts.isFunctionLike(node) ? (node.modifiers ?? []) : []

  if (modifiers.some(modifier => modifier.kind === ts.SyntaxKind.AsyncKeyword)) {
    return 'async function in a component file'
  }

  if (ts.isTryStatement(node)) {
    return 'try in a component file'
  }

  const callee = ts.isCallExpression(node) ? node.expression : null

  return callee && ts.isPropertyAccessExpression(callee) && CHAINED.test(callee.name.text)
    ? `.${callee.name.text}() in a component file`
    : null
}

function find(file, path) {
  if (!/\.[mc]?tsx$/.test(path)) {
    return []
  }

  const ts = typescript()

  return nodes(file)
    .map(node => [startLine(file, node), finding(ts, node)])
    .filter(([, text]) => text)
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
