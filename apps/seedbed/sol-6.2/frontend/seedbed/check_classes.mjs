import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import * as scan from './scan.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'classes'
export const advice =
  'write functions over plain data; a class that wraps a real resource goes in "adapters" with the reason'
const ADAPTERS = config.reasons(name, 'adapters')
const BASES = config.option(name, 'bases', ['Error'])
const seen = new Set()

function base(ts, node) {
  const clause = (node.heritageClauses ?? []).find(heritage => heritage.token === ts.SyntaxKind.ExtendsKeyword)

  return clause ? clause.types[0].expression.getText() : ''
}

function isAllowed(ts, node, key) {
  const parent = base(ts, node).split('.').pop()

  return key in ADAPTERS || BASES.some(allowed => parent === allowed || parent.endsWith(allowed))
}

function find(file, path) {
  const ts = typescript()
  const classes = nodes(file).filter(node => ts.isClassDeclaration(node) || ts.isClassExpression(node))

  return classes.flatMap(node => {
    const called = node.name ? node.name.text : '(anonymous)'
    const key = `${scan.relative(path)}::${called}`

    seen.add(key)

    return isAllowed(ts, node, key) ? [] : [[startLine(file, node), `class ${called} is not an error or a listed adapter`]]
  })
}

function stale() {
  const gone = Object.keys(ADAPTERS).filter(key => !seen.has(key))

  return gone.map(key => `${key.split('::')[0]}:0: adapters entry ${key} names no class; delete it`)
}

export const rows = perFile(name, 'source', find, stale)

await standalone(import.meta.url, { name, advice, rows })
