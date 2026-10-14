#!/usr/bin/env node
// test-key — check whether an agent's API key authenticates against its endpoint,
// directly over HTTP (no CLI harness in the way). Tries both common auth header
// styles so we learn which one the provider wants. Reads the key from .env.fleet
// and never prints it.
//
//   node tools/orchestrator/bin/test-key.mjs glm
import { loadConfig } from '../src/config.mjs'

const id = process.argv[2]
const overrideBase = process.argv[3] // optional: test the key against this URL instead
if (!id) { console.error('usage: node tools/orchestrator/bin/test-key.mjs <agentId> [baseUrlOverride]'); process.exit(1) }
const cfg = loadConfig()
const agent = cfg.agentsById[id]
if (!agent) { console.error(`no agent "${id}"`); process.exit(1) }

const keyVar = agent.auth?.env
const key = process.env[keyVar]
const base = (overrideBase || agent.env?.ANTHROPIC_BASE_URL || agent.api?.baseUrl || '').replace(/\$\{\w+\}/g, '').replace(/\/$/, '')
const model = agent.env?.ANTHROPIC_MODEL || agent.model

console.log(`\n=== key check for "${id}" ===`)
console.log(`key ${keyVar}: ${key ? 'set (' + key.length + ' chars, ends …' + key.slice(-4) + ')' : 'MISSING'}`)
console.log(`endpoint: ${base || '(none)'}`)
console.log(`model: ${model}`)
if (!key) { console.log('\n❌ No key loaded from .env.fleet. Fill it in and retry.'); process.exit(1) }
if (!base) { console.log('\n❌ No endpoint. This agent is not an HTTP/Anthropic-lane agent.'); process.exit(1) }

async function probe(label, url, headers, body) {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body })
    const text = await res.text()
    console.log(`\n[${label}] HTTP ${res.status} ${res.statusText}`)
    console.log(`  → ${text.slice(0, 260).replace(/\s+/g, ' ')}`)
    // A real success is a 2xx whose body is NOT an error/not-found wrapper.
    const bodyLooksBad = /not[_ ]?found|authentication failed|"error"|401|403|404|"success"\s*:\s*false/i.test(text)
    return res.ok && !bodyLooksBad
  } catch (e) {
    console.log(`\n[${label}] request failed: ${e.message}`)
    return false
  }
}

const anthropicBody = JSON.stringify({ model, max_tokens: 16, messages: [{ role: 'user', content: 'Reply with the single word OK.' }] })
const openaiBody = JSON.stringify({ model, max_tokens: 16, messages: [{ role: 'user', content: 'Reply with the single word OK.' }] })

console.log(`\ntesting against ${base} (both API shapes, both header styles) ...`)
const results = {
  'anthropic /v1/messages + x-api-key': await probe('anthropic + x-api-key', `${base}/v1/messages`, { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, anthropicBody),
  'anthropic /v1/messages + Bearer': await probe('anthropic + Bearer', `${base}/v1/messages`, { authorization: `Bearer ${key}`, 'anthropic-version': '2023-06-01' }, anthropicBody),
  'openai /chat/completions + Bearer': await probe('openai + Bearer', `${base}/chat/completions`, { authorization: `Bearer ${key}` }, openaiBody),
}

console.log(`\n=== VERDICT ===`)
const winner = Object.entries(results).find(([, ok]) => ok)
if (winner) {
  console.log(`✅ KEY WORKS via: ${winner[0]}`)
  console.log(`So the key + this endpoint are good. Tell me which line won and I'll wire GLM to match it.`)
} else {
  console.log(`❌ Key rejected on every shape at ${base}.`)
  console.log(`401 = wrong/incomplete key for this endpoint. 404 = wrong path. Try the OTHER z.ai URL:`)
  console.log(`  node tools\\orchestrator\\bin\\test-key.mjs glm https://api.z.ai/api/anthropic`)
  console.log(`  node tools\\orchestrator\\bin\\test-key.mjs glm https://api.z.ai/api/paas/v4`)
  console.log(`and paste which one returns HTTP 200.`)
}
