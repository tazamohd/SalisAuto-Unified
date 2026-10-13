#!/usr/bin/env node
// test-agent — prove ONE agent can actually edit a file, in isolation.
//
//   node tools/orchestrator/bin/test-agent.mjs glm
//
// Runs the agent (using its real exec kind + keys from .env.fleet) on a trivial
// "create hello.txt" task in a fresh empty temp folder — so there's no huge repo
// to explore and the whole thing finishes in seconds. Prints the agent's exit
// code, its output, and whether the file actually got created. This is the
// fastest way to tell "is this provider wired right and can it write files?"
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { loadConfig } from '../src/config.mjs'
import { runExec } from '../src/exec/index.mjs'

const id = process.argv[2]
if (!id) { console.error('usage: node tools/orchestrator/bin/test-agent.mjs <agentId>  (e.g. glm, opencode, gemini)'); process.exit(1) }

const cfg = loadConfig()
const agent = cfg.agentsById[id]
if (!agent) { console.error(`no agent "${id}" in config/agents.json`); process.exit(1) }

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fleet-test-'))
const target = path.join(dir, 'hello.txt')
const prompt = `Create a file named hello.txt in the current directory. Put exactly this line in it:
hello from ${id}
Then stop. Do not do anything else.`

console.log(`\n=== testing agent "${id}" (${agent.exec?.kind || 'cli'}) ===`)
console.log(`workdir: ${dir}`)
console.log(`command: ${agent.cli?.command} ${(agent.cli?.argsTemplate || []).join(' ')}`)
console.log(`model:   ${agent.model}`)
if (agent.env && Object.keys(agent.env).length) {
  const keyVar = agent.auth?.env
  const have = keyVar ? (process.env[keyVar] ? 'set' : 'MISSING') : 'n/a'
  console.log(`key ${keyVar}: ${have}`)
  console.log(`endpoint: ${agent.env.ANTHROPIC_BASE_URL || '(none)'}`)
}
console.log('\nrunning... (a few seconds to a minute)\n')

const t0 = Date.now()
const ex = await runExec(cfg, agent, prompt, dir, { id: 'test' })
const secs = ((Date.now() - t0) / 1000).toFixed(0)

console.log(`--- result after ${secs}s ---`)
console.log(`outcome kind: ${ex.kind}`)
if (ex.reason) console.log(`reason: ${ex.reason}`)
if ('code' in ex) console.log(`exit code: ${ex.code}`)
if (ex.error) console.log(`error: ${ex.error}`)
console.log(`\n--- agent output (last 2000 chars) ---`)
console.log((ex.stdout || '(no output)').slice(-2000))

const made = fs.existsSync(target)
console.log(`\n=== VERDICT ===`)
if (made) {
  console.log(`✅ SUCCESS — the agent created hello.txt:`)
  console.log(fs.readFileSync(target, 'utf8'))
  console.log(`This agent can edit files. The fleet will work with it.`)
} else {
  const files = fs.readdirSync(dir)
  console.log(`❌ NO FILE CREATED. Files in the workdir: ${files.length ? files.join(', ') : '(none)'}`)
  console.log(`The agent connected but did not write the file. The output above says why`)
  console.log(`(common causes: the provider's model does not run file-editing tools via this`)
  console.log(`harness, a wrong model id, or a permission flag). Paste the output above.`)
}
try { fs.rmSync(dir, { recursive: true, force: true }) } catch {}
