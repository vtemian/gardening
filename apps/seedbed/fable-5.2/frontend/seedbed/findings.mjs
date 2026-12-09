import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import * as scan from './scan.mjs'
import { parse } from './source.mjs'
import { Unavailable } from './tools.mjs'

export function perFile(name, scope, find, stale = () => []) {
  return files => {
    const chosen = files ?? scan.filesFor(name, scope)
    const rows = chosen.flatMap(path =>
      find(parse(path), path).map(([line, text]) => `${scan.relative(path)}:${line}: ${text}`),
    )

    return files ? rows : [...rows, ...stale()]
  }
}

export async function standalone(url, check) {
  if (!process.argv[1] || resolve(process.argv[1]) !== fileURLToPath(url)) {
    return
  }

  const named = process.argv.slice(2).map(path => resolve(path))

  try {
    const rows = await check.rows(named.length > 0 ? named : null)

    if (rows.length === 0) {
      process.stdout.write(`${check.name}: none found\n`)

      return
    }

    process.stderr.write(rows.map(row => `${row}\n`).join(''))
    process.stderr.write(`${check.name}: ${rows.length} finding(s): ${check.advice}\n`)
    process.exitCode = 1
  } catch (error) {
    if (!(error instanceof Unavailable)) {
      throw error
    }

    process.stderr.write(`${check.name}: ${error.message}\n`)
    process.exitCode = 2
  }
}
