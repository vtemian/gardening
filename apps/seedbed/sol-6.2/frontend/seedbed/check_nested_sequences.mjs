import { perFile, standalone } from './findings.mjs'
import { nodes, startLine, text, typescript } from './source.mjs'

export const name = 'nested_sequences'
export const advice = 'give the record a type with named fields and read it by name'
const COLLECTIONS = /^(Array|ReadonlyArray|Map|ReadonlyMap|Set|ReadonlySet|Record)$/

function bare(ts, type) {
  let here = type

  while (ts.isParenthesizedTypeNode(here) || (ts.isTypeOperatorNode(here) && here.operator === ts.SyntaxKind.ReadonlyKeyword)) {
    here = here.type
  }

  return here
}

function isList(ts, type) {
  const inner = bare(ts, type)
  const named = ts.isTypeReferenceNode(inner) && /^(Array|ReadonlyArray)$/.test(inner.typeName.getText())

  return ts.isArrayTypeNode(inner) || named
}

function members(ts, node) {
  if (ts.isArrayTypeNode(node)) {
    return [node.elementType]
  }

  const collects = ts.isTypeReferenceNode(node) && COLLECTIONS.test(node.typeName.getText())

  return collects ? [...(node.typeArguments ?? [])] : []
}

function finding(ts, file, node) {
  const inside = members(ts, node).map(member => bare(ts, member))

  if (inside.some(member => ts.isTupleTypeNode(member))) {
    return `tuple inside a collection type: ${text(file, node)}`
  }

  if (inside.some(member => isList(ts, member)) && isList(ts, node)) {
    return `list of lists: ${text(file, node)}`
  }

  const byPosition =
    ts.isElementAccessExpression(node) &&
    ts.isElementAccessExpression(node.expression) &&
    ts.isNumericLiteral(node.argumentExpression) &&
    ts.isNumericLiteral(node.expression.argumentExpression)

  return byPosition ? `read by position: ${text(file, node)}` : null
}

function find(file) {
  const ts = typescript()

  return nodes(file)
    .map(node => [startLine(file, node), finding(ts, file, node)])
    .filter(([, found]) => found)
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
