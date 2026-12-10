import { basename } from 'node:path'

import { allowList } from './allow.mjs'
import { standalone } from './findings.mjs'
import * as scan from './scan.mjs'

export const name = 'file_names'
export const advice =
  'rename the file in kebab-case with `git mv`, so a rename that only changes case is recorded, and update its imports'
const ALLOWED = allowList(name)
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function stems(file) {
  return file.split('.').slice(0, -1)
}

function kebab(part) {
  return part
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
}

function renamed(file) {
  const extension = file.split('.').at(-1)

  return [...stems(file).map(kebab).filter(Boolean), extension].join('.')
}

function isNamedWell(file) {
  const parts = stems(file)

  return parts.length > 0 && parts.every(part => KEBAB.test(part))
}

export function rows(files) {
  const chosen = files ?? scan.filesFor(name)
  const found = chosen
    .map(path => [path, basename(path)])
    .filter(([path, file]) => !isNamedWell(file) && !ALLOWED.has(path, file))
    .map(([path, file]) => `${scan.relative(path)}:1: ${file} is not kebab-case; name it ${renamed(file)}`)

  return files ? found : [...found, ...ALLOWED.stale()]
}

await standalone(import.meta.url, { name, advice, rows })
