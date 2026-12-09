import { DIRECTIVES, REASONED, shown } from './comments.mjs'
import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import { comments } from './source.mjs'

export const name = 'no_comments'
export const advice = 'delete the comment, or say it in a name, a type, a test or a lint rule'
const LEAVES_DOCSTRINGS = config.enabled().includes('no_docstrings')
const EXTRA = config.option(name, 'allowed', []).map(pattern => new RegExp(pattern))

function isAllowed(text) {
  return [...DIRECTIVES, ...REASONED, ...EXTRA].some(directive => directive.test(text))
}

function find(file) {
  return comments(file)
    .filter(comment => !isAllowed(comment.text.trim()) && !(LEAVES_DOCSTRINGS && comment.text.startsWith('/**')))
    .map(comment => [comment.line, `comment: ${shown(comment.text)}`])
}

export const rows = perFile(name, 'all', find)

await standalone(import.meta.url, { name, advice, rows })
