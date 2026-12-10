import { perFile, standalone } from './findings.mjs'
import { namedFunctions, own, startLine, typescript } from './source.mjs'

export const name = 'hook_returns'
export const advice = 'return an object, so the caller reads each value by name: return { value, setValue }'
const HOOK = /^use[A-Z]/

function isTupleType(ts, given) {
  const type = given && ts.isTypeOperatorNode(given) ? given.type : given

  return Boolean(type) && ts.isTupleTypeNode(type)
}

function isTuple(ts, given) {
  let value = given

  while (value && (ts.isParenthesizedExpression(value) || ts.isAsExpression(value) || ts.isSatisfiesExpression(value))) {
    value = value.expression
  }

  const literal = value && ts.isArrayLiteralExpression(value) ? value : null

  return Boolean(literal) && literal.elements.length > 1 && !literal.elements.some(element => ts.isSpreadElement(element))
}

function returned(ts, body) {
  if (!ts.isBlock(body)) {
    return [body]
  }

  return own(body)
    .filter(node => ts.isReturnStatement(node) && node.expression)
    .map(node => node.expression)
}

function find(file) {
  const ts = typescript()

  return namedFunctions(file)
    .filter(found => HOOK.test(found.name))
    .flatMap(found => {
      const lists = returned(ts, found.body).filter(value => isTuple(ts, value))
      const typed = isTupleType(ts, (found.value ?? found.declaration).type) ? [found.identifier] : []

      return [...new Set([...lists, ...(lists.length > 0 ? [] : typed)])].map(node => [
        startLine(file, node),
        `${found.name} returns a tuple`,
      ])
    })
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
