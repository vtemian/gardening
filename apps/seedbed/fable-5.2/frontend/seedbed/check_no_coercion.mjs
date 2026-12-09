import { allowList } from './allow.mjs'
import { perFile, standalone } from './findings.mjs'
import { enclosing, functionName, nodes, startLine, text, typescript } from './source.mjs'

export const name = 'no_coercion'
export const advice =
  'parse the unknown data once, where it enters, into a type (a schema, or one function that throws); then pass the typed value'
const ALLOWED = allowList(name)
const CONVERTERS = /^(Number|String|Boolean|parseInt|parseFloat)$/
const NUMERIC = /^(Number|parseInt|parseFloat)$/
const ENVIRONMENT = /^(process\.env|import\.meta\.env)\b/

function isFallbackOperator(ts, node) {
  const operators = [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken]

  return ts.isBinaryExpression(node) && operators.includes(node.operatorToken.kind)
}

function isEmpty(ts, node) {
  const empties = [ts.SyntaxKind.NullKeyword, ts.SyntaxKind.FalseKeyword]
  const literal = ts.isStringLiteralLike(node) ? node.text === '' : ts.isNumericLiteral(node) && node.text === '0'
  const container =
    (ts.isArrayLiteralExpression(node) && node.elements.length === 0) ||
    (ts.isObjectLiteralExpression(node) && node.properties.length === 0)

  return literal || container || empties.includes(node.kind) || (ts.isIdentifier(node) && node.text === 'undefined')
}

function converter(ts, node) {
  const called = ts.isCallExpression(node) && ts.isIdentifier(node.expression) ? node.expression.text : ''

  return CONVERTERS.test(called) && node.arguments.length > 0 ? called : null
}

function isTypeTest(ts, file, test, value) {
  const subject = value.getText(file)

  if (ts.isBinaryExpression(test) && ts.isTypeOfExpression(test.left)) {
    return test.left.expression.getText(file) === subject
  }

  if (ts.isBinaryExpression(test) && test.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword) {
    return test.left.getText(file) === subject
  }

  return ts.isCallExpression(test) && test.expression.getText(file) === 'Array.isArray' && test.arguments[0]?.getText(file) === subject
}

function isKeyedRead(ts, file, node) {
  if (ENVIRONMENT.test(node.getText(file))) {
    return false
  }

  const byKey = ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression)
  const callee = ts.isCallExpression(node) ? node.expression : null

  return byKey || Boolean(callee && ts.isPropertyAccessExpression(callee) && callee.name.text === 'get')
}

function parameterProblem(ts, node) {
  const loose = [ts.SyntaxKind.UnknownKeyword, ts.SyntaxKind.AnyKeyword, ts.SyntaxKind.ObjectKeyword]

  if (!ts.isParameter(node) || !node.type || !loose.includes(node.type.kind) || !ts.isIdentifier(node.name)) {
    return null
  }

  const returned = node.parent.type

  return returned && ts.isTypePredicateNode(returned)
    ? null
    : `parameter ${node.name.text} of ${functionName(ts, node.parent)} is ${node.type.getText()}`
}

function conversionProblem(ts, file, node) {
  const called = converter(ts, node)
  const first = called ? node.arguments[0] : null

  if (first && isFallbackOperator(ts, first) && isEmpty(ts, first.right)) {
    return `converts with a fallback inside: ${text(file, node)}`
  }

  if (first && called !== 'Boolean' && isKeyedRead(ts, file, first)) {
    return `converts a keyed read: ${text(file, node)}`
  }

  const left = isFallbackOperator(ts, node) ? converter(ts, node.left) : null

  if (left && NUMERIC.test(left) && isEmpty(ts, node.right)) {
    return `converts with a fallback: ${text(file, node)}`
  }

  const defaults =
    ts.isConditionalExpression(node) &&
    isTypeTest(ts, file, node.condition, node.whenTrue) &&
    isEmpty(ts, node.whenFalse)

  return defaults ? `keeps the value if it has the type, else an empty one: ${text(file, node)}` : null
}

function find(file, path) {
  const ts = typescript()

  return nodes(file)
    .map(node => [node, parameterProblem(ts, node) ?? conversionProblem(ts, file, node)])
    .filter(([node, problem]) => problem && !ALLOWED.has(path, ts.isParameter(node) ? functionName(ts, node.parent) : enclosing(ts, node)))
    .map(([node, problem]) => [startLine(file, node), problem])
}

export const rows = perFile(name, 'source', find, ALLOWED.stale)

await standalone(import.meta.url, { name, advice, rows })
