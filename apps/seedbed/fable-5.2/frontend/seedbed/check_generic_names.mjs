import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'generic_names'
export const advice = 'name a type parameter for what it stands for, with a T in front: TItem, TResult, TKey'
const FORM = new RegExp(config.option(name, 'pattern', '^T[A-Z][A-Za-z0-9]*$'))

function find(file) {
  const ts = typescript()

  return nodes(file)
    .filter(node => ts.isTypeParameterDeclaration(node) && !FORM.test(node.name.text))
    .filter(node => !ts.isInferTypeNode(node.parent) && !ts.isMappedTypeNode(node.parent))
    .map(node => [startLine(file, node), `type parameter ${node.name.text} is not named T<Something>`])
}

export const rows = perFile(name, 'all', find)

await standalone(import.meta.url, { name, advice, rows })
