import { allowList } from './allow.mjs'
import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import { isCallee, uses } from './references.mjs'
import { isExported, namedFunctions, own, startLine, typescript } from './source.mjs'

export const name = 'short_funcs'
export const advice = 'write its lines where the one call is; a helper that must exist goes in "kept" with the reason'
const MIN_STATEMENTS = config.option(name, 'min_statements', 3)
const KEPT = allowList(name, 'kept')
const SKIPPED = /^([A-Z]|use[A-Z])/

function branches(ts, body) {
  return own(body).some(
    node =>
      ts.isIfStatement(node) ||
      ts.isIterationStatement(node, false) ||
      ts.isSwitchStatement(node) ||
      ts.isTryStatement(node) ||
      ts.isConditionalExpression(node),
  )
}

function statements(ts, body) {
  return ts.isBlock(body) ? body.statements.length : 1
}

function isShort(ts, file, found) {
  if (SKIPPED.test(found.name) || isExported(ts, found.declaration) || branches(ts, found.body)) {
    return false
  }

  const read = uses(file, found.name)

  return statements(ts, found.body) < MIN_STATEMENTS && read.length === 1 && isCallee(ts, read[0])
}

function find(file, path) {
  const ts = typescript()

  return namedFunctions(file)
    .filter(found => isShort(ts, file, found) && !KEPT.has(path, found.name))
    .map(found => [
      startLine(file, found.identifier),
      `${found.name} has ${statements(ts, found.body)} statement(s) and one call site`,
    ])
}

export const rows = perFile(name, 'all', find, KEPT.stale)

await standalone(import.meta.url, { name, advice, rows })
