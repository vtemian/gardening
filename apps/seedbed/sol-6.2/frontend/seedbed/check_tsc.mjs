import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import * as config from './config.mjs'
import { ROOT } from './config.mjs'
import { standalone } from './findings.mjs'
import * as scan from './scan.mjs'
import { Unavailable, lastLine, needed, outputOf } from './tools.mjs'

export const name = 'tsc'
export const advice =
  'fix the type error; `// @ts-expect-error reason` is for a library\'s fault, and `as` is not a fix'
const REFERENCES = /"references"\s*:\s*\[\s*\{/
const ERROR = /^(.+?)\((\d+),\d+\): error (TS\d+: .*)$/

function hasReferences(project) {
  const path = join(ROOT, project)

  if (!existsSync(path)) {
    throw new Unavailable(`${project} is not there; name the project file in "seedbed": { "tsc": { "project": ... } }`)
  }

  return REFERENCES.test(readFileSync(path, 'utf8'))
}

export async function rows() {
  const project = config.option(name, 'project', 'tsconfig.json')
  const mode = hasReferences(project) ? ['--build', project] : ['--noEmit', '--project', project]
  const done = await outputOf(needed('tsc'), [...mode, '--pretty', 'false'])
  const matches = done.stdout.split('\n').map(line => ERROR.exec(line)).filter(Boolean)

  if (done.code !== 0 && matches.length === 0) {
    throw new Unavailable(`tsc failed: ${lastLine(done)}`)
  }

  return matches.map(match => `${scan.relative(match[1])}:${match[2]}: ${match[3]}`).sort()
}

await standalone(import.meta.url, { name, advice, rows })
