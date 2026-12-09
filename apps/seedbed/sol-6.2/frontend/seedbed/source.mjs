import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

import { ROOT, SETTINGS } from './config.mjs'
import { Unavailable } from './tools.mjs'

const PARSERS = ['typescript', 'typescript-api']
const parsed = new Map()
let compiler = null

function candidate(require, name) {
  try {
    const found = require(name)

    return typeof found.createSourceFile === 'function' ? found : null
  } catch {
    return null
  }
}

export function typescript() {
  if (compiler) {
    return compiler
  }

  const require = createRequire(join(ROOT, 'package.json'))
  const named = SETTINGS.parser ? [String(SETTINGS.parser)] : PARSERS

  compiler = named.map(name => candidate(require, name)).find(Boolean) ?? null

  if (!compiler) {
    throw new Unavailable(
      `no TypeScript parser in the project (looked for ${named.join(', ')}); typescript 7 ships none, so add one beside it: npm install -D typescript-api@npm:typescript@5`,
    )
  }

  return compiler
}

export function parse(path) {
  if (!parsed.has(path)) {
    const ts = typescript()
    const kind = /\.[mc]?tsx$/.test(path) ? ts.ScriptKind.TSX : ts.ScriptKind.TS

    parsed.set(path, ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, kind))
  }

  return parsed.get(path)
}

export function lineOf(file, position) {
  return file.getLineAndCharacterOfPosition(position).line + 1
}

export function startLine(file, node) {
  return lineOf(file, node.getStart(file))
}

export function nodes(file) {
  const ts = typescript()
  const found = []
  const visit = node => {
    found.push(node)
    ts.forEachChild(node, visit)
  }

  visit(file)

  return found
}

function tokens(file, node, found) {
  const children = node.getChildren(file)

  if (children.length === 0) {
    found.push(node)
  }

  for (const child of children) {
    tokens(file, child, found)
  }

  return found
}

export function comments(file) {
  const ts = typescript()
  const text = file.text
  const found = new Map()
  const leaves = tokens(file, file, [])
  const prose = leaves.filter(token => token.kind === ts.SyntaxKind.JsxText)
  const isProse = position => prose.some(token => position >= token.pos && position < token.end)

  for (const token of leaves.filter(leaf => leaf.kind !== ts.SyntaxKind.JsxText)) {
    const ranges = [
      ...(ts.getLeadingCommentRanges(text, token.pos) ?? []),
      ...(ts.getTrailingCommentRanges(text, token.end) ?? []),
    ]

    for (const range of ranges.filter(candidate => !isProse(candidate.pos))) {
      found.set(range.pos, { line: lineOf(file, range.pos), text: text.slice(range.pos, range.end) })
    }
  }

  return [...found.entries()].sort((left, right) => left[0] - right[0]).map(entry => entry[1])
}

export function nameOf(node) {
  return node.name && node.name.text !== undefined ? node.name.text : null
}

export function functionName(ts, node) {
  const holder = node.name ? node : node.parent

  if (holder && holder.name && (ts.isIdentifier(holder.name) || ts.isStringLiteral(holder.name))) {
    return holder.name.text
  }

  return ts.isConstructorDeclaration(node) ? 'constructor' : '(anonymous)'
}

export function functions(file) {
  const ts = typescript()

  return nodes(file).filter(node => ts.isFunctionLike(node) && node.body)
}

export function own(root) {
  const ts = typescript()
  const found = []
  const visit = node => {
    found.push(node)

    if (!ts.isFunctionLike(node)) {
      ts.forEachChild(node, visit)
    }
  }

  ts.forEachChild(root, visit)

  return found
}

export function enclosing(ts, node) {
  let here = node.parent

  while (here && !ts.isFunctionLike(here) && !ts.isClassLike(here)) {
    here = here.parent
  }

  if (!here) {
    return ''
  }

  return ts.isClassLike(here) ? (here.name?.text ?? '') : functionName(ts, here)
}

export function isExported(ts, node) {
  const holder = ts.isVariableDeclaration(node) ? node.parent.parent : node

  return (holder.modifiers ?? []).some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)
}

export function namedFunctions(file) {
  const ts = typescript()

  return nodes(file).flatMap(node => {
    if (ts.isFunctionDeclaration(node) && node.name && node.body) {
      return [{ name: node.name.text, declaration: node, body: node.body, identifier: node.name }]
    }

    const value = ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) ? node.initializer : null

    if (value && (ts.isArrowFunction(value) || ts.isFunctionExpression(value))) {
      return [{ name: node.name.text, declaration: node, body: value.body, identifier: node.name, value }]
    }

    return []
  })
}

export function text(file, node, limit = 60) {
  const shown = node.getText(file).replace(/\s+/g, ' ')

  return shown.length > limit ? `${shown.slice(0, limit - 3)}...` : shown
}
