import { perFile, standalone } from './findings.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'no_enums'
export const advice =
  'write a union of literals, or an `as const` array or object and derive the type from it: (typeof SIZES)[number]'

function find(file) {
  const ts = typescript()

  return nodes(file)
    .filter(node => ts.isEnumDeclaration(node))
    .map(node => [startLine(file, node), `enum ${node.name.text}`])
}

export const rows = perFile(name, 'all', find)

await standalone(import.meta.url, { name, advice, rows })
