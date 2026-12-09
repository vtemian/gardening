import * as config from './config.mjs'
import { perFile, standalone } from './findings.mjs'
import * as scan from './scan.mjs'
import { nodes, startLine, typescript } from './source.mjs'

export const name = 'sql_text'
export const advice = 'use the query builder or the models, or move the query into the module that owns SQL and call it'
const OWNERS = config.option(name, 'owners', ['**/migrations/**'])
const HOLE = '￼'
const COLUMN = String.raw`[\w."${HOLE}]+(?:\([^)]*\))?`
const COLUMNS = String.raw`(?:\*|\d+|${COLUMN}(?:\s*,\s*${COLUMN})*)`
const OBJECTS = 'TABLE|INDEX|SCHEMA|DATABASE|TYPE|EXTENSION|VIEW|SEQUENCE|FUNCTION|TRIGGER|ROLE'
const SHAPES = [
  String.raw`SELECT\s+${COLUMNS}\s+FROM\b`,
  String.raw`SELECT\s+(?:(?:\*|\d+)(?:\s|$)|${HOLE}\s*(?:$|;|WHERE\b|ORDER\b|LIMIT\b))`,
  String.raw`INSERT\s+INTO\b`,
  String.raw`UPDATE\s+\S+\s+SET\b`,
  String.raw`DELETE\s+FROM\b`,
  String.raw`(?:CREATE|ALTER|DROP)\s+(?:OR\s+REPLACE\s+)?(?:UNIQUE\s+)?(?:${OBJECTS})\b`,
  String.raw`TRUNCATE\s+TABLE\b`,
]
const SQL = new RegExp(String.raw`^\s*(?:${SHAPES.join('|')})`, 'i')

function textOf(ts, node) {
  if (ts.isStringLiteralLike(node)) {
    return node.text
  }

  return ts.isTemplateExpression(node)
    ? node.head.text + node.templateSpans.map(span => HOLE + span.literal.text).join('')
    : null
}

function find(file, path) {
  const ts = typescript()

  if (scan.matches(scan.relative(path), OWNERS)) {
    return []
  }

  return nodes(file)
    .filter(node => SQL.test(textOf(ts, node) ?? ''))
    .map(node => [startLine(file, node), `SQL text: ${textOf(ts, node).trim().split(/\s+/).slice(0, 4).join(' ')}`])
}

export const rows = perFile(name, 'source', find)

await standalone(import.meta.url, { name, advice, rows })
