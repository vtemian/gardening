import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import * as config from './config.mjs'
import { ROOT } from './config.mjs'
import { standalone } from './findings.mjs'
import * as scan from './scan.mjs'
import { Unavailable, lastLine, needed, outputOf } from './tools.mjs'

export const name = 'imports'
export const advice =
  'break the cycle or move the import to the side that may have it; the rules are in .dependency-cruiser.cjs'
const OWN = ['.dependency-cruiser.cjs', '.dependency-cruiser.js', '.dependency-cruiser.mjs', '.dependency-cruiser.json']
const BUNDLED = join(dirname(fileURLToPath(import.meta.url)), 'dependency-cruiser.cjs')

function rules() {
  const named = config.option(name, 'config', '')
  const found = named || OWN.find(file => existsSync(join(ROOT, file)))

  return found ? join(ROOT, found) : BUNDLED
}

function rowOf(violation) {
  const via = violation.cycle ? violation.cycle.map(step => step.name ?? step).join(' -> ') : violation.to
  const target = violation.from === via ? '' : ` -> ${via}`

  return `${scan.relative(violation.from)}:0: ${violation.rule.name}${target}`
}

export async function rows() {
  const project = config.option('tsc', 'project', 'tsconfig.json')

  if (existsSync(join(ROOT, project))) {
    process.env.SEEDBED_TSCONFIG = project
  }

  const done = await outputOf(needed('depcruise'), ['--config', rules(), '--output-type', 'json', ...scan.dirsFor(name)])
  let summary = null

  try {
    summary = JSON.parse(done.stdout).summary
  } catch {
    throw new Unavailable(`depcruise failed: ${lastLine(done)}`)
  }

  if (summary.totalCruised === 0) {
    throw new Unavailable('depcruise read no modules, so it would pass anything; check "roots"')
  }

  return summary.violations.map(rowOf).sort()
}

await standalone(import.meta.url, { name, advice, rows })
