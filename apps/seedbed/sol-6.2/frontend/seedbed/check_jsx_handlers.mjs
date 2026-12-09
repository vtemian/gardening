import { perFile, standalone } from './findings.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'jsx_handlers'
export const advice = 'give the handler a name above the return and pass the name; a one-expression arrow may stay'

function isBlockHandler(ts, node) {
  const value = ts.isJsxAttribute(node) && node.initializer && ts.isJsxExpression(node.initializer)
    ? node.initializer.expression
    : null

  return Boolean(value) && (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) && ts.isBlock(value.body)
}

function find(file) {
  const ts = typescript()

  return nodes(file)
    .filter(node => isBlockHandler(ts, node))
    .map(node => [startLine(file, node), `${node.name.getText(file)} is an inline function with a body`])
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
