// Small shared helpers. Zero dependencies — everything here is Node core so the
// toolkit runs on a fresh HP/Dell checkout without `npm install`.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const HERE = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(HERE, '..') // tools/orchestrator
export const REPO = path.resolve(ROOT, '..', '..') // repository root

export function readJson(file, fallback = undefined) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (err) {
    if (fallback !== undefined && err.code === 'ENOENT') return fallback
    throw new Error(`cannot read JSON ${file}: ${err.message}`)
  }
}

export function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  // Write atomically: a crash mid-write must never leave a half-ledger.
  const tmp = `${file}.tmp-${process.pid}`
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n')
  fs.renameSync(tmp, file)
}

export function nowIso() {
  return new Date().toISOString()
}

export function uid(prefix = 't') {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export function log(level, msg, extra) {
  const line = `${nowIso()} [${level}] ${msg}`
  if (extra !== undefined) console.log(line, extra)
  else console.log(line)
}

export const die = (msg) => {
  console.error(`\x1b[31m${msg}\x1b[0m`)
  process.exit(1)
}

// Shallow argv parser: `--key value` and `--flag`. Positionals collected too.
export function parseArgs(argv) {
  const out = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) {
      const key = a.slice(2)
      const next = argv[i + 1]
      if (next === undefined || next.startsWith('--')) out[key] = true
      else { out[key] = next; i++ }
    } else out._.push(a)
  }
  return out
}
