import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'private_names'
export const advice =
  'drop the underscore; what is private is what the module does not export (an unused parameter may keep it)'
const ALLOWED = new Set(config.option(name, 'allowed', []))
const PRIVATE = /^_[^_]/

function declared(ts, node) {
  const kinds = [
    ts.SyntaxKind.VariableDeclaration,
    ts.SyntaxKind.BindingElement,
    ts.SyntaxKind.FunctionDeclaration,
    ts.SyntaxKind.ClassDeclaration,
    ts.SyntaxKind.MethodDeclaration,
    ts.SyntaxKind.PropertyDeclaration,
    ts.SyntaxKind.GetAccessor,
    ts.SyntaxKind.SetAccessor,
    ts.SyntaxKind.TypeAliasDeclaration,
    ts.SyntaxKind.InterfaceDeclaration,
    ts.SyntaxKind.EnumDeclaration,
  ]

  return kinds.includes(node.kind) && node.name && ts.isIdentifier(node.name) ? node.name.text : null
}

function isParameterPart(ts, node) {
  let here = node

  while (here.parent && (ts.isBindingElement(here) || ts.isObjectBindingPattern(here) || ts.isArrayBindingPattern(here))) {
    here = here.parent
  }

  return ts.isParameter(here)
}

function find(file) {
  const ts = typescript()

  return nodes(file)
    .map(node => ({ node, found: declared(ts, node) }))
    .filter(({ node, found }) => found && PRIVATE.test(found) && !ALLOWED.has(found) && !isParameterPart(ts, node))
    .map(({ node, found }) => [startLine(file, node.name), `${found} starts with an underscore`])
}

export const rows = perFile(name, 'all', find)

await standalone(import.meta.url, { name, advice, rows })
