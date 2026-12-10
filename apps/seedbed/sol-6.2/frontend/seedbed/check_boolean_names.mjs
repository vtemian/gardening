import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'boolean_names'
export const advice = 'start the name of a boolean with is, has, should, can, did, will or are: isSaving, hasError'
const PREFIXES = config.option(name, 'prefixes', ['is', 'are', 'should', 'has', 'can', 'did', 'will'])
const CONSTANT = /^[A-Z0-9_]+$/
const STATE = /(^|\.)useState$/

function comparisons(ts) {
  const kinds = ts.SyntaxKind

  return [
    kinds.EqualsEqualsEqualsToken,
    kinds.ExclamationEqualsEqualsToken,
    kinds.EqualsEqualsToken,
    kinds.ExclamationEqualsToken,
    kinds.LessThanToken,
    kinds.LessThanEqualsToken,
    kinds.GreaterThanToken,
    kinds.GreaterThanEqualsToken,
    kinds.InstanceOfKeyword,
    kinds.InKeyword,
  ]
}

function looksBoolean(ts, given) {
  let value = given

  while (value && ts.isParenthesizedExpression(value)) {
    value = value.expression
  }

  if (!value) {
    return false
  }

  if (value.kind === ts.SyntaxKind.TrueKeyword || value.kind === ts.SyntaxKind.FalseKeyword) {
    return true
  }

  if (ts.isPrefixUnaryExpression(value)) {
    return value.operator === ts.SyntaxKind.ExclamationToken
  }

  if (ts.isCallExpression(value)) {
    return value.expression.getText() === 'Boolean'
  }

  return ts.isBinaryExpression(value) && comparisons(ts).includes(value.operatorToken.kind)
}

function isBooleanType(ts, type) {
  return Boolean(type) && type.kind === ts.SyntaxKind.BooleanKeyword
}

function held(ts, node) {
  if (!ts.isVariableDeclaration(node)) {
    return null
  }

  if (ts.isIdentifier(node.name)) {
    return isBooleanType(ts, node.type) || looksBoolean(ts, node.initializer) ? node.name : null
  }

  const call = node.initializer && ts.isCallExpression(node.initializer) ? node.initializer : null
  const first = ts.isArrayBindingPattern(node.name) ? node.name.elements[0] : null

  if (!call || !STATE.test(call.expression.getText()) || !first || !ts.isBindingElement(first)) {
    return null
  }

  const boolean = isBooleanType(ts, call.typeArguments?.[0]) || looksBoolean(ts, call.arguments[0])

  return boolean && ts.isIdentifier(first.name) ? first.name : null
}

function isNamed(called) {
  return PREFIXES.some(prefix => called.startsWith(prefix) && /^[A-Z]/.test(called.slice(prefix.length)))
}

function find(file) {
  const ts = typescript()

  return nodes(file)
    .map(node => held(ts, node))
    .filter(found => found && !CONSTANT.test(found.text) && !isNamed(found.text))
    .map(found => [startLine(file, found), `${found.text} holds a boolean and does not say so`])
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
