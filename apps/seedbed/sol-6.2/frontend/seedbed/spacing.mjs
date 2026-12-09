import { lineOf, nodes, typescript } from './source.mjs'

export const AFTER_RETURN = 'after_return'
export const BEFORE_RETURN = 'before_return'
export const BLOCK = 'block'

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
    [ts.SyntaxKind.FunctionDeclaration, 'function'],
    [ts.SyntaxKind.ClassDeclaration, 'class'],
  ])
}

function firstLine(ts, file, node) {
  const leading = ts.getLeadingCommentRanges(file.text, node.pos) ?? []

  return lineOf(file, leading.length > 0 ? leading[0].pos : node.getStart(file))
}

function lastBlock(ts, node) {
  if (ts.isIfStatement(node)) {
    return node.elseStatement ?? node.thenStatement
  }

  if (ts.isTryStatement(node)) {
    return node.finallyBlock ?? node.catchClause?.block ?? node.tryBlock
  }

  return ts.isIterationStatement(node, false) ? node.statement : null
}

function leaves(ts, node) {
  const last = lastBlock(ts, node)

  if (!last) {
    return false
  }

  if (ts.isIfStatement(last)) {
    return leaves(ts, last)
  }

  const final = ts.isBlock(last) ? last.statements[last.statements.length - 1] : last

  return Boolean(final) && (ts.isReturnStatement(final) || ts.isThrowStatement(final))
}

function touching(ts, blocks, before, after) {
  if (blocks.has(before.kind) && leaves(ts, before)) {
    return { kind: AFTER_RETURN, text: `no blank line after the ${blocks.get(before.kind)} that returns` }
  }

  if (ts.isReturnStatement(after) || ts.isThrowStatement(after)) {
    return { kind: BEFORE_RETURN, text: `no blank line before ${ts.isReturnStatement(after) ? 'return' : 'throw'}` }
  }

  if (blocks.has(after.kind)) {
    return { kind: BLOCK, text: `no blank line before ${blocks.get(after.kind)}` }
  }

  return blocks.has(before.kind) ? { kind: BLOCK, text: `no blank line after ${blocks.get(before.kind)}` } : null
}

export function touchingPairs(file, wanted) {
  const ts = typescript()
  const blocks = kinds(ts)
  const lists = nodes(file).filter(node => Array.isArray(node.statements))
  const pairs = lists.flatMap(node =>
    [...node.statements].slice(1).map((after, index) => [node.statements[index], after]),
  )

  return pairs
    .filter(([before, after]) => firstLine(ts, file, after) - lineOf(file, before.end) < 2)
    .map(([before, after]) => [lineOf(file, after.getStart(file)), touching(ts, blocks, before, after)])
    .filter(([, found]) => found && found.kind === wanted)
    .map(([line, found]) => [line, found.text])
}
