#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, relative } from 'node:path'
import { parseArgs } from 'node:util'

const COMMANDS = ['check', 'survey', 'baseline', 'list']
const ROW = /^([^:]+):(\d+): (.*)$/
const UNKNOWN = 2
const USAGE = `node seedbed/run.mjs [check|survey|baseline|list]

  --only a,b     run just these checks
  --rows         survey: print the findings, not only the counts
  --force        baseline: record again checks that are already recorded
  --root DIR     the project (default: the nearest package.json above the cwd)
  --roots a,b    folders to check, when there are no settings yet
`

function parsedArguments(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      root: { type: 'string' },
      roots: { type: 'string' },
      only: { type: 'string' },
      force: { type: 'boolean', default: false },
      rows: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  })
  const command = positionals[0] ?? 'check'

  if (values.help || !COMMANDS.includes(command) || positionals.length > 1) {
    process.stdout.write(USAGE)
    process.exit(values.help ? 0 : UNKNOWN)
  }

  return { ...values, command }
}

function exported(given) {
  if (given.root !== undefined) {
    process.env.SEEDBED_ROOT = given.root
  }

  if (given.roots !== undefined) {
    process.env.SEEDBED_ROOTS = given.roots
  }
}

function keyOf(row) {
  const match = ROW.exec(row)

  return match ? `${match[1]}::${match[3]}` : row
}

function inOrder(left, right) {
  const [first, second] = [ROW.exec(left), ROW.exec(right)]

  if (!first || !second || first[1] !== second[1]) {
    return left < right ? -1 : Number(left > right)
  }

  return Number(first[2]) - Number(second[2]) || (first[3] < second[3] ? -1 : Number(first[3] > second[3]))
}

function counted(rows) {
  const counts = {}

  for (const key of rows.map(keyOf).sort()) {
    counts[key] = (counts[key] ?? 0) + 1
  }

  return counts
}

function total(counts) {
  return Object.values(counts).reduce((sum, count) => sum + count, 0)
}

function sorted(value) {
  if (!value || typeof value !== 'object') {
    return value
  }

  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map(key => [key, sorted(value[key])]),
  )
}

function readBaseline(path) {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}
}

function writeBaseline(path, baseline) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(sorted(baseline), null, 1)}\n`)
}

function newRows(outcome, allowed) {
  const found = counted(outcome.rows)

  return outcome.rows.filter(row => found[keyOf(row)] > (allowed[keyOf(row)] ?? 0))
}

function tightened(outcome, allowed) {
  const found = counted(outcome.rows)
  const kept = Object.entries(allowed).filter(([key]) => key in found)

  return Object.fromEntries(kept.map(([key, count]) => [key, Math.min(count, found[key])]))
}

function reported(outcome, allowed) {
  if (outcome.error) {
    process.stderr.write(`${outcome.check}: could not run: ${outcome.error}\n`)

    return false
  }

  const fresh = newRows(outcome, allowed)

  if (fresh.length === 0) {
    return true
  }

  process.stderr.write(fresh.map(row => `${row}\n`).join(''))
  process.stderr.write(
    `${outcome.check}: ${fresh.length} new (${total(allowed)} in the baseline): ${outcome.advice}\n\n`,
  )

  return false
}

async function ran(name, registry) {
  try {
    const check = await registry.loaded(name)
    const rows = await check.rows(null)

    return { check: name, rows: rows.map(row => row.replace(/\s*\n\s*/g, ' ')).sort(inOrder), advice: check.advice, error: '' }
  } catch (error) {
    return { check: name, rows: [], advice: '', error: error.message.split('\n')[0] }
  }
}

function runAll(checks, registry) {
  return Promise.all(checks.map(name => ran(name, registry)))
}

function chosen(only, fallback, known) {
  const named = only ? only.split(',') : fallback
  const unknown = named.filter(name => !(name in known))

  if (unknown.length > 0) {
    process.stderr.write(`seedbed: no such check: ${unknown.join(', ')}\n`)
    process.exit(UNKNOWN)
  }

  return named
}

function nonEmpty(baseline) {
  return JSON.stringify(sorted(Object.fromEntries(Object.entries(baseline).filter(([, counts]) => total(counts) > 0))))
}

async function checkCommand(checks, registry, root, path) {
  if (checks.length === 0) {
    process.stderr.write('seedbed: no check is enabled; list them under "seedbed": { "checks": [...] } in package.json\n')

    return UNKNOWN
  }

  const baseline = readBaseline(path)
  const outcomes = await runAll(checks, registry)
  const passed = outcomes.map(outcome => reported(outcome, baseline[outcome.check] ?? {}))
  const tighter = { ...baseline }

  for (const outcome of outcomes.filter(outcome => !outcome.error)) {
    tighter[outcome.check] = tightened(outcome, baseline[outcome.check] ?? {})
  }

  const loose = nonEmpty(tighter) !== nonEmpty(baseline)
  const isCi = Boolean(process.env.CI)

  if (loose && isCi) {
    process.stderr.write('seedbed: the baseline allows findings that are gone; run the checks locally and commit it\n')
  }

  if (loose && !isCi) {
    writeBaseline(path, tighter)
    process.stdout.write(`seedbed: findings were fixed, so ${relative(root, path)} now allows fewer; commit it\n`)
  }

  if (passed.every(Boolean) && !(loose && isCi)) {
    const held = Object.values(tighter).reduce((sum, counts) => sum + total(counts), 0)

    process.stdout.write(`seedbed: ${checks.length} checks, nothing new (${held} in the baseline)\n`)

    return 0
  }

  return 1
}

async function surveyCommand(checks, registry, enabled, showRows) {
  const outcomes = await runAll(checks, registry)
  const width = Math.max(...checks.map(name => name.length))

  for (const outcome of outcomes.sort((left, right) => left.rows.length - right.rows.length)) {
    const files = new Set(outcome.rows.map(row => keyOf(row).split('::')[0])).size
    const state = enabled.includes(outcome.check) ? 'on ' : 'off'
    const detail = outcome.error
      ? `could not run: ${outcome.error}`
      : `${String(outcome.rows.length).padStart(6)} findings in ${files} files`

    process.stdout.write(`${state}  ${outcome.check.padEnd(width)}  ${detail}\n`)

    if (showRows) {
      process.stdout.write(outcome.rows.map(row => `       ${row}\n`).join(''))
    }
  }

  return 0
}

async function baselineCommand(checks, registry, path, force) {
  const baseline = readBaseline(path)
  const wanted = checks.filter(name => force || !(name in baseline))
  const outcomes = await runAll(wanted, registry)
  const failed = outcomes.filter(outcome => outcome.error)
  const recorded = Object.fromEntries(
    outcomes.filter(outcome => !outcome.error).map(outcome => [outcome.check, counted(outcome.rows)]),
  )

  for (const outcome of failed) {
    process.stderr.write(`${outcome.check}: could not run: ${outcome.error}\n`)
  }

  writeBaseline(path, { ...baseline, ...recorded })

  for (const name of checks) {
    const note = name in recorded ? `${total(recorded[name])} recorded` : 'already recorded, left as it is'

    process.stdout.write(`${name}: ${failed.some(outcome => outcome.check === name) ? 'not recorded' : note}\n`)
  }

  return failed.length > 0 ? 1 : 0
}

async function main(argv) {
  const given = parsedArguments(argv)

  exported(given)

  const config = await import('./config.mjs')
  const registry = await import('./registry.mjs')
  const named = config.enabled()
  const unknown = named.filter(name => !(name in registry.CHECKS))

  if (unknown.length > 0) {
    process.stderr.write(`seedbed: "checks" in package.json names no such check: ${unknown.join(', ')}\n`)

    return UNKNOWN
  }

  if (given.command === 'list') {
    process.stdout.write(
      Object.entries(registry.CHECKS)
        .map(([name, about]) => `${name}: ${about}\n`)
        .join(''),
    )

    return 0
  }

  if (given.command === 'survey') {
    return surveyCommand(chosen(given.only, Object.keys(registry.CHECKS), registry.CHECKS), registry, named, given.rows)
  }

  const checks = chosen(given.only, named, registry.CHECKS)

  if (given.command === 'baseline') {
    return baselineCommand(checks, registry, config.baselinePath(), given.force)
  }

  return checkCommand(checks, registry, config.ROOT, config.baselinePath())
}

process.exitCode = await main(process.argv.slice(2))
