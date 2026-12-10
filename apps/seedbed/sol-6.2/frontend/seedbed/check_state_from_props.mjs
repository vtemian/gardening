import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import { functionName, nodes, own, startLine, typescript } from './source.mjs'

export const name = 'state_from_props'
export const advice =
  'state copied from a prop goes stale when the prop changes: read the prop directly, or name it initial* to say it is only a starting value'
const STATE = /(^|\.)useState$/
const COMPONENT = /^[A-Z]/
const SEED = new RegExp(`^(${config.option(name, 'prefixes', ['initial', 'default']).join('|')})([A-Z]|$)`)

function isComponent(ts, node) {
  return ts.isFunctionLike(node) && COMPONENT.test(functionName(ts, node))
}

function locals(ts, holder) {
  return own(holder)
    .filter(node => (ts.isVariableDeclaration(node) || ts.isBindingElement(node)) && ts.isIdentifier(node.name))
    .map(node => node.name.text)
}

function bound(ts, call) {
  const whole = new Set()
  const fields = new Map()
  const hidden = new Set()

  for (let here = call.parent; here; here = here.parent) {
    if (!ts.isFunctionLike(here)) {
      continue
    }

    for (const parameter of isComponent(ts, here) ? here.parameters : []) {
      if (ts.isIdentifier(parameter.name) && !hidden.has(parameter.name.text)) {
        whole.add(parameter.name.text)
      }

      for (const element of ts.isObjectBindingPattern(parameter.name) ? parameter.name.elements : []) {
        if (ts.isIdentifier(element.name) && !hidden.has(element.name.text)) {
          fields.set(element.name.text, (element.propertyName ?? element.name).getText())
        }
      }
    }

    for (const parameter of isComponent(ts, here) ? [] : here.parameters) {
      own(parameter).filter(node => ts.isIdentifier(node)).forEach(node => hidden.add(node.text))
    }

    locals(ts, here).forEach(local => hidden.add(local))
  }

  return { whole, fields }
}

function isLabel(ts, node) {
  const above = node.parent
  const member = ts.isPropertyAccessExpression(above) && above.name === node
  const key = ts.isPropertyAssignment(above) && above.name === node

  return member || key
}

function propOf(ts, node, names) {
  if (names.fields.has(node.text)) {
    return names.fields.get(node.text)
  }

  if (!names.whole.has(node.text)) {
    return null
  }

  const above = node.parent
  const reads = ts.isPropertyAccessExpression(above) && above.expression === node

  return reads ? above.name.text : node.text
}

function seeds(ts, call) {
  const names = bound(ts, call)
  const found = []
  const visit = node => {
    if (ts.isIdentifier(node) && !isLabel(ts, node)) {
      found.push(propOf(ts, node, names))
    }

    ts.forEachChild(node, visit)
  }

  visit(call.arguments[0])

  return [...new Set(found.filter(prop => prop && !SEED.test(prop)))]
}

function find(file) {
  const ts = typescript()

  return nodes(file)
    .filter(node => ts.isCallExpression(node) && STATE.test(node.expression.getText(file)) && node.arguments.length > 0)
    .flatMap(call => seeds(ts, call).map(prop => [startLine(file, call), `useState starts from the prop ${prop}`]))
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
