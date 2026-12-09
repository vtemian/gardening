import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'names'
export const advice =
  'spell the word (index, error, itemCount); a get* that may return nothing is a find*, or throws; name a type for what it is'
const GOOD = new Set(config.option(name, 'good_names', ['_']))
const SUFFIXES = config.option(name, 'generic_suffixes', [
  'Manager',
  'Service',
  'Helper',
  'Utils',
  'Handler',
  'Processor',
  'Data',
])
const GETTERS = config.option(name, 'getters', ['get', 'fetch'])
const FINDERS = config.option(name, 'finders', ['find'])
const WELDED = [/^[a-z][A-Z]/, /^[a-z0-9]_/, /_[a-z0-9]$/]
const TYPE_LIKE = /^[A-Z]/

function bound(ts, node) {
  const binds =
    ts.isVariableDeclaration(node) || ts.isBindingElement(node) || ts.isParameter(node) || ts.isFunctionDeclaration(node)

  return binds && node.name && ts.isIdentifier(node.name) ? node.name.text : null
}

function spelling(called) {
  if (GOOD.has(called) || TYPE_LIKE.test(called)) {
    return null
  }

  if (called.length === 1) {
    return `${called} is a one-letter name`
  }

  return WELDED.some(form => form.test(called)) ? `${called} welds a letter onto a word` : null
}

function startsWith(called, prefixes) {
  return prefixes.some(prefix => called.startsWith(prefix) && /^[A-Z_]/.test(called.slice(prefix.length)))
}

function mayBeNothing(ts, type) {
  const empty = [ts.SyntaxKind.NullKeyword, ts.SyntaxKind.UndefinedKeyword, ts.SyntaxKind.VoidKeyword]
  let found = false
  const visit = node => {
    found ||= empty.includes(node.kind)
    ts.forEachChild(node, visit)
  }

  visit(type)

  return found
}

function contract(ts, node) {
  const holder = ts.isVariableDeclaration(node) ? node.initializer : node
  const called = node.name && ts.isIdentifier(node.name) ? node.name.text : ''

  if (!holder || !ts.isFunctionLike(holder) || !holder.type) {
    return null
  }

  if (startsWith(called, GETTERS) && mayBeNothing(ts, holder.type)) {
    return `${called} may return nothing; a get* always returns the thing, so call it find* or throw`
  }

  return startsWith(called, FINDERS) && !mayBeNothing(ts, holder.type)
    ? `${called} never returns nothing; a find* may, so call it get*`
    : null
}

function generic(ts, node) {
  const typed = ts.isClassDeclaration(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)
  const called = typed && node.name ? node.name.text : ''
  const suffix = SUFFIXES.find(candidate => called.endsWith(candidate) && called !== candidate)

  return suffix ? `${called} is named for a role (${suffix}), not for what it is` : null
}

function find(file) {
  const ts = typescript()

  return nodes(file).flatMap(node => {
    const called = bound(ts, node)
    const problems = [called ? spelling(called) : null, contract(ts, node), generic(ts, node)].filter(Boolean)

    return problems.map(problem => [startLine(file, node.name ?? node), problem])
  })
}

export const rows = perFile(name, 'all', find)

await standalone(import.meta.url, { name, advice, rows })
