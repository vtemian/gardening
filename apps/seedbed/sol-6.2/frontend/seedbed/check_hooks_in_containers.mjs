import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import * as scan from './scan.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'hooks_in_containers'
export const advice =
  'a presentational component has no state: move the hook into <thing>-container.tsx and pass what it returns as props'
const CONTAINERS = config.option(name, 'containers', ['**/*-container.tsx', '**/*Container.tsx'])
const PURE = new Set(config.option(name, 'pure', ['useMemo', 'useCallback', 'useId']))
const HOOK = /^use[A-Z]/

function find(file, path) {
  const ts = typescript()

  if (!/\.[mc]?tsx$/.test(path) || scan.matches(scan.relative(path), CONTAINERS)) {
    return []
  }

  return nodes(file)
    .filter(node => ts.isCallExpression(node) && ts.isIdentifier(node.expression))
    .filter(node => HOOK.test(node.expression.text) && !PURE.has(node.expression.text))
    .map(node => [startLine(file, node), `${node.expression.text} is called outside a container`])
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
