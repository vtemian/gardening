import { existsSync } from 'node:fs'
import { basename, join } from 'node:path'

import * as config from './config.mjs'
import { ROOT } from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import * as scan from './scan.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'tool_calls'
export const advice = 'add the call to the owning module and import that'
const OWNERS = Object.fromEntries(
  Object.entries(config.reasons(name, 'owners')).filter(([, files]) => Array.isArray(files)),
)
const SPAWNERS = /^(spawn|spawnSync|exec|execSync|execFile|execFileSync|execa|execaSync|execaCommand|execaCommandSync|\$)$/

function program(ts, node) {
  const callee = ts.isPropertyAccessExpression(node.expression) ? node.expression.name : node.expression

  if (!ts.isIdentifier(callee) || !SPAWNERS.test(callee.text) || node.arguments.length === 0) {
    return null
  }

  const head = node.arguments[0]
  const first = ts.isArrayLiteralExpression(head) ? head.elements[0] : head
  const words = first && ts.isStringLiteralLike(first) ? first.text.split(/\s+/).filter(Boolean) : []

  return words.length > 0 ? basename(words[0]) : null
}

function find(file, path) {
  const ts = typescript()
  const shown = scan.relative(path)
  const spawns = nodes(file).filter(node => ts.isCallExpression(node)).map(node => [node, program(ts, node)])

  return spawns
    .filter(([, called]) => called in OWNERS && !OWNERS[called].some(owner => shown.endsWith(owner)))
    .map(([node, called]) => [
      startLine(file, node),
      `${called} is called outside ${[...OWNERS[called]].sort().join(', ')}; call one of those instead`,
    ])
}

function stale() {
  return Object.entries(OWNERS).flatMap(([tool, owners]) =>
    owners.filter(owner => !existsSync(join(ROOT, owner))).map(owner => `${owner}:0: owner of ${tool} does not exist`),
  )
}

export const rows = perFile(name, 'source', find, stale)

await standalone(import.meta.url, { name, advice, rows })
