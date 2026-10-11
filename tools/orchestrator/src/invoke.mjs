// Shared subprocess invocation for any agent CLI (worker or reviewer). Keeps the
// command-template substitution, prompt delivery, and output heuristics in one
// place so runner.mjs and review.mjs behave identically.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync, execFileSync } from 'node:child_process'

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

  // Windows command resolution. A real `.exe` (claude, opencode, hermes) is run
  // DIRECTLY (shell:false) so its args pass verbatim — critical for arg-delivered
  // multi-line prompts, which shell mode would mangle. A `.cmd`/`.ps1` shim
  // (npm global bins like gemini) can't be spawned without shell, so for those we
  // enable shell — safe because shim-based agents deliver their prompt via stdin,
  // keeping multi-line text off the command line.
  let command = cli.command
  let extraArgs = []
  let useShell = false
  if (process.platform === 'win32') {
    try {
      const found = execFileSync('where', [cli.command], { encoding: 'utf8' })
        .split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
      const exe = found.find((p) => /\.exe$/i.test(p))
      const shim = found.find((p) => /\.cmd$/i.test(p))
      if (exe) {
        command = exe // real exe: args pass verbatim (multi-line safe)
      } else if (shim) {
        // npm .cmd shim: find the JS entry it wraps and run it via node directly,
        // so arg-delivered multi-line prompts pass verbatim (shell mode mangles
        // them). Falls back to shell if the shim can't be parsed.
        let js = null
        try {
          const txt = fs.readFileSync(shim, 'utf8')
          const m = txt.match(/%[~]?dp0%?[\\/]?([^"\s]*\.js)/i) || txt.match(/"([^"]*\.js)"/i)
          if (m) {
            const rel = m[1].replace(/^[\\/]+/, '')
            const cand = path.isAbsolute(rel) ? rel : path.join(path.dirname(shim), rel)
            if (fs.existsSync(cand)) js = cand
          }
        } catch {}
        if (js) { command = process.execPath; extraArgs = [js] } // node <script> ...
        else { command = shim; useShell = true }
      } else if (found.length) {
        useShell = true
      }
    } catch { useShell = true } // `where` failed — fall back to shell
  }
  const res = spawnSync(command, [...extraArgs, ...args], {
    cwd,
    input,
    encoding: 'utf8',
    env: { ...process.env },
    shell: useShell,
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
