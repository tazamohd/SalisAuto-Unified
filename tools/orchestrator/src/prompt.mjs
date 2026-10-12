// Builds the prompt handed to a worker CLI. Two rules drive the design:
//   1. Token thrift — reference files by PATH, never paste them. The worker reads
//      only what it needs. A short prompt also means a cheaper, faster run.
//   2. A strict result contract — the worker must end with a single fenced
//      ```fleet-result``` JSON block the runner parses. No parsing of prose.
import { loadConfig } from './config.mjs'

// The contract block the runner looks for. Documented once, referenced in prompt.
export const RESULT_FENCE = 'fleet-result'

export function buildWorkerPrompt(task, { permissionMode } = {}) {
  const cfg = loadConfig()
  const escalate = cfg.permissions.escalateOn.join(', ')
  const attended = permissionMode === 'attended'

  const files = task.files?.length ? task.files.map((f) => `  - ${f}`).join('\n') : '  (discover the files yourself)'
  const refs = task.contextRefs?.length ? task.contextRefs.map((f) => `  - ${f}`).join('\n') : '  (none)'
  const accept = task.acceptance?.length ? task.acceptance.map((a) => `  - ${a}`).join('\n') : '  - the change does what the title says'

  const custom = (task.customPrompt || '').trim()

  return `You are a coding agent in the SALIS AUTO fleet. Do exactly ONE task, minimally and correctly. Be brief; spend tokens on code, not commentary.

TASK ${task.id}: ${task.title}
${task.description ? `\n${task.description}\n` : ''}${custom ? `\nCUSTOM INSTRUCTIONS FROM THE OPERATOR — follow these exactly:\n${custom}\n` : ''}
Files you will likely touch:
${files}

Read-only context (open ONLY if needed — do not paste these back):
${refs}

Acceptance criteria (a reviewer will check these):
${accept}

HARD RULES:
  - Make the smallest change that satisfies the acceptance criteria. Do not refactor unrelated code.
  - Do NOT run git commit, git push, or change branches. The review gate commits and pushes after approval.
  - Do NOT add dependencies, run migrations, touch secrets, or delete data without escalating.
  - Follow the repo's existing conventions (read a neighbouring file first).
  - Keep edits inside this worktree only.

WHEN YOU CANNOT DECIDE (${escalate}):
  ${attended
    ? 'STOP and emit a needs_human result (below). Do not guess. A human will answer before you continue.'
    : 'If the choice is safe and reversible, pick the obvious option and note it. If it is risky or ambiguous, emit a needs_human result (below) instead of guessing.'}

FINISH by printing exactly one fenced block, nothing after it:

\`\`\`${RESULT_FENCE}
{"outcome":"done|blocked|needs_human","summary":"<=200 chars","files":["path", "..."],"questions":[{"kind":"question|permission|blocker","text":"..."}]}
\`\`\`
`
}

export function buildReviewerPrompt(task, diff) {
  return `You are a senior reviewer in the SALIS AUTO fleet. Review the diff for task ${task.id} like an owner: correctness, security, behavioral regressions, missing tests. Style only if it hides a bug.

TASK ${task.id}: ${task.title}

Acceptance criteria the change must meet:
${(task.acceptance || []).map((a) => `  - ${a}`).join('\n') || '  - the change does what the title says'}

DIFF:
${diff}

Decide one verdict. Finish by printing exactly one fenced block, nothing after it:

\`\`\`${RESULT_FENCE}
{"verdict":"approve|changes_requested","notes":["<=160 chars each"],"severity":"none|low|medium|high"}
\`\`\`
`
}

// Pull the single fleet-result JSON block out of a CLI's stdout.
export function parseResult(stdout) {
  const re = new RegExp('```' + RESULT_FENCE + '\\s*([\\s\\S]*?)```', 'g')
  let match, last = null
  while ((match = re.exec(stdout)) !== null) last = match[1]
  if (!last) return null
  try { return JSON.parse(last.trim()) } catch { return null }
}
