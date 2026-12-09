import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import * as scan from './scan.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'raw_controls'
export const advice = 'use the component from the UI kit (or an icon from the icon set), not the raw element'
const ELEMENTS = new Set(config.option(name, 'elements', ['input', 'textarea', 'select', 'svg']))
const KIT = config.option(name, 'kit', ['**/ui/**'])

function isFilePicker(ts, node) {
  return node.attributes.properties.some(
    attribute =>
      ts.isJsxAttribute(attribute) &&
      attribute.name.getText() === 'type' &&
      Boolean(attribute.initializer) &&
      ts.isStringLiteral(attribute.initializer) &&
      attribute.initializer.text === 'file',
  )
}

function find(file, path) {
  const ts = typescript()

  if (scan.matches(scan.relative(path), KIT)) {
    return []
  }

  return nodes(file)
    .filter(node => ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))
    .filter(node => ELEMENTS.has(node.tagName.getText(file)) && !isFilePicker(ts, node))
    .map(node => [startLine(file, node), `raw <${node.tagName.getText(file)}> outside the UI kit`])
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
