import { shown } from './comments.mjs'
import { perFile, standalone } from './findings.mjs'
import { comments } from './source.mjs'

export const name = 'no_docstrings'
export const advice = 'delete the JSDoc block; the name and the types already say it'

function find(file) {
  return comments(file)
    .filter(comment => comment.text.startsWith('/**') && !comment.text.startsWith('/***'))
    .map(comment => [comment.line, `docstring: ${shown(comment.text.replace(/^\/\*\*\s*/, '/** '))}`])
}

export const rows = perFile(name, 'all', find)

await standalone(import.meta.url, { name, advice, rows })
