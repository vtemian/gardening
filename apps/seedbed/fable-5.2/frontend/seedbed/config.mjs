import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'

const KEY = 'seedbed'
const BASELINE = 'seedbed/baseline.ts.json'
const TESTS = ['**/*.test.*', '**/*.spec.*', '**/__tests__/**', '**/tests/**', '**/test/**', '**/e2e/**']
const EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts']

function findRoot() {
  if (process.env.SEEDBED_ROOT) {
    return resolve(process.env.SEEDBED_ROOT)
  }

  let here = process.cwd()

  while (!existsSync(join(here, 'package.json')) && dirname(here) !== here) {
    here = dirname(here)
  }

  return existsSync(join(here, 'package.json')) ? here : process.cwd()
}

function load(root) {
  const manifest = join(root, 'package.json')

  if (!existsSync(manifest)) {
    return {}
  }

  const found = JSON.parse(readFileSync(manifest, 'utf8'))[KEY]

  return found && typeof found === 'object' ? found : {}
}

export const ROOT = findRoot()
export const SETTINGS = load(ROOT)

export function table(check) {
  const found = SETTINGS[check]

  return found && typeof found === 'object' && !Array.isArray(found) ? found : {}
}

export function option(check, name, fallback) {
  const found = table(check)[name]

  return typeof found === typeof fallback && Array.isArray(found) === Array.isArray(fallback) ? found : fallback
}

export function reasons(check, name) {
  const found = table(check)[name]

  return found && typeof found === 'object' && !Array.isArray(found) ? found : {}
}

function listed(name) {
  const named = process.env[`SEEDBED_${name.toUpperCase()}`]

  if (named !== undefined) {
    return named.split(',').filter(Boolean)
  }

  return Array.isArray(SETTINGS[name]) ? SETTINGS[name].map(String) : null
}

export function roots() {
  return listed('roots') ?? (existsSync(join(ROOT, 'src')) ? ['src'] : ['.'])
}

export function enabled() {
  return listed('checks') ?? []
}

export function excluded() {
  return listed('exclude') ?? []
}

export function testPatterns() {
  return listed('tests') ?? TESTS
}

export function extensions() {
  return listed('extensions') ?? EXTENSIONS
}

export function baselinePath() {
  const named = typeof SETTINGS.baseline === 'string' ? SETTINGS.baseline : BASELINE
  const path = resolve(ROOT, named)

  if (!path.startsWith(ROOT + sep)) {
    throw new Error(`the baseline must be a file inside the project, not ${named}`)
  }

  return path
}
