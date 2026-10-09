#!/usr/bin/env node
// test-key — check whether an agent's API key authenticates against its endpoint,
// directly over HTTP (no CLI harness in the way). Tries both common auth header
// styles so we learn which one the provider wants. Reads the key from .env.fleet
// and never prints it.
//
//   node tools/orchestrator/bin/test-key.mjs glm
import { loadConfig } from '../src/config.mjs'

const id = process.argv[2]
if (!id) { console.error('usage: node tools/orchestrator/bin/test-key.mjs <agentId>'); process.exit(1) }
const cfg = loadConfig()
const agent = cfg.agentsById[id]
if (!agent) { console.error(`no agent "${id}"`); process.exit(1) }

const keyVar = agent.auth?.env
const key = process.env[keyVar]
const base = (agent.env?.ANTHROPIC_BASE_URL || agent.api?.baseUrl || '').replace(/\$\{\w+\}/g, '').replace(/\/$/, '')
const model = agent.env?.ANTHROPIC_MODEL || agent.model

console.log(`\n=== key check for "${id}" ===`)
console.log(`key ${keyVar}: ${key ? 'set (' + key.length + ' chars, ends …' + key.slice(-4) + ')' : 'MISSING'}`)
console.log(`endpoint: ${base || '(none)'}`)
console.log(`model: ${model}`)
if (!key) { console.log('\n❌ No key loaded from .env.fleet. Fill it in and retry.'); process.exit(1) }
if (!base) { console.log('\n❌ No endpoint. This agent is not an HTTP/Anthropic-lane agent.'); process.exit(1) }

const url = `${base}/v1/messages`
const body = JSON.stringify({ model, max_tokens: 16, messages: [{ role: 'user', content: 'Reply with the single word OK.' }] })

async function tryAuth(label, headers) {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'anthropic-version': '2023-06-01', ...headers }, body })
    const text = await res.text()
    const short = text.slice(0, 300).replace(/\s+/g, ' ')
    console.log(`\n[${label}] HTTP ${res.status} ${res.statusText}`)
    console.log(`  → ${short}`)
    return res.ok
  } catch (e) {
    console.log(`\n[${label}] request failed: ${e.message}`)
    return false
  }
}

console.log(`\ntesting ${url} ...`)
const a = await tryAuth('x-api-key', { 'x-api-key': key })
const b = await tryAuth('Authorization: Bearer', { authorization: `Bearer ${key}` })

console.log(`\n=== VERDICT ===`)
if (a || b) {
  console.log(`✅ KEY WORKS via ${a ? 'x-api-key' : 'Authorization: Bearer'} header. The endpoint + key are good.`)
  console.log(`If the fleet still 401s, the harness is sending the wrong header — tell me which one worked here.`)
} else {
  console.log(`❌ Key rejected both ways. Most likely: wrong key for this endpoint, or the plan uses a`)
  console.log(`different base URL. Check the exact "Base URL" shown on the provider's coding-plan page,`)
  console.log(`and that this key was generated there. Paste the HTTP status lines above.`)
}
