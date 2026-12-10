import { components, rendering } from './components.mjs'
import { perFile, standalone } from './findings.mjs'
import { startLine, text, typescript } from './source.mjs'

export const name = 'props_names'
export const advice = 'declare `type <Component>Props = { ... }` beside the component and annotate its parameter with it'

function finding(ts, file, component) {
  const drawn = rendering(ts, component)
  const type = drawn?.parameters[0]?.type
  const expected = `${component.name.text}Props`

  if (!type || (ts.isTypeReferenceNode(type) && type.typeName.getText(file) === expected)) {
    return []
  }

  const shown = ts.isTypeLiteralNode(type) ? 'an unnamed type' : text(file, type, 40)

  return [[startLine(file, type), `${component.name.text} takes ${shown}; its props type is ${expected}`]]
}

function find(file, path) {
  if (!/\.[mc]?tsx$/.test(path)) {
    return []
  }

  const ts = typescript()

  return components(ts, file).flatMap(component => finding(ts, file, component))
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
