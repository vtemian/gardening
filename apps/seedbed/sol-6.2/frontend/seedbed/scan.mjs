import { existsSync, readdirSync, statSync } from 'node:fs'
import { join, relative as relativeTo, resolve, sep } from 'node:path'

import * as config from './config.mjs'
import { ROOT } from './config.mjs'

const SKIPPED = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.next', '.turbo', 'out', 'seedbed'])
const DECLARATION = /\.d\.[mc]?ts$/
export const ALL = 'all'
export const SOURCE = 'source'

export function relative(path) {
  const full = resolve(ROOT, path)

  return full.startsWith(ROOT + sep) ? relativeTo(ROOT, full).split(sep).join('/') : path
}

function pattern(glob) {
  const escaped = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  const body = escaped
    .replace(/\*\*\//g, '\u0000')
    .replace(/\*\*/g, '\u0001')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]')
    .replace(/\u0000/g, '(?:.*/)?')
    .replace(/\u0001/g, '.*')

  return new RegExp(`^${body}$`)
}

export function matches(shown, globs) {
  return globs.some(glob => pattern(glob).test(shown))
}

export function isTest(path) {
  return matches(relative(path), config.testPatterns())
}

function under(folder, suffixes, found) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name)

    if (entry.isDirectory() && !SKIPPED.has(entry.name)) {
      under(path, suffixes, found)
    }

    if (entry.isFile() && suffixes.some(suffix => entry.name.endsWith(suffix)) && !DECLARATION.test(entry.name)) {
      found.push(path)
    }
  }

  return found
}

function filesUnder(name) {
  const path = resolve(ROOT, name)

  if (!existsSync(path)) {
    throw new Error(`${name} is in a scan list and is not there`)
  }

  return statSync(path).isFile() ? [path] : under(path, config.extensions(), [])
}

export function dirsFor(check) {
  const named = config.table(check).roots

  return Array.isArray(named) ? named.map(String) : config.roots()
}

export function filesFor(check, scope = ALL) {
  const globs = config.excluded()
  const found = [...new Set(dirsFor(check).flatMap(filesUnder))].sort()
  const kept = found.filter(path => !matches(relative(path), globs))

  return scope === SOURCE ? kept.filter(path => !isTest(path)) : kept
}
