import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import { standalone } from './findings.mjs'
import * as scan from './scan.mjs'
import { Unavailable, lastLine, needed, outputOf } from './tools.mjs'

export const name = 'unused'
export const advice = 'delete it, or teach knip what reads it in knip.json (an entry file, an ignored dependency)'
const OWN = scan.relative(dirname(fileURLToPath(import.meta.url)))
const RUN_HERE = new Set(['oxlint', 'oxfmt', 'prettier', 'knip', 'dependency-cruiser', 'typescript', 'typescript-api'])
const LABELS = {
  files: 'unused file',
  dependencies: 'unused dependency',
  devDependencies: 'unused devDependency',
  optionalPeerDependencies: 'unused optional peer dependency',
  unlisted: 'dependency not listed in package.json:',
  binaries: 'binary not listed in package.json:',
  unresolved: 'unresolved import',
  exports: 'unused export',
  types: 'unused exported type',
  enumMembers: 'unused enum member',
  namespaceMembers: 'unused namespace member',
  duplicates: 'duplicate export',
  catalog: 'unused catalog entry',
}

function named(item) {
  return Array.isArray(item) ? item.map(part => part.name).join(', ') : item.name
}

function isOurs(group, item) {
  return group === 'devDependencies' && RUN_HERE.has(item.name)
}

function rowsOf(issue) {
  const path = scan.relative(issue.file)
  const groups = Object.entries(LABELS).filter(([group]) => Array.isArray(issue[group]))

  if (path === OWN || path.startsWith(`${OWN}/`) || path.startsWith('seedbed/')) {
    return []
  }

  return groups.flatMap(([group, label]) =>
    issue[group].filter(item => !isOurs(group, item)).map(item => {
      const first = Array.isArray(item) ? item[0] : item

      return `${path}:${first.line ?? 0}: ${group === 'files' ? label : `${label} ${named(item)}`}`
    }),
  )
}

export async function rows() {
  const done = await outputOf(needed('knip'), ['--reporter', 'json', '--no-progress'])

  try {
    return JSON.parse(done.stdout).issues.flatMap(rowsOf).sort()
  } catch {
    throw new Unavailable(`knip failed: ${lastLine(done)}`)
  }
}

await standalone(import.meta.url, { name, advice, rows })
