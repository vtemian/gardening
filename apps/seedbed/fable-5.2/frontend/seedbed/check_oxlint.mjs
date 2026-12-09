import { standalone } from './findings.mjs'
import * as scan from './scan.mjs'
import { Unavailable, lastLine, needed, outputOf } from './tools.mjs'

export const name = 'oxlint'
export const advice = 'fix it; `oxlint --fix` repairs the mechanical ones, and each rule is explained at oxc.rs'

function rowOf(found) {
  const line = found.labels?.[0]?.span?.line ?? 0

  return `${scan.relative(found.filename)}:${line}: ${found.code ?? 'syntax'} ${found.message}`
}

export async function rows(files) {
  const targets = files ?? scan.dirsFor(name)
  const done = await outputOf(needed('oxlint'), ['--format', 'json', ...targets])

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
