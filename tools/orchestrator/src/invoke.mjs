// Shared subprocess invocation for any agent CLI (worker or reviewer). Keeps the
// command-template substitution, prompt delivery, and output heuristics in one
// place so runner.mjs and review.mjs behave identically.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

export function isConfigured(agent) {
  const cli = agent.cli || {}
  return !!cli.command && cli.command !== 'FILL_ME' && !(cli.argsTemplate || []).includes('FILL_ME')
}

export function invokeCli(agent, promptText, cwd, { timeoutMin } = {}) {
  const cli = agent.cli || {}
  if (!isConfigured(agent)) return { configured: false }

  let input
  let promptFile = null
  if (cli.promptDelivery === 'file') {
    promptFile = path.join(cwd, '.fleet-prompt.txt')
    fs.writeFileSync(promptFile, promptText)
  } else if (cli.promptDelivery === 'stdin') {
    input = promptText
  }
  const subst = (s) => s
    .replaceAll('{CWD}', cwd)
    .replaceAll('{MODEL}', agent.model || '')
    .replaceAll('{PROMPT}', promptText)
    .replaceAll('{PROMPT_FILE}', promptFile || '')
  const args = (cli.argsTemplate || []).map(subst)

  // On Windows, npm-installed CLIs are `.cmd`/`.ps1` shims, not `.exe`. Node's
  // spawnSync refuses to launch those without shell mode (it only resolves real
  // executables on PATH otherwise → ENOENT). shell:true makes cmd.exe resolve the
  // shim. Safe here because every agent delivers its prompt via stdin or a file —
  // args are only short flags, so there's no untrusted text on the command line.
  const res = spawnSync(cli.command, args, {
    cwd,
    input,
    encoding: 'utf8',
    env: { ...process.env },
    shell: process.platform === 'win32',
    timeout: (timeoutMin ?? Number(process.env.FLEET_TASK_TIMEOUT_MIN || 30)) * 60_000,
    maxBuffer: 64 * 1024 * 1024,
  })
  if (promptFile) { try { fs.unlinkSync(promptFile) } catch {} }
  // Always save a log of what the agent did, so a blocked/failed run is diagnosable.
  // This never contains API keys (only the agent's own stdout/stderr).
  try {
    const log = [
      `# fleet agent run log`,
      `agent: ${agent.id}  command: ${cli.command} ${args.join(' ')}`,
      `exit code: ${res.status}`,
      res.error ? `spawn error: ${res.error.message}` : '',
      `\n===== STDOUT =====\n${res.stdout || '(empty)'}`,
      `\n===== STDERR =====\n${res.stderr || '(empty)'}`,
    ].join('\n')
    fs.writeFileSync(path.join(cwd, '.fleet-last-output.log'), log)
  } catch {}
  return {
    configured: true,
    code: res.status,
    stdout: res.stdout || '',
    stderr: res.stderr || '',
    error: res.error ? res.error.message : null,
  }
}

export function detectRateLimit(text) {
  return /rate[\s_-]?limit|out of (codex|usage|quota)|quota exceeded|\b429\b|too many requests/i.test(text || '')
}

export function parseTokens(text) {
  const m = /([\d,]{3,})\s*tokens|tokens[:\s]+([\d,]{3,})/i.exec(text || '')
  if (!m) return null
  return Number((m[1] || m[2]).replace(/,/g, ''))
}
