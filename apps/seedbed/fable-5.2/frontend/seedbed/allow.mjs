import * as config from './config.mjs'
import * as scan from './scan.mjs'

export function allowList(check, option = 'allowed') {
  const entries = config.reasons(check, option)
  const used = new Set()

  return {
    has(path, key) {
      const entry = `${scan.relative(path)}::${key}`

      if (!(entry in entries)) {
        return false
      }

      used.add(entry)

      return true
    },
    stale() {
      const gone = Object.keys(entries).filter(entry => !used.has(entry))

      return gone.map(entry => `${entry.split('::')[0]}:0: ${option} entry ${entry} matches nothing; delete it`)
    },
  }
}
