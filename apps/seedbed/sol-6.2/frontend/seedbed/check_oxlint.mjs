import * as config from './config.mjs'
import { standalone } from './findings.mjs'
import * as scan from './scan.mjs'
import { Unavailable, binary, lastLine, needed, outputOf } from './tools.mjs'

export const name = 'oxlint'
export const advice = 'fix it; `oxlint --fix` repairs the mechanical ones, and each rule is explained at oxc.rs'

function rowOf(found) {
  const line = found.labels?.[0]?.span?.line ?? 0

  return `${scan.relative(found.filename)}:${line}: ${found.code ?? 'syntax'} ${found.message}`
}

function typeAware() {
  const wanted = config.table(name).type_aware ?? 'auto'

  if (wanted === false || (wanted === 'auto' && !binary('tsgolint'))) {
    return []
  }

  if (!binary('tsgolint')) {
    throw new Unavailable('"type_aware" is on and oxlint-tsgolint is not installed in the project; add it to devDependencies')
  }

  return ['--type-aware']
}

export async function rows(files) {
  const targets = files ?? scan.dirsFor(name)
  const done = await outputOf(needed('oxlint'), ['--format', 'json', ...typeAware(), ...targets])

  if (done.code !== 0 && done.code !== 1) {
    throw new Unavailable(`oxlint failed: ${lastLine(done)}`)
  }

  try {
    return JSON.parse(done.stdout).diagnostics.map(rowOf).sort()
  } catch {
    throw new Unavailable(`oxlint failed: ${lastLine(done)}`)
  }
}

await standalone(import.meta.url, { name, advice, rows })
