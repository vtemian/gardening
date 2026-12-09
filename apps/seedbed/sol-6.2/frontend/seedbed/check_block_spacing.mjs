import { perFile, standalone } from './findings.mjs'
import { BLOCK, touchingPairs } from './spacing.mjs'

export const name = 'block_spacing'
export const advice = 'put one blank line between the block and the statement beside it'

export const rows = perFile(name, 'all', file => touchingPairs(file, BLOCK))

await standalone(import.meta.url, { name, advice, rows })
