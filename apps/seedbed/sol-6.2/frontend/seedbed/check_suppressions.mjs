import { REASONED, SUPPRESSION, shown } from './comments.mjs'
import { perFile, standalone } from './findings.mjs'
import { comments } from './source.mjs'

export const name = 'suppressions'
export const advice =
  'name the rule and say why: `// oxlint-disable-next-line rule -- reason`, `// @ts-expect-error reason`; never @ts-ignore'
const BLANKET = /@ts-(?:ignore|nocheck)\b/

function problem(text) {
  if (BLANKET.test(text)) {
    return 'hides every error on its target; use @ts-expect-error with a reason'
  }

  return REASONED.some(form => form.test(text)) ? null : 'names no rule or gives no reason'
}

function find(file) {
  return comments(file)
    .map(comment => ({ ...comment, text: comment.text.trim() }))
    .filter(comment => SUPPRESSION.test(comment.text) && problem(comment.text))
    .map(comment => [comment.line, `suppression ${problem(comment.text)}: ${shown(comment.text)}`])
}

export const rows = perFile(name, 'all', find)

await standalone(import.meta.url, { name, advice, rows })
