// gui execution kind — drive a desktop/web app through a user-provided automation
// hook. A hook is any script/binary YOU write that takes the prompt on stdin,
// automates the app (AutoHotkey, Playwright against the web app, computer-use,
// etc.), and prints the app's answer to stdout — optionally ending with the
// standard ```fleet-result``` block.
//
// If no hook is configured, this falls back to the queue behaviour (park + ask a
// human), so a `gui` agent is never a hard failure. GUI automation is inherently
// fragile and single-stream per device — see ARCHITECTURE.md.
//
// agent.gui: { hook: "path\\to\\automate-glm.ps1", shell?: true, timeoutMin?: 20 }
import { spawnSync } from 'node:child_process'
import { detectRateLimit, parseTokens } from '../invoke.mjs'
import { runQueue } from './queue.mjs'

export function runGui(cfg, agent, promptText, cwd, task) {
  const hook = agent.gui?.hook
  if (!hook) return runQueue(cfg, agent, promptText, cwd, task) // graceful fallback

  const res = spawnSync(hook, agent.gui?.args || [], {
    cwd,
    input: promptText,
    encoding: 'utf8',
    shell: agent.gui?.shell ?? true,
    timeout: (agent.gui?.timeoutMin ?? 20) * 60_000,
    maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env },
  })
  const out = `${res.stdout || ''}\n${res.stderr || ''}`
  return {
    kind: 'result',
    configured: true,
    stdout: res.stdout || '',
    code: res.status,
    error: res.error ? res.error.message : null,
    tokens: parseTokens(out),
    rateLimited: detectRateLimit(out),
  }
}
