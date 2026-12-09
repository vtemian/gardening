import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import * as config from './config.mjs'
import { ROOT } from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'inline_styles'
export const advice =
  'style with a class; an inline style may only set --custom-properties, from an object written in place'
const PAGE = config.option(name, 'page', 'index.html')
const SCRIPT = /<script\b([^>]*)>([^]*?)<\/script>/gi
const NOT_CUSTOM = 'inline style sets a property that is not a --custom-property'
const NOT_LITERAL = 'inline style is not an object written in place'

function styleValue(ts, node) {
  if (ts.isJsxAttribute(node) && node.name.getText() === 'style') {
    return node.initializer && ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer
  }

  const spread = ts.isJsxSpreadAttribute(node) && ts.isObjectLiteralExpression(node.expression) ? node.expression : null
  const styled = spread?.properties.find(property => ts.isPropertyAssignment(property) && property.name.getText() === 'style')

  return styled ? styled.initializer : undefined
}

function problem(ts, value) {
  if (!value || !ts.isObjectLiteralExpression(value)) {
    return NOT_LITERAL
  }

  const custom = value.properties.every(
    property => ts.isPropertyAssignment(property) && ts.isStringLiteralLike(property.name) && property.name.text.startsWith('--'),
  )

  return custom ? null : NOT_CUSTOM
}

function find(file) {
  const ts = typescript()

  return nodes(file)
    .map(node => [node, styleValue(ts, node)])
    .filter(([, value]) => value !== undefined)
    .map(([node, value]) => [startLine(file, node), problem(ts, value)])
    .filter(([, found]) => found)
}

function lineAt(source, offset) {
  return source.slice(0, offset).split('\n').length
}

function page() {
  const path = join(ROOT, PAGE)

  if (!existsSync(path)) {
    return []
  }

  const source = readFileSync(path, 'utf8')
  const markup = source.replace(SCRIPT, script => script.replace(/[^\n]/g, ' '))
  const stray = [...source.matchAll(SCRIPT)].filter(
    script => script[2].trim() || !/type="module"/.test(script[1]) || !/\ssrc="/.test(script[1]),
  )

  return [
    ...stray.map(script => `${PAGE}:${lineAt(source, script.index)}: script is not the module entry`),
    ...[...markup.matchAll(/\sstyle\s*=/gi)].map(found => `${PAGE}:${lineAt(markup, found.index)}: inline style attribute; use a class`),
    ...[...markup.matchAll(/\son[a-z]+\s*=/gi)].map(
      found => `${PAGE}:${lineAt(markup, found.index)}: inline event handler; attach it from the bundle`,
    ),
  ]
}

export const rows = perFile(name, 'source', find, page)

await standalone(import.meta.url, { name, advice, rows })
