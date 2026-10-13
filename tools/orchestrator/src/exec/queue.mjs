// queue execution kind — human-assisted. For subscriptions that only exist as a
// desktop app or a website: the fleet can't run them, but it still does
// everything around them. It writes a ready-to-paste prompt to the task worktree,
// parks the task, and queues an instruction for the human. The person runs it in
// the app, then submits the result with `fleet submit <taskId>`.
import fs from 'node:fs'
import path from 'node:path'

export function runQueue(cfg, agent, promptText, cwd, task) {
  const promptFile = path.join(cwd, '.fleet-task-prompt.md')
  fs.writeFileSync(promptFile, promptText)
  const resultFile = path.join(cwd, '.fleet-task-result.md')
  return {
    kind: 'pending',
    parkStatus: 'awaiting_exec',
    note: `Paste the prompt from ${path.relative(cwd, promptFile)} into ${agent.label}. `
      + `When done, save its full answer to ${path.relative(cwd, resultFile)} (or pass --result), `
      + `then run: fleet submit ${task?.id || '<taskId>'}`,
    promptFile,
    resultFile,
  }
}
