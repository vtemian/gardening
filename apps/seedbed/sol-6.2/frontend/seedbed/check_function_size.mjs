import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import { functionName, functions, lineOf, own, startLine, typescript } from './source.mjs'

export const name = 'function_size'
export const advice =
  'find the jobs: each run of statements that produces one of the locals is a function named for that value'
const MAX_LINES = config.option(name, 'max_lines', 60)
const MAX_LOCALS = config.option(name, 'max_locals', 8)

function bodyLines(file, body) {
  const first = lineOf(file, body.getStart(file))
  const last = lineOf(file, body.end)
  const lines = file.text.split('\n').slice(first, last - 1)

  return lines.filter(line => line.trim()).length
}

function locals(ts, body) {
  const declared = own(body).filter(node => ts.isVariableDeclaration(node) || ts.isBindingElement(node))

  return new Set(declared.filter(node => ts.isIdentifier(node.name)).map(node => node.name.text)).size
}

function find(file) {
  const ts = typescript()

  return functions(file)
    .filter(node => ts.isBlock(node.body))
    .flatMap(node => {
      const called = functionName(ts, node)
      const lines = bodyLines(file, node.body)
      const names = locals(ts, node.body)

      return [
        lines > MAX_LINES ? `${called} is ${lines} lines long (at most ${MAX_LINES})` : null,
        names > MAX_LOCALS ? `${called} holds ${names} local names (at most ${MAX_LOCALS})` : null,
      ]
        .filter(Boolean)
        .map(problem => [startLine(file, node), problem])
    })
}

export const rows = perFile(name, 'all', find)

await standalone(import.meta.url, { name, advice, rows })
