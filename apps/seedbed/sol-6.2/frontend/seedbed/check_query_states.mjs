import { existsSync, readFileSync } from 'node:fs'

import { allowList } from './allow.mjs'
import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import * as scan from './scan.mjs'
import { namedFunctions, nodes, own, parse, startLine, typescript } from './source.mjs'

export const name = 'query_states'
export const advice =
  "branch on the query's isError (or show .error) before its data, and keep a sibling test that answers it with a 5xx"
const ALLOWED = allowList(name)
const QUERIES = config.option(name, 'queries', ['useQuery', 'useInfiniteQuery', 'useSuspenseQuery'])
const NEEDS_TEST = config.option(name, 'failure_test', true)
const FAILING = /status:\s*5\d\d\b|\(\s*5\d\d\s*,/
const HOOK = /^use[A-Z]/
let known = null

function callsQuery(ts, found, hooks) {
  return [found.body, ...own(found.body)].some(
    node => ts.isCallExpression(node) && ts.isIdentifier(node.expression) && hooks.has(node.expression.text),
  )
}

function projectHooks() {
  if (known) {
    return known
  }

  const ts = typescript()
  const declared = scan.filesFor(name, 'source').flatMap(path => namedFunctions(parse(path)))

  known = new Set(QUERIES)

  for (const found of declared.filter(candidate => HOOK.test(candidate.name) && callsQuery(ts, candidate, known))) {
    known.add(found.name)
  }

  return known
}

function bindings(ts, file) {
  const hooks = projectHooks()

  return nodes(file).filter(
    node =>
      ts.isVariableDeclaration(node) &&
      Boolean(node.initializer) &&
      ts.isCallExpression(node.initializer) &&
      ts.isIdentifier(node.initializer.expression) &&
      hooks.has(node.initializer.expression.text),
  )
}

function isHandled(ts, file, binding) {
  if (ts.isObjectBindingPattern(binding.name)) {
    return binding.name.elements.some(element => /^(isError|error)$/.test((element.propertyName ?? element.name).getText(file)))
  }

  return new RegExp(String.raw`\b${binding.name.getText(file)}\.(?:isError|error)\b`).test(file.text)
}

function isProven(path) {
  const test = path.replace(/(\.[mc]?tsx?)$/, '.test$1')

  return existsSync(test) && FAILING.test(readFileSync(test, 'utf8'))
}

function find(file, path) {
  const ts = typescript()
  const bound = bindings(ts, file).filter(binding => !ALLOWED.has(path, binding.name.getText(file)))
  const proven = !NEEDS_TEST || isProven(path)

  return bound.flatMap(binding => {
    const called = binding.name.getText(file).replace(/\s+/g, ' ')

    return [
      isHandled(ts, file, binding) ? null : `query ${called} never reads isError or error`,
      proven ? null : `query ${called} has no sibling test that answers it with a 5xx`,
    ]
      .filter(Boolean)
      .map(problem => [startLine(file, binding), problem])
  })
}

export const rows = perFile(name, 'source', find, ALLOWED.stale)

await standalone(import.meta.url, { name, advice, rows })
