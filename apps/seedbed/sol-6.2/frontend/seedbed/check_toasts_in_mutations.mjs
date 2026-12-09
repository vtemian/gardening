import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'toasts_in_mutations'
export const advice =
  'a toast reports the outcome of a write: call it from the mutation\'s onSuccess or onError; show a validation message inline'
const TOAST = config.option(name, 'toast', 'toast')
const OWNERS = new Set(config.option(name, 'inside', ['useMutation']))

function isToast(ts, node) {
  const callee = ts.isCallExpression(node) ? node.expression : null
  const called = callee && ts.isPropertyAccessExpression(callee) ? callee.expression : callee

  return Boolean(called) && ts.isIdentifier(called) && called.text === TOAST
}

function isInsideOwner(ts, node) {
  let here = node.parent

  while (here) {
    if (ts.isCallExpression(here) && ts.isIdentifier(here.expression) && OWNERS.has(here.expression.text)) {
      return true
    }

    here = here.parent
  }

  return false
}

function find(file) {
  const ts = typescript()

  return nodes(file)
    .filter(node => isToast(ts, node) && !isInsideOwner(ts, node))
    .map(node => [startLine(file, node), `${TOAST} is called outside ${[...OWNERS].join(', ')}`])
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
