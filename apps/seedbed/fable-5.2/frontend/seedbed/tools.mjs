import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { ROOT } from './config.mjs'

export class Unavailable extends Error {}

export function binary(name) {
  let here = ROOT

  while (true) {
    const path = join(here, 'node_modules', '.bin', name)

    if (existsSync(path)) {
      return path
    }

    if (dirname(here) === here) {
      return null
    }

    here = dirname(here)
  }
}

export function needed(name) {
  const path = binary(name)

  if (!path) {
    throw new Unavailable(`${name} is not installed in the project; add it to devDependencies`)
  }

  return path
}

export function outputOf(path, args) {
  return new Promise((done, failed) => {
    const child = spawn(path, args, { cwd: ROOT, env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' } })
    const out = []
    const err = []

    child.stdout.on('data', chunk => out.push(chunk))
    child.stderr.on('data', chunk => err.push(chunk))
    child.on('error', failed)
    child.on('close', code =>
      done({ code, stdout: Buffer.concat(out).toString('utf8'), stderr: Buffer.concat(err).toString('utf8') }),
    )
  })
}

export function lastLine(done) {
  const lines = (done.stderr.trim() || done.stdout.trim() || `exit ${done.code}`).split('\n')

  return lines[lines.length - 1]
}
