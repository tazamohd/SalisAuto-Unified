# SALIS AUTO coding-tool setup

Verified on 2026-10-06. No application source or release gates changed.

## Applied settings

- OpenCode default: zai-coding-plan/glm-5.3. Small model: glm-5.3-flash. Automatic sharing disabled. Existing local Ollama provider preserved.
- Copilot CLI: Auto model, efficiency routing, default context tier. Launcher sets a 30 AI-credit session limit; this is not a strict billing cap because a single model call can exceed it.
- VS Code: AI features enabled; Smart Commit disabled; sync confirmation enabled. Bundled Copilot directory found.
- Antigravity IDE: persistent language server disabled; Smart Commit disabled; sync confirmation enabled. Agent model, review policy, sandbox policy, and account quota have not been changed or verified.
- Existing user configurations backed up alongside each file with suffix before-cost-routing-TIMESTAMP.

## Launch a tool in its assigned worktree

Use a separate worktree for each writing agent. The launcher checks for a linked worktree and rejects the shared checkout. It is an entry check, not an operating-system sandbox or a replacement for file ownership.

```powershell
$launcher = 'C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified\motaz\start-coding-agent.ps1'
pwsh -File $launcher -Tool GLM -Worktree 'C:\path\to\assigned-worktree'
pwsh -File $launcher -Tool Copilot -Worktree 'C:\path\to\assigned-worktree'
pwsh -File $launcher -Tool Codex -Worktree 'C:\path\to\assigned-worktree'
pwsh -File $launcher -Tool VSCode -Worktree 'C:\path\to\assigned-worktree'
pwsh -File $launcher -Tool Antigravity -Worktree 'C:\path\to\assigned-worktree'
```

## Work allocation

Copilot: bounded implementation and regression tests. GLM: repository investigation, logs, evidence and docs. Codex: conductor and independent review. Antigravity: frontend/browser work using a verified Gemini model and separate worktree. Claude: security and migration decisions, difficult defects, final diff review. These are recommended assignments, not claims about comparative model quality or measured savings.

Run long validation commands directly, store redacted logs, and send agents only failures and evidence paths. Do not repeatedly paste full suite output or the whole repository. Start with one writing agent and one reviewer; do not share the database-reset test target between simultaneous suites.

## Remaining account/UI checks

- GitHub account authentication and Copilot inference succeeded. GitHub account plan reports Pro; this is not proof of the Copilot plan. Check the Copilot billing/usage page for exact allowances and overage controls. The copilot_seat REST probe returned 404 and cannot establish entitlement.
- Antigravity: choose an available Gemini model for routine work. On Windows use Request Review or a verified Proceed in Sandbox policy, retain workspace access boundaries, and review artifacts. These controls are not exposed by the inspected extension settings schema; do not invent JSON keys.
- Docker Sandboxes v0.47.0 installed through winget; installer hash verified. CLI version and supported agents verified. Sandbox listing returns not signed in to Docker. Finish `sbx login` interactively; local hypervisor readiness and an actual sandbox run remain unverified. Docker Desktop and PostgreSQL at localhost:55432 were reachable. The old docker sandbox command is removed in the installed Docker version.
- Command Code name is unresolved; both Codex CLI 0.160.0 and Claude Code 2.1.287 are installed. No Claude account/provider settings were changed.

## Smoke evidence

- GLM flash: GLM_READY, exit 0, tool use denied, provider-reported cost 0.
- Saved GLM default: GLM_DEFAULT_READY, exit 0, tool use denied, provider-reported cost 0. Zero reported API cost does not mean the subscription has no quota consumption.
- Copilot: COPILOT_READY, exit 0, reported 0.03 AI credits. Tools were disabled for the smoke test.
- Launcher: rejected shared checkout; accepted isolated sprint-a-qa-wt at e1b6f988959087441bd15ecd7f13c3a4efb56bea using CheckOnly.

Release remains NOT CERTIFIABLE pending the existing reconciliation and certification tasks.

## Docker sandbox launch after sign-in

Open a new terminal so the installed sbx PATH entry is loaded, then run `sbx login`. Sandbox provider authentication may require its own setup; host smoke results do not prove sandbox credentials are available. Do not copy all host configuration or .env files into a sandbox.

```powershell
pwsh -File $launcher -Tool SandboxCopilot -Worktree 'C:\path\to\assigned-worktree'
pwsh -File $launcher -Tool SandboxGLM -Worktree 'C:\path\to\assigned-worktree'
```

These commands use local sandboxes, not billable cloud sandbox launches. Only the assigned worktree is explicitly shared. A linked worktree contains a reference to the shared Git directory; verify Git availability inside the sandbox before assigning Git-dependent work, or use an isolated standalone clone. Do not mount the shared checkout to work around it.
