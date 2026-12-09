import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import { functions, startLine, typescript } from './source.mjs'

export const name = 'nesting'
export const advice = 'return early, continue early, or move the inner block into a function named for what it does'
const MAX_DEPTH = config.option(name, 'max_depth', 1)

function kinds(ts) {
  return new Map([
    [ts.SyntaxKind.IfStatement, 'if'],
    [ts.SyntaxKind.ForStatement, 'for'],
    [ts.SyntaxKind.ForInStatement, 'for'],
    [ts.SyntaxKind.ForOfStatement, 'for'],
    [ts.SyntaxKind.WhileStatement, 'while'],
    [ts.SyntaxKind.DoStatement, 'do'],
    [ts.SyntaxKind.SwitchStatement, 'switch'],
    [ts.SyntaxKind.TryStatement, 'try'],
  ])
}

function tooDeep(ts, blocks, root) {
  const found = []
  const visit = (node, depth) => {
    if (ts.isFunctionLike(node)) {
      return
    }

    const isElseIf = ts.isIfStatement(node) && ts.isIfStatement(node.parent) && node.parent.elseStatement === node
    const level = blocks.has(node.kind) && !isElseIf ? depth + 1 : depth

    if (level > MAX_DEPTH && level > depth) {
      found.push([node, level])

      return
    }

    ts.forEachChild(node, child => visit(child, level))
  }

  ts.forEachChild(root, child => visit(child, 0))

  return found
}

function find(file) {
  const ts = typescript()
  const blocks = kinds(ts)
  const roots = [file, ...functions(file).map(node => node.body)]

  return roots
    .flatMap(root => tooDeep(ts, blocks, root))
    .map(([node, level]) => [
      startLine(file, node),
      `${blocks.get(node.kind)} is nested ${level} levels deep (at most ${MAX_DEPTH})`,
    ])
}

export const rows = perFile(name, 'all', find)

await standalone(import.meta.url, { name, advice, rows })
