import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'no_deps_bags'
export const advice = 'pass the one collaborator the function needs, or import the module'
const PARAMETERS = config.option(name, 'parameter_suffixes', ['Deps', 'Dependencies', 'Runtime'])
const TYPES = config.option(name, 'class_suffixes', ['Deps', 'Dependencies', 'Runtime', 'Controls'])

function typeNames(ts, type) {
  const found = []
  const visit = node => {
    if (ts.isTypeReferenceNode(node)) {
      found.push(node.typeName.getText().split('.').pop())
    }

    ts.forEachChild(node, visit)
  }

  visit(type)

  return found
}

function finding(ts, node) {
  const typed = ts.isClassDeclaration(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)

  if (typed && node.name && TYPES.some(suffix => node.name.text.endsWith(suffix))) {
    return `type ${node.name.text} is a deps bag`
  }

  const bag = ts.isParameter(node) && node.type
    ? typeNames(ts, node.type).find(called => PARAMETERS.some(suffix => called.endsWith(suffix)))
    : null

  return bag ? `parameter ${node.name.getText()}: ${bag} is a deps bag` : null
}

function find(file) {
  const ts = typescript()

  return nodes(file)
    .map(node => [startLine(file, node), finding(ts, node)])
    .filter(([, found]) => found)
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
