import * as scan from './scan.mjs'
import { nodes, parse, typescript } from './source.mjs'

let passed = null

function isReference(ts, node) {
  const above = node.parent

  if (ts.isImportSpecifier(above) || ts.isExportSpecifier(above) || ts.isImportClause(above)) {
    return false
  }

  if ((ts.isPropertyAccessExpression(above) || ts.isQualifiedName(above)) && above.name === node) {
    return false
  }

  return above.name !== node || ts.isShorthandPropertyAssignment(above)
}

export function uses(file, called) {
  const ts = typescript()

  return nodes(file).filter(node => ts.isIdentifier(node) && node.text === called && isReference(ts, node))
}

export function isCallee(ts, node) {
  return ts.isCallExpression(node.parent) && node.parent.expression === node
}

function passedIn(file) {
  const ts = typescript()
  const identifiers = nodes(file).filter(node => ts.isIdentifier(node) && isReference(ts, node))

  return identifiers.filter(node => !isCallee(ts, node) && !ts.isJsxOpeningLikeElement(node.parent)).map(node => node.text)
}

export function passedByName() {
  passed ??= new Set(scan.filesFor('references').flatMap(path => passedIn(parse(path))))

  return passed
}
