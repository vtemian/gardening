import { perFile, standalone } from './findings.mjs'
import { nodes, own, startLine, text, typescript } from './source.mjs'

export const name = 'named_intermediates'
export const advice =
  'name the intermediate on its own line; replace the callback with a function that returns the new value'
const MUTATORS = /^(push|pop|shift|unshift|splice|sort|reverse|fill|set|add|delete|clear)$/

function isFallback(ts, node) {
  const inner = ts.isParenthesizedExpression(node) ? node.expression : null
  const operators = [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken]

  return Boolean(inner) && ts.isBinaryExpression(inner) && operators.includes(inner.operatorToken.kind)
}

function readsThrough(ts, node) {
  const reads = ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)

  return reads && isFallback(ts, node.expression)
}

function rootOf(ts, node) {
  let here = node

  while (ts.isPropertyAccessExpression(here) || ts.isElementAccessExpression(here)) {
    here = here.expression
  }

  return ts.isIdentifier(here) && here !== node ? here.text : null
}

function mutated(ts, node) {
  const assigns =
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
    node.operatorToken.kind <= ts.SyntaxKind.LastAssignment

  if (assigns) {
    return rootOf(ts, node.left)
  }

  if (ts.isDeleteExpression(node)) {
    return rootOf(ts, node.expression)
  }

  const callee = ts.isCallExpression(node) ? node.expression : null

  return callee && ts.isPropertyAccessExpression(callee) && MUTATORS.test(callee.name.text) ? rootOf(ts, callee) : null
}

function mutatingCallback(ts, node) {
  const isCallback = (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) && ts.isCallExpression(node.parent)

  if (!isCallback) {
    return null
  }

  const parameters = node.parameters.filter(parameter => ts.isIdentifier(parameter.name)).map(parameter => parameter.name.text)
  const changed = [node.body, ...own(node.body)].map(inner => mutated(ts, inner))

  return parameters.find(parameter => changed.includes(parameter)) ?? null
}

function find(file) {
  const ts = typescript()

  return nodes(file).flatMap(node => {
    if (readsThrough(ts, node)) {
      return [[startLine(file, node), `reads through a fallback: ${text(file, node)}`]]
    }

    const changed = mutatingCallback(ts, node)

    return changed ? [[startLine(file, node), `callback mutates its argument ${changed}`]] : []
  })
}

export const rows = perFile(name, 'all', find)

await standalone(import.meta.url, { name, advice, rows })
