import { perFile, standalone } from './findings.mjs'
import { BEFORE_RETURN, touchingPairs } from './spacing.mjs'

export const name = 'blank_before_return'
export const advice = 'put one blank line above the return or the throw, unless it is the first statement of its block'

export const rows = perFile(name, 'all', file => touchingPairs(file, BEFORE_RETURN))

await standalone(import.meta.url, { name, advice, rows })
