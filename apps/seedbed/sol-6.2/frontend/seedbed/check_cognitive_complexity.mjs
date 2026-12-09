import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import { functionName, functions, startLine, typescript } from './source.mjs'

export const name = 'cognitive_complexity'
export const advice =
  'split the function where the nesting starts: return early, name a branch as a function, turn a loop into a lookup'
const MAX_SCORE = config.option(name, 'max_score', 15)

function isLogical(ts, node) {
  const operators = [
    ts.SyntaxKind.AmpersandAmpersandToken,
    ts.SyntaxKind.BarBarToken,
    ts.SyntaxKind.QuestionQuestionToken,
  ]

  return ts.isBinaryExpression(node) && operators.includes(node.operatorToken.kind)
}

function owner(ts, node) {
  let above = node.parent

  while (above && ts.isParenthesizedExpression(above)) {
    above = above.parent
  }

  return above
}

function startsSequence(ts, node) {
  const above = owner(ts, node)

  if (above && ts.isJsxExpression(above)) {
    return false
  }

  return !(above && isLogical(ts, above) && above.operatorToken.kind === node.operatorToken.kind)
}

function isNesting(ts, node) {
  return (
    ts.isConditionalExpression(node) ||
    ts.isSwitchStatement(node) ||
    ts.isForStatement(node) ||
    ts.isForInStatement(node) ||
    ts.isForOfStatement(node) ||
    ts.isWhileStatement(node) ||
    ts.isDoStatement(node) ||
    ts.isCatchClause(node)
  )
}

function scoreOf(ts, body) {
  let score = 0
  const visit = (node, depth) => {
    if (ts.isFunctionLike(node)) {
      return
    }

    if (ts.isIfStatement(node)) {
      branch(node, depth, false)

      return
    }

    if (isNesting(ts, node)) {
      score += 1 + depth
      ts.forEachChild(node, child => visit(child, depth + 1))

      return
    }

    if ((ts.isBreakStatement(node) || ts.isContinueStatement(node)) && node.label) {
      score += 1
    }

    if (isLogical(ts, node) && startsSequence(ts, node)) {
      score += 1
    }

    ts.forEachChild(node, child => visit(child, depth))
  }
  const branch = (node, depth, isElseIf) => {
    score += isElseIf ? 1 : 1 + depth
    visit(node.expression, depth)
    visit(node.thenStatement, depth + 1)

    if (node.elseStatement && ts.isIfStatement(node.elseStatement)) {
      branch(node.elseStatement, depth, true)

      return
    }

    if (node.elseStatement) {
      score += 1
      visit(node.elseStatement, depth + 1)
    }
  }

  ts.forEachChild(body, child => visit(child, 0))

  return score
}

function find(file) {
  const ts = typescript()
  return functions(file)
    .map(node => ({ node, score: scoreOf(ts, node.body) }))
    .filter(({ score }) => score > MAX_SCORE)
    .map(({ node, score }) => [
      startLine(file, node),
      `${functionName(ts, node)} has a cognitive complexity of ${score} (at most ${MAX_SCORE})`,
    ])
}

export const rows = perFile(name, 'all', find)

await standalone(import.meta.url, { name, advice, rows })
