import { basename } from 'node:path'

import { components } from './components.mjs'
import { perFile, standalone } from './findings.mjs'
import { startLine, typescript } from './source.mjs'

export const name = 'component_files'
export const advice = 'move each component into its own file and name the file after it'
const UNNAMED = new Set(['index', 'main'])

function pascal(stem) {
  return stem
    .split(/[-_.]/)
    .filter(Boolean)
    .map(part => part[0].toUpperCase() + part.slice(1))
    .join('')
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
