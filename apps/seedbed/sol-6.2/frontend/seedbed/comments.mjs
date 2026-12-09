const RULES = String.raw`[@\w/-]+(?:\s*,\s*[@\w/-]+)*`
const LINTER = String.raw`(?:oxlint|eslint)-(?:disable|enable)(?:-next-line|-line)?`

export const SUPPRESSION = new RegExp(String.raw`^(?://|/\*)\s*(?:@ts-(?:ignore|nocheck|expect-error)|${LINTER})\b`)
export const REASONED = [
  new RegExp(String.raw`^//\s*${LINTER}\s+${RULES}\s+--\s+\S.*$`),
  new RegExp(String.raw`^/\*\s*${LINTER}\s+${RULES}\s+--\s+\S[^]*\*/$`),
  /^\/\/\s*@ts-expect-error[\s:-]+\S.*$/,
]
export const DIRECTIVES = [
  /^\/\/\/\s*<reference\s[^>]*\/>\s*$/,
  /^\/\/\s*@(?:vitest|jest)-environment\s+\S+\s*$/,
  /^\/\*\s*@vite-ignore\s*\*\/$/,
  /^\/\*\s*[@#]__(?:PURE|NO_SIDE_EFFECTS)__\s*\*\/$/,
  /^\/\*\s*webpack[A-Z]\w*:\s*[^*]+\*\/$/,
]

export function shown(text) {
  const first = text.split('\n')[0].trim()

  return first.length > 80 ? `${first.slice(0, 77)}...` : first
}
