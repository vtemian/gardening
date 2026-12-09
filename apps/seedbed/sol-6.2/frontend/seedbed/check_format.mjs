import * as config from './config.mjs'
import { standalone } from './findings.mjs'
import * as scan from './scan.mjs'
import { Unavailable, binary, lastLine, outputOf } from './tools.mjs'

export const name = 'format'
export const advice = 'run the formatter on the file (`oxfmt`, or `prettier --write`)'
const TOOLS = ['oxfmt', 'prettier']

function formatter() {
  const named = config.option(name, 'tool', '')
  const found = (named ? [named] : TOOLS).find(tool => binary(tool))

  if (!found) {
    throw new Unavailable(`${named || 'oxfmt'} is not installed in the project; add it to devDependencies`)
  }

  return binary(found)
}

export async function rows(files) {
  const targets = files ?? scan.dirsFor(name)
  const done = await outputOf(formatter(), ['--list-different', ...targets])

  if (done.code !== 0 && done.code !== 1) {
    throw new Unavailable(`the formatter failed: ${lastLine(done)}`)
  }

  const listed = done.stdout.split('\n').filter(line => line.trim() && !line.startsWith('['))

  return [...new Set(listed.map(line => scan.relative(line.trim())))].sort().map(path => `${path}:0: the file is not formatted`)
}

await standalone(import.meta.url, { name, advice, rows })
