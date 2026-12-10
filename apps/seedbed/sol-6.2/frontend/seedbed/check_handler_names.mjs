import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import { namedFunctions, nodes, startLine, typescript } from './source.mjs'

export const name = 'handler_names'
export const advice = 'a callback prop is named on* (onSave), and the function that handles it handle* (handleSave)'
const EVENT = /^on[A-Z]/
const HANDLER = /^handle[A-Z]/
const EITHER = /^(on|handle|set)[A-Z]/
const OTHER = new Set(config.option(name, 'other_props', ['action', 'formAction', 'ref']))

function passed(ts, attribute) {
  const value = attribute.initializer && ts.isJsxExpression(attribute.initializer) ? attribute.initializer.expression : null

  if (!value || !ts.isIdentifier(attribute.name)) {
    return null
  }

  if (ts.isIdentifier(value)) {
    return { prop: attribute.name.text, called: value.text, local: true }
  }

  return ts.isPropertyAccessExpression(value) ? { prop: attribute.name.text, called: value.name.text, local: false } : null
}

function complaint(found, declared) {
  if (!EVENT.test(found.prop)) {
    const misplaced = HANDLER.test(found.called) && !OTHER.has(found.prop)

    return misplaced ? `the handler ${found.called} is passed to ${found.prop}, which is not named on*` : null
  }

  if (found.local && declared.has(found.called)) {
    return HANDLER.test(found.called) ? null : `${found.called} handles ${found.prop} and is not named handle*`
  }

  return EITHER.test(found.called) ? null : `${found.called} is passed to ${found.prop} and is named neither on* nor handle* (a state setter, set*, may pass)`
}

function find(file, path) {
  if (!/\.[mc]?tsx$/.test(path)) {
    return []
  }

  const ts = typescript()
  const declared = new Set(namedFunctions(file).map(found => found.name))

  return nodes(file)
    .filter(node => ts.isJsxAttribute(node))
    .map(node => [node, passed(ts, node)])
    .filter(([, found]) => found)
    .map(([node, found]) => [startLine(file, node), complaint(found, declared)])
    .filter(([, message]) => message)
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
