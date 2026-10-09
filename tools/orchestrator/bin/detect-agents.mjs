#!/usr/bin/env node
// detect-agents — run this ON a real device (HP / Dell), NOT in a cloud session.
// It probes PATH for every known AI coding CLI, records how each one is invoked,
// and writes the results straight into config/agents.json (cli.command, and a
// best-guess argsTemplate + promptDelivery for CLIs whose pattern is known).
//
//   node tools/orchestrator/bin/detect-agents.mjs          # detect + patch agents.json
//   node tools/orchestrator/bin/detect-agents.mjs --report # detect only, print, no write
//
// Anything it can't be sure about it leaves as FILL_ME and tells you what to run
// to find the flag. It also saves the full report to config/agents.detected.json.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const CFG = path.join(HERE, '..', 'config', 'agents.json')
const REPORT = path.join(HERE, '..', 'config', 'agents.detected.json')
const reportOnly = process.argv.includes('--report')
const isWin = process.platform === 'win32'

// Candidate binary names per subscription id in agents.json. Add aliases freely.
const CANDIDATES = {
  opencode: ['opencode', 'open-code', 'oc'],
  // glm / minimax / byteplus are Anthropic-compatible plans driven THROUGH the
  // claude harness, so the binary to confirm is `claude` itself.
  glm: ['claude'],
  minimax: ['claude'],
  byteplus: ['claude'],
  gemini: ['gemini'],
  commandcode: ['command-code', 'cmd', 'commandcode'],
  manus: [], // web/app agent — queue lane, nothing to detect
  claude: ['claude'],
  codex: ['codex'],
}

// Known non-interactive invocation patterns, keyed by the resolved binary name.
// {PROMPT_FILE}/{PROMPT}/{CWD}/{MODEL} are filled by the runner. Verify after.
const PATTERNS = {
  claude: { argsTemplate: ['-p', '--permission-mode', 'plan'], promptDelivery: 'stdin' },
  codex: { argsTemplate: ['exec', '--sandbox', 'read-only', '-'], promptDelivery: 'stdin' },
  opencode: { argsTemplate: ['run', '-'], promptDelivery: 'stdin' },
  'open-code': { argsTemplate: ['run', '-'], promptDelivery: 'stdin' },
}

function which(cmd) {
  try {
    const out = execFileSync(isWin ? 'where' : 'command', isWin ? [cmd] : ['-v', cmd], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], shell: !isWin,
    }).trim().split(/\r?\n/)[0]
    return out || null
  } catch { return null }
}

function tryRun(cmd, args) {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 15000, maxBuffer: 2 * 1024 * 1024 }).trim()
  } catch (e) { return (e.stdout || e.stderr || '').toString().trim() || null }
}

function detectOne(id) {
  for (const name of CANDIDATES[id] || []) {
    const p = which(name)
    if (p) {
      const version = tryRun(name, ['--version']) || tryRun(name, ['-v']) || null
      const help = tryRun(name, ['--help']) || tryRun(name, ['help']) || null
      return { id, found: true, bin: name, path: p, version: firstLine(version), help: help ? help.slice(0, 1500) : null, pattern: PATTERNS[name] || null }
    }
  }
  return { id, found: false }
}

const firstLine = (s) => (s ? s.split(/\r?\n/)[0] : null)

const cfg = JSON.parse(fs.readFileSync(CFG, 'utf8'))
const results = cfg.agents.map((a) => detectOne(a.id))

// Print a human summary.
console.log(`\n=== detect-agents on ${process.platform} ===`)
for (const r of results) {
  if (!r.found) { console.log(`  ✗ ${r.id.padEnd(12)} not found (tried: ${(CANDIDATES[r.id] || []).join(', ') || 'no candidates'})`); continue }
  const known = r.pattern ? 'known invocation ✓' : 'invocation UNKNOWN — see help in agents.detected.json'
  console.log(`  ✓ ${r.id.padEnd(12)} ${r.bin}  (${r.version || 'version?'})  ${known}`)
}

fs.writeFileSync(REPORT, JSON.stringify({ platform: process.platform, at: new Date().toISOString(), results }, null, 2) + '\n')
console.log(`\nfull report → ${path.relative(path.join(HERE, '..', '..', '..'), REPORT)}`)

if (reportOnly) process.exit(0)

// Patch agents.json: set cli.command for found agents; apply a known pattern only
// where the current argsTemplate still has FILL_ME (never clobber your edits).
let patched = 0
for (const a of cfg.agents) {
  const r = results.find((x) => x.id === a.id)
  if (!r || !r.found) continue
  a.cli = a.cli || {}
  a.cli.command = r.bin
  const stillFill = !a.cli.argsTemplate || a.cli.argsTemplate.includes('FILL_ME')
  if (r.pattern && stillFill) {
    a.cli.argsTemplate = r.pattern.argsTemplate
    a.cli.promptDelivery = r.pattern.promptDelivery
  }
  a.cli.detectedPath = r.path
  patched++
}
fs.writeFileSync(CFG, JSON.stringify(cfg, null, 2) + '\n')
console.log(`\npatched ${patched} agent(s) in config/agents.json.`)
console.log('Next: for any agent still showing FILL_ME in argsTemplate, open agents.detected.json,')
console.log('read its saved --help, set the non-interactive run flags, then run a dry-run assign.')
