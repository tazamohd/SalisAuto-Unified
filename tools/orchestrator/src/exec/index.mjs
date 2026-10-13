// Execution-adapter factory. Mirrors the store layer: an agent is run through one
// of four execution kinds, chosen by `agent.exec.kind` (falling back to the
// global `execution.defaultKind` in orchestrator.config.json):
//
//   cli   — spawn a terminal CLI harness (optionally with per-agent env overrides,
//           e.g. ANTHROPIC_BASE_URL to route a harness at GLM/MiniMax = "API lane").
//   api   — call a provider's HTTP endpoint directly (returns TEXT only; good for
//           reviewers/planners, not for file-editing coding tasks on its own).
//   queue — human-assisted: write the prompt to an outbox, park the task, let a
//           person run it in the desktop/web app and submit the result back.
//   gui   — drive a desktop/web app via a user-provided automation hook; if no
//           hook is set, falls back to the queue behaviour.
//
// Every adapter returns ONE of:
//   { kind:'result', configured, stdout, code, tokens, rateLimited }   (synchronous)
//   { kind:'pending', note }                                           (queue/gui)
//   { kind:'unconfigured', reason }
import { runCli } from './cli.mjs'
import { runApi } from './api.mjs'
import { runQueue } from './queue.mjs'
import { runGui } from './gui.mjs'

export function execKind(cfg, agent) {
  return agent.exec?.kind || cfg.execution?.defaultKind || 'cli'
}

export async function runExec(cfg, agent, promptText, cwd, task) {
  const kind = execKind(cfg, agent)
  switch (kind) {
    case 'cli': return runCli(agent, promptText, cwd)
    case 'api': return runApi(agent, promptText, cwd)
    case 'queue': return runQueue(cfg, agent, promptText, cwd, task)
    case 'gui': return runGui(cfg, agent, promptText, cwd, task)
    default: return { kind: 'unconfigured', reason: `unknown exec kind "${kind}"` }
  }
}
