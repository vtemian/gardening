import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import * as scan from './scan.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'generated_wire_types'
export const advice = 'import the type from the generated module; a wire type written by hand drifts from the server'
const MODULE = config.option(name, 'module', '@/shared/generated')
const CALLERS = new Set(config.option(name, 'callers', []))
const OWNERS = config.option(name, 'owners', [])

function generatedNames(ts, file) {
  const imports = file.statements.filter(
    statement => ts.isImportDeclaration(statement) && statement.moduleSpecifier.text === MODULE,
  )
  const bindings = imports.map(statement => statement.importClause?.namedBindings).filter(Boolean)

  return new Set(bindings.flatMap(named => (ts.isNamedImports(named) ? named.elements.map(element => element.name.text) : [])))
}

function isGenerated(ts, generated, type) {
  const target = ts.isArrayTypeNode(type) ? type.elementType : type

  return ts.isTypeReferenceNode(target) && !target.typeArguments && ts.isIdentifier(target.typeName) && generated.has(target.typeName.text)
}

function problem(ts, generated, node) {
  const types = [...(node.typeArguments ?? [])]

  if (types.length === 0) {
    return `${node.expression.text}<...> does not name its wire type`
  }

  return types.every(type => isGenerated(ts, generated, type))
    ? null
    : `${node.expression.text}<...> uses a wire type that is not imported from ${MODULE}`
}

function find(file, path) {
  const ts = typescript()

  if (CALLERS.size === 0 || scan.matches(scan.relative(path), OWNERS)) {
    return []
  }

  const generated = generatedNames(ts, file)

  return nodes(file)
    .filter(node => ts.isCallExpression(node) && ts.isIdentifier(node.expression) && CALLERS.has(node.expression.text))
    .map(node => [startLine(file, node), problem(ts, generated, node)])
    .filter(([, found]) => found)
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
