import { allowList } from './allow.mjs'
import { perFile, standalone } from './findings.mjs'
import { isCallee, passedByName, uses } from './references.mjs'
import { namedFunctions, nodes, startLine, typescript } from './source.mjs'

export const name = 'one_liners'
export const advice =
  'inline the expression where it is used; a function something forces to exist goes in "kept" with what forces it'
const KEPT = allowList(name, 'kept')
const SKIPPED = /^([A-Z]|use[A-Z])/

function single(ts, body) {
  if (!ts.isBlock(body)) {
    return body
  }

  const only = body.statements.length === 1 ? body.statements[0] : null

  return only && (ts.isReturnStatement(only) || ts.isExpressionStatement(only)) ? only : null
}

function isForced(ts, file, found) {
  const signature = found.value ?? found.declaration
  const rendersJsx = nodes(file).some(
    node => (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node)) && node.pos >= found.body.pos && node.end <= found.body.end,
  )

  return (
    SKIPPED.test(found.name) ||
    rendersJsx ||
    Boolean(signature.type && ts.isTypePredicateNode(signature.type)) ||
    uses(file, found.name).some(node => !isCallee(ts, node)) ||
    passedByName().has(found.name)
  )
}

function find(file, path) {
  const ts = typescript()

  return namedFunctions(file)
    .filter(found => single(ts, found.body) && !isForced(ts, file, found) && !KEPT.has(path, found.name))
    .map(found => [startLine(file, found.identifier), `${found.name} is one statement`])
}

export const rows = perFile(name, 'source', find, KEPT.stale)

await standalone(import.meta.url, { name, advice, rows })
