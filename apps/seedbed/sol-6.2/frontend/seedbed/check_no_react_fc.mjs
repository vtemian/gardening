import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'no_react_fc'
export const advice = 'type the props parameter instead: function Name({ label }: NameProps)'
const WRAPPERS = new Set(config.option(name, 'types', ['FC', 'FunctionComponent', 'VFC', 'VoidFunctionComponent']))

function find(file) {
  const ts = typescript()

  return nodes(file)
    .filter(node => ts.isTypeReferenceNode(node))
    .map(node => [node, node.typeName.getText(file)])
    .filter(([, called]) => WRAPPERS.has(called.replace(/^React\./, '')))
    .map(([node, called]) => [startLine(file, node), `${called} types a component`])
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
