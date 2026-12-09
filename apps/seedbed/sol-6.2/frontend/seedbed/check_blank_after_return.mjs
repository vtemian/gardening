import { perFile, standalone } from './findings.mjs'
import { AFTER_RETURN, touchingPairs } from './spacing.mjs'

export const name = 'blank_after_return'
export const advice = 'put one blank line after the block: it marks that the early exit is over'

export const rows = perFile(name, 'all', file => touchingPairs(file, AFTER_RETURN))

await standalone(import.meta.url, { name, advice, rows })
