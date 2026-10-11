// cli execution kind — spawn a terminal CLI harness.
//
// This is also how you run an "API lane": point a generic harness (claude,
// opencode, crush, …) at a provider's endpoint by setting agent.env, e.g.
//   "env": { "ANTHROPIC_BASE_URL": "https://open.bigmodel.cn/api/anthropic",
//            "ANTHROPIC_AUTH_TOKEN": "${GLM_API_KEY}" }
// Values of the form ${VAR} are expanded from the process environment, so secrets
// stay in env and never sit in the committed config.
import { invokeCli, isConfigured, detectRateLimit, parseTokens } from '../invoke.mjs'

function expandEnv(map = {}) {
  const out = {}
  for (const [k, v] of Object.entries(map)) {
    out[k] = typeof v === 'string' ? v.replace(/\$\{(\w+)\}/g, (_, n) => process.env[n] ?? '') : v
  }
  return out
}

export function runCli(agent, promptText, cwd) {
  if (!isConfigured(agent)) return { kind: 'unconfigured', reason: `${agent.id}: cli.command is FILL_ME` }
  // Merge per-agent env overrides for this run only. A value of null UNSETS the
  // variable for the run (e.g. clear ANTHROPIC_API_KEY so `claude` uses its login).
  const saved = {}
  const overrides = expandEnv(agent.env)
  for (const [k, v] of Object.entries(overrides)) {
    saved[k] = process.env[k]
    if (v === null) delete process.env[k]
    else process.env[k] = v
  }
  try {
    const run = invokeCli(agent, promptText, cwd)
    const out = `${run.stdout}\n${run.stderr}`
    return { kind: 'result', configured: true, stdout: run.stdout, code: run.code, error: run.error, tokens: parseTokens(out), rateLimited: detectRateLimit(out) }
  } finally {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
  }
}
