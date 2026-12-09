import { perFile, standalone } from './findings.mjs'
import { functionName, functions, lineOf, typescript } from './source.mjs'

export const name = 'blank_after_def'
export const advice = 'start the body on the line after the signature'

function gap(ts, file, body) {
  const first = body.statements[0]
  const leading = ts.getLeadingCommentRanges(file.text, first.pos) ?? []
  const start = leading.length > 0 ? leading[0].pos : first.getStart(file)

  return lineOf(file, start) - lineOf(file, body.getStart(file))
}

function find(file) {
  const ts = typescript()

  return functions(file)
    .filter(node => ts.isBlock(node.body) && node.body.statements.length > 0 && gap(ts, file, node.body) > 1)
    .map(node => [lineOf(file, node.body.getStart(file)) + 1, `${functionName(ts, node)} starts with a blank line`])
}

export const rows = perFile(name, 'all', find)

await standalone(import.meta.url, { name, advice, rows })
