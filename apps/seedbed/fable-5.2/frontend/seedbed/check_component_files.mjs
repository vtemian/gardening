import { basename } from 'node:path'

import { perFile, standalone } from './findings.mjs'
import { startLine, typescript } from './source.mjs'

export const name = 'component_files'
export const advice = 'move each component into its own file and name the file after it'
const COMPONENT = /^[A-Z]/
const CONSTANT = /^[A-Z0-9_]+$/
const WRAPPERS = /^(memo|forwardRef|lazy)$/
const UNNAMED = new Set(['index', 'main'])

function pascal(stem) {
  return stem
    .split(/[-_.]/)
    .filter(Boolean)
    .map(part => part[0].toUpperCase() + part.slice(1))
    .join('')
}

function isWrapped(ts, value) {
  if (!value) {
    return false
  }

  if (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) {
    return true
  }

  const callee = ts.isCallExpression(value) ? value.expression : null
  const called = callee && (ts.isPropertyAccessExpression(callee) ? callee.name.text : callee.getText())

  return Boolean(called) && WRAPPERS.test(called)
}

function components(ts, file) {
  const declared = file.statements.flatMap(statement => {
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      return [statement]
    }

    const list = ts.isVariableStatement(statement) ? [...statement.declarationList.declarations] : []

    return list.filter(declaration => ts.isIdentifier(declaration.name) && isWrapped(ts, declaration.initializer))
  })

  return declared.filter(node => COMPONENT.test(node.name.text) && !CONSTANT.test(node.name.text))
}

function find(file, path) {
  if (!/\.[mc]?tsx$/.test(path)) {
    return []
  }

  const ts = typescript()
  const found = components(ts, file)
  const stem = basename(path).replace(/\.[mc]?tsx$/, '')
  const names = found.map(node => node.name.text)

  if (found.length > 1) {
    return [[startLine(file, found[1]), `${found.length} components in one file: ${names.join(', ')}`]]
  }

  if (found.length === 1 && !UNNAMED.has(stem) && names[0] !== pascal(stem)) {
    return [[startLine(file, found[0]), `component ${names[0]} is not named after its file (${pascal(stem)})`]]
  }

  return []
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
