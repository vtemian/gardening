import { allowList } from './allow.mjs'
import { perFile, standalone } from './findings.mjs'
import { enclosing, nodes, startLine, typescript } from './source.mjs'

export const name = 'no_any'
export const advice = 'name the type; for data that is only passed through, `unknown` is honest and makes the reader parse it'
const ALLOWED = allowList(name)

function find(file, path) {
  const ts = typescript()

  return nodes(file)
    .filter(node => node.kind === ts.SyntaxKind.AnyKeyword)
    .map(node => [node, enclosing(ts, node)])
    .filter(([, holder]) => !ALLOWED.has(path, holder))
    .map(([node, holder]) => [startLine(file, node), `any in ${holder || 'the module'}`])
}

export const rows = perFile(name, 'source', find, ALLOWED.stale)

await standalone(import.meta.url, { name, advice, rows })
