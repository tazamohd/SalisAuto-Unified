# 02a - Feasibility: Coding Agents and LLM APIs

Research date: 2026-12-05. Method: primary docs fetched this session (code.claude.com, platform.claude.com, developers.openai.com / learn.chatgpt.com, docs.z.ai, jules.google, docs.github.com, opencode.ai, geminicli.com, kimi.com/code, cursor.com, official GitHub repos) plus web search to locate primary pages. Anything not confirmed on a primary page is marked **unverified**. Nothing here is a claim that an adapter exists; it is a statement of what the provider surface permits.

## 1. Summary

- **Claude Code is the only Tier A target with fully documented, first-party surfaces for every capability**: transcript JSONL on disk, `--resume <id|name|path>`, `claude -p` with `--output-format stream-json`, 30+ hook events (HTTP hooks included), OpenTelemetry metrics and events with cost/tokens, and the Agent SDK.
- **Codex CLI, OpenCode, Kimi Code CLI, Qwen Code, Hermes Agent, Gemini CLI, Cline CLI** all have local session storage, a headless mode and a resume flag. They are realistic Tier A or B, with per-tool caveats (see matrix).
- **Cloud agents** (Jules, Cursor Cloud Agents, GitHub Copilot cloud agent) are Tier B: start and poll via REST, no native resume of an arbitrary session, history only via their own activity/task endpoints. All three APIs are alpha/beta/public preview and can change.
- **GLM / Z.ai, DeepSeek and Moonshot API are model providers, not agents.** They are consumed through Claude Code (Anthropic-compatible endpoint), OpenCode, Cline etc. The Mission Control adapter for them is "run an agent harness against that endpoint", not a separate runtime. Cost data comes from the harness, not from a provider usage API (none verified for GLM/DeepSeek/Moonshot).
- **Not feasible as automation**: Replit Agent (no documented agent API; MCP server only), Windsurf Cascade (hooks write local transcripts, but no start/resume API).
- **ToS hard rule (Anthropic)**: automation or products built on the Agent SDK must use an API key (Console or cloud provider), not Pro/Max OAuth credentials. Using subscription OAuth tokens in another tool, including the Agent SDK, is stated to violate the Consumer Terms. Mission Control must never route subscription OAuth through its own harness.
- Transcript formats are **explicitly internal and unstable** for Claude Code (docs say parsing may break on any release). Adapters must be version-tolerant and prefer hooks / stream-json / OTel over raw file parsing for live data.

## 2. Matrix

Legend: R = read history, L = live, Res = native resume, S = start/assign programmatically, C = cost/token data. "Y" = documented on a primary source; "Y*" = documented but alpha/beta/preview; "U" = unverified; "N" = not available / not documented.

| Provider | Access paths | R (where/format) | L | Res (mechanism) | S | C | Auth type | ToS / automation notes | Tier |
|---|---|---|---|---|---|---|---|---|---|
| Claude Code | CLI headless, local files, hooks, OTel, Agent SDK | Y: `~/.claude/projects/<proj>/<session-id>.jsonl` (format internal) | Y: hooks (cmd/http), `stream-json`, OTel logs | Y: `--resume <id\|name\|path.jsonl>`, `--continue`, `--fork-session` | Y: `claude -p`, SDK | Y: `total_cost_usd` in json result, OTel `cost.usage`/`api_request` | Subscription OAuth (interactive) or API key | Automation/SDK products must use API key; OAuth reuse in other tools prohibited | **A** |
| Claude API (Messages) | REST | N (stateless; no server-side history) | Y: SSE streaming | N (client replays messages) | Y | Y: `usage` per response; Admin Usage and Cost API (`/v1/organizations/usage_report/messages`, `/cost_report`); newer Usage and Cost Analytics API recommended | API key; Admin API key (Console org) for reporting | Admin API not available on Team plan / individual accounts | **B** (as model backend, cost source) |
| OpenAI Codex CLI | CLI headless, local files, config notify (U), app-server (experimental) | Y*: rollout JSONL under `~/.codex/sessions/...` (path/compression format conflicting in sources: **U**) | Y: `codex exec --json` JSONL events (schema not in page read: **U**) | Y: `codex resume <id\|--last\|--all>`, `codex exec resume`, `codex fork` | Y: `codex exec`, `codex cloud exec --env` (experimental) | U (token events likely in JSONL; not confirmed) | ChatGPT plan sign-in or API key | Apache-2.0 CLI; plan-credential automation terms **U** | **A** (CLI) / B (cloud) |
| Codex cloud | CLI `codex cloud`, web | Partial: `codex cloud list --json`, `codex apply <id>` | U | N | Y*: `codex cloud exec` (experimental) | U | ChatGPT plan | - | **B** |
| OpenAI API | REST | N | Y: streaming | N | Y | Y: Admin `usage/completions`, `costs` etc., `Authorization: Bearer $OPENAI_ADMIN_KEY` | API key; Admin key for usage | - | **B** (cost source only) |
| GLM / Z.ai | API; coding plan used via third-party agents | N (no agent of its own verified) | via harness | via harness | via harness | Plan quota only; per-call cost via harness; provider usage API **U** | API key (coding plan) | Plan quota restricted to coding tools Z.ai designates (Claude Code, Kilo Code, etc.); custom automation **U** | **C/D** (harness-based; see section) |
| Kimi / Moonshot | API (OpenAI + Anthropic compatible, `api.moonshot.ai/v1`); Kimi Code CLI | Y: `$KIMI_CODE_HOME/sessions/` (default `~/.kimi-code/sessions/`), `state.json` + `agents/*/wire.jsonl` | Y: `--wire` protocol, ACP | Y: `kimi --continue`, `kimi --session <id>`, `-r` | Y: `kimi -p` / `--print` (implies yolo) | U (billing API not verified) | Login (OAuth) / API key | Old `kimi-cli` repo archived, replaced by Kimi Code CLI; plan ToS **U** | **A** (Kimi Code CLI), API itself B |
| Hermes Agent (Nous) | CLI, local SQLite, gateway, MCP | Y: `~/.hermes/state.db` (SQLite, FTS5); `hermes sessions export` JSONL/md/html/trace | U (no stream API verified) | Y: `hermes -c`, `hermes -r <id\|title\|latest>` | Y: `hermes chat --oneshot -q`, `hermes -z` | Y: token counts in DB, cost filters in export | Per configured provider | MIT license. It is a self-hosted agent, not a model | **B** (A if a live channel is verified) |
| Gemini CLI | CLI headless, local files, OTel | Y: `~/.gemini/tmp/<project_hash>/chats/` | Y: `gemini -p --output-format stream-json`, OTel | Y: `gemini --resume` / `-r` (latest, index or UUID), `/resume` | Y: `gemini -p` | Y: OTel metrics (`gemini_cli.*`); token detail **U** | Google OAuth, Gemini API key, Vertex | README read says no free tier / Google AI plans; free individual access moved to Antigravity CLI on 2026-06-18. Apache-2.0 | **A** (key/Vertex auth) |
| Google Jules | REST (`jules.googleapis.com/v1alpha`) | Y*: `GET /sessions`, `/sessions/{id}/activities` | Poll only (no stream verified) | N (can `:sendMessage` into a session = continue) | Y*: `POST /sessions` | N | API key (`X-Goog-Api-Key`, up to 3) | Alpha, may change; requires Jules GitHub app | **B** |
| DeepSeek API | REST, OpenAI + Anthropic format | N | Y: stream | N | Y | `usage` in responses (**U** not on page read); no usage/cost API verified | API key | Usable as Claude Code backend per docs (`https://api.deepseek.com/anthropic`) | **D** as agent; model backend only |
| Qwen Code | CLI headless, daemon (`qwen serve`, HTTP+SSE), hooks | Y: session storage path **U**; `/resume` browse | Y: SSE via `qwen serve`; hooks | Y: `/resume`; reconnect to active daemon sessions | Y: `qwen -p`, SDKs (TS/Py/Java) | U (telemetry not described on page read) | `/auth`: Qwen plan or API keys | Apache-2.0; fork of Gemini CLI v0.8.2, now independent. Set `QWEN_SERVER_TOKEN` + `--require-auth` for serve | **A** (via `serve`) / B |
| OpenCode | CLI headless, HTTP server, export/import | Y: `opencode export [sessionID]` (`--sanitize`), server `GET /api/session`, `.../message`; disk path **U** | Y: server events/log with `follow=true` (SSE specifics partly verified) | Y: `--continue`, `--session <id>`, `--fork` | Y: `opencode run`, server `POST /api/session` and `/prompt` | U (per-message tokens likely; not confirmed) | Server pairing code/token; per-provider keys | OpenAPI 3.1 spec at `/docs/openapi.json` (205 operations per docs) | **A** |
| Cursor | Cloud Agents API (REST), IDE | Partial: agent/run objects via API; local IDE logs **U** | U (webhooks listed as v0-only, "coming soon" for v1) | Follow-up: `POST /v0/agents/{id}/followup` | Y*: `POST https://api.cursor.com/v1/agents` (v1 public beta; v0 legacy) | U | API key (Basic/Bearer); one forum report says POST needs agent-specific key (**unverified**) | Beta; pricing for usage **U**. A docs URL redirected to an unrelated host, so only search-result summaries of the v1/v0 pages were used | **B** |
| Windsurf (Devin Desktop) | Local hooks only | Y: hook `post_cascade_response_with_transcript` writes JSONL (path reported as `~/.windsurf/transcripts/{trajectory_id}.jsonl`; **partly U**) | Hooks (event list not fully verified) | N | N | N | n/a | Docs moved to Devin Desktop; not an automation API | **C** |
| Cline / Roo Code | Local files; Cline CLI/SDK | Y: `.../globalStorage/saoudrizwan.claude-dev/tasks/<id>/{api_conversation_history.json, ui_messages.json, task_metadata.json}`; Roo uses `rooveterinaryinc.roo-cline` | Cline CLI `--json` headless; file tail otherwise | U (resume inside UI only) | Y for Cline CLI (headless, piped); Roo **U** | Partial (usage in ui_messages; **U**) | Per-provider keys | Cline: Apache-2.0. Roo Code archived 2026-05-15 per one blog only (**unverified**) | **C** (Cline CLI possibly B) |
| Aider | CLI, local files, git | Y: `.aider.chat.history.md`, optional `--llm-history-file`, git commits | File tail / stdout | Partial: `--restore-chat-history` (flag per option docs seen in search; **U** on current semantics) | Y: command line / Python scripting (page not read; `--message` **U**) | Y*: token/cost printed; analytics log flag **U** | Per-provider keys | Apache-2.0 | **B/C** |
| Replit Agent | MCP server; Enterprise Admin API (beta) | N | N | N | No documented agent REST API (MCP "prompt to deployed app" only; **partly U**) | N | `rpl_` admin key (admin API) | Community requests for programmatic API still open | **D** |
| GitHub Copilot cloud agent | REST `agent-tasks` (public preview), PR, web | Y*: list/get task (fields incl. `state`, `session_count`, `artifacts`); session log endpoint **U** | Poll task state | N (cloud sandbox sessions "can be resumed across clients" in UI only) | Y*: start task via REST (May 2026 changelog) | N | PAT (classic/fine-grained) or OAuth | Public preview; GitHub App token support was "coming soon". Business/Enterprise first, Pro/Pro+/Max per June 2026 changelog (**U** current) | **B** |

## 3. Per-provider detail

### Claude Code
- **Read**: `~/.claude/projects/<project>/<session-id>.jsonl`; `<project>` = working dir with non-alphanumerics replaced by `-` (hashed if > 200 chars). Relocatable via `CLAUDE_CONFIG_DIR`, `CLAUDE_CODE_PROJECT_DIR_NAME`. Default 30-day retention (`cleanupPeriodDays`) means Mission Control must copy transcripts out, not rely on them staying. Docs state the entry format is internal and changes between versions.
- **Live**: hooks send `session_id`, `transcript_path`, `cwd`, `permission_mode`, `prompt_id`, `agent_id`. Events include `SessionStart`, `SessionEnd`, `UserPromptSubmit`, `Stop`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `SubagentStart/Stop`, `TaskCreated/Completed`, `PreCompact/PostCompact`, `Notification`, and more. Hook types: `command`, `http` (POSTs JSON), `mcp_tool`, `prompt`, `agent`. `"async": true` keeps observation non-blocking. Caveat: `transcript_path` is written asynchronously and may lag; use `last_assistant_message` on `Stop`.
- **Stream**: `claude -p --output-format stream-json --verbose --include-partial-messages`; `system/init`, `system/api_retry`, `permission_denied`, `result` messages.
- **OTel**: `CLAUDE_CODE_ENABLE_TELEMETRY=1` + `OTEL_*`. Metrics `claude_code.token.usage`, `claude_code.cost.usage`, `session.count`; events `user_prompt`, `api_request` (with `cost_usd`, token counts), `tool_result`, `tool_decision`, `api_error`. Correlation by `session.id`, `prompt.id`, `tool_use_id`. Prompt/tool content is redacted unless `OTEL_LOG_*` flags are set.
- **Resume**: `--resume <session-id|name|absolute .jsonl path>`, `--continue`, `--fork-session`; works with `-p`. Resumed run reports cumulative cost. Two concurrent resumes of one session corrupt the transcript; use `--fork-session`. Sessions created via `-p`/SDK are hidden from the picker but resumable by ID. Flags like `--mcp-config`, `--allowedTools`, `--add-dir` are not restored and must be re-passed.
- **Start**: `claude -p "<task>" [--allowedTools ...] [--permission-mode ...] [--max-budget-usd ...] [--bare]`; `--bare` skips hooks and is therefore incompatible with hook-based observation. Exit code 143 on SIGTERM leaves the turn unfinished.
- **Cost**: `total_cost_usd` is a client-side estimate and may differ from the bill. Reconcile with the Admin API.
- **Auth/ToS**: see summary. API key for any automated/product use.
- Sources: https://code.claude.com/docs/en/headless , https://code.claude.com/docs/en/sessions.md , https://code.claude.com/docs/en/hooks , https://code.claude.com/docs/en/monitoring-usage , https://code.claude.com/docs/en/legal-and-compliance.md

### Claude API (Messages, usage/cost)
- Stateless Messages API: no execution history is stored server-side; Mission Control must record requests/responses itself (proxy or SDK wrapper). Streaming via SSE. (Messages API semantics are well known; not re-fetched this session.)
- Reporting: legacy Usage and Cost API `GET /v1/organizations/usage_report/messages` (buckets 1m/1h/1d; group by model, workspace, API key, service tier, speed, inference_geo) and `GET /v1/organizations/cost_report` (daily only, USD). Requires Admin API credentials; not available on Team plan or individual Console accounts. Data lags ~30 minutes. Priority Tier cost is not in the cost endpoint. Anthropic recommends the newer Usage and Cost Analytics API for new integrations (`products[]=claude_code&group_by[]=actor` for per-user Claude Code cost). A Claude Code Analytics API also exists (page not read: **U** on fields).
- Sources: https://platform.claude.com/docs/en/build-with-claude/usage-cost-api (served from manage-claude/usage-cost-api)

### OpenAI Codex (CLI and cloud)
- `codex exec` (alias `e`): `--json` (newline-delimited events), `--output-last-message`, `--output-schema`, `--ephemeral` (no rollout file), `--worktree`. `codex exec resume <id|name> [--last] [--all]`, `codex exec fork`, interactive `codex resume` / `codex fork`.
- Storage: search results point at `~/.codex/sessions/YYYY/MM/DD/rollout-<id>.jsonl`; one community source claims `.jsonl.zst`. **Unverified which is current**; adapter must detect both and tolerate moves (resume reads the ID inside the file).
- `codex app-server` (experimental; stdio / WebSocket / Unix socket) could be a richer live channel; protocol not read: **U**.
- `codex cloud exec --env <ENV> [--attempts 1-4]`, `codex cloud list --json`, `codex apply <TASK_ID>`: experimental.
- `notify` config key exists in `~/.codex/config.toml`; behavior **U**.
- Auth: ChatGPT plan or API key. License Apache-2.0 for CLI.
- Sources: https://github.com/openai/codex , https://learn.chatgpt.com/docs/developer-commands?surface=cli , https://developers.openai.com/codex/config-advanced.md (via search)

### OpenAI API
- Messages-equivalent (Responses/Chat) is stateless from our standpoint. Reporting: `GET /organization/usage/{completions,embeddings,audio_speeches,audio_transcriptions,code_interpreter_sessions,...}` and `GET /organization/costs` (1d only), with `Authorization: Bearer $OPENAI_ADMIN_KEY`; group by project, user, API key, model, service tier.
- Source: https://developers.openai.com/api/reference/resources/organization/subresources/audit_logs/subresources/usage

### GLM / Z.ai
- Z.ai sells a Coding Plan (Lite/Pro/Max with 5-hour and weekly credit limits; models GLM-5.4, GLM-5.3, GLM-5.3-Flash per the overview page) used inside third-party agents: ZCode, Claude Code, Codex, OpenCode, AutoClaw, OpenClaw, Cline (20+ tools).
- FAQ endpoints (from search results, not primary fetch): Anthropic-style `https://api.z.ai/api/anthropic` for Claude Code and Goose; OpenAI-style coding path `https://api.z.ai/api/coding/paas/v4` for others. The FAQ is the reference where sources conflict.
- Subscription terms (search excerpt): quota may only be used in coding tools designated or recognized by Z.ai. **Do not point Mission Control's own harness at the coding-plan quota** unless Z.ai confirms; use pay-as-you-go API for custom automation. Explicit automation policy **unverified** (usage-policy page returned partially).
- No Z.ai-native agent, session store or usage API verified. Adapter = "Claude Code (or OpenCode) with `ANTHROPIC_BASE_URL` set", inheriting Claude Code observability. Caveat: prompts and file contents go to Z.ai servers.
- Sources: https://docs.z.ai/devpack/overview , https://docs.z.ai/devpack/faq , https://docs.z.ai/legal-agreement/subscription-terms

### Kimi / Moonshot
- API: OpenAI- and Anthropic-compatible, `https://api.moonshot.ai/v1`, key in `MOONSHOT_API_KEY`; docs recommend model use with Kimi Code, Codex, Claude Code. No usage/billing endpoint verified.
- Agent: the original `MoonshotAI/kimi-cli` repo is archived (read-only) and replaced by **Kimi Code CLI**. Per Kimi Code docs (search results): sessions under `$KIMI_CODE_HOME/sessions/` (default `~/.kimi-code/sessions/`) grouped by working directory, `state.json` and `agents/*/wire.jsonl`; resume with `kimi --continue`, `kimi --session <id>` (`-r/--resume` aliases); `kimi --print` / `-p` non-interactive and implies `--yolo`; `--wire` exposes a protocol for external programs; ACP via `kimi acp` (from the archived repo page). Legacy `~/.kimi/` data is migrated, not modified. Docs warn manual edits to sessions can make them unrecoverable. Changelog notes a fixed bug where print mode lost session records on error/termination: pin a version and test.
- ToS for automating a Kimi Code membership: **unverified**.
- Sources: https://github.com/MoonshotAI/kimi-cli , https://www.kimi.com/code/docs/en/kimi-code-cli/guides/sessions , https://www.kimi.com/code/docs/en/kimi-code-cli/reference/kimi-command , https://www.kimi.com/code/docs/en/kimi-code-cli/customization/wire-protocol.html , https://platform.kimi.ai/docs/overview

### Hermes Agent (Nous Research)
- Verified: an open-source (MIT) self-improving autonomous agent from Nous Research, not a model API. Runs on local/Docker/SSH/Daytona/Modal/Vercel Sandbox backends; messaging gateway for 20+ platforms; cron; subagents; MCP and skills.
- Sessions in SQLite `~/.hermes/state.db` (FTS5): metadata, full messages with tool calls/results, token counts, timestamps. Resume `hermes -c` / `hermes -r <id|title|latest>`. Export `hermes sessions export <file>` (jsonl default; md, html, trace; `--redact`). One-shot: `hermes chat --oneshot -q`, `hermes -z`. Session IDs `YYYYMMDD_HHMMSS_<hex>`. API-server mode exists (sessions tagged `api-server`) but how to run it was not on the page read: **U**; shared operator access does not add OpenAI-compatible continuation of local sessions.
- Cost: token counts stored; `sessions export` has date/cost filters.
- Sources: https://hermes-agent.nousresearch.com/docs/ , https://hermes-agent.nousresearch.com/docs/user-guide/sessions

### Google Gemini CLI
- Headless `gemini -p`, `--output-format json|stream-json`. Sessions auto-saved in `~/.gemini/tmp/<project_hash>/chats/` (30-day default cleanup per a mirror: **U**); resume `gemini --resume`/`-r` (latest, index or UUID), `/resume` browser. Older `/chat save|resume <tag>` retained as alias. Built-in OpenTelemetry (logs/metrics/traces) via `.gemini/settings.json`; session count metric `gemini_cli.session.count`. ACP and hooks not confirmed on the page read.
- Auth: Google OAuth, Gemini API key, Vertex AI. The repo page states no free tier or Google AI plans for Gemini CLI, with free individual access moved to Antigravity CLI on 2026-06-18. Treat Antigravity CLI as **unverified/out of scope** until researched. Apache-2.0.
- Sources: https://github.com/google-gemini/gemini-cli , https://geminicli.com/docs/cli/session-management/ , https://www.geminicli.com/docs/cli/telemetry

### Google Jules
- REST alpha `https://jules.googleapis.com/v1alpha`; `X-Goog-Api-Key` (up to 3 keys from Jules settings). Resources: Source (needs the Jules GitHub app), Session, Activity. Endpoints: `GET /sources`, `POST /sessions` (prompt, source context, `automationMode` e.g. `AUTO_CREATE_PR`, `requirePlanApproval`, `title`), `GET /sessions`, `POST /sessions/{id}:approvePlan`, `GET /sessions/{id}/activities`, `POST /sessions/{id}:sendMessage` (empty response; read replies from activities). Poll for progress; no streaming or webhooks verified. No token/cost data.
- Source: https://jules.google/docs/api/reference/

### DeepSeek API
- Base URLs `https://api.deepseek.com` (OpenAI format) and `https://api.deepseek.com/anthropic` (Anthropic format); models `deepseek-flash`, `deepseek-v4-pro`. Docs say tools like Claude Code can use it as backend. No usage/balance/cost reporting API verified on the pages read (**U**; do not assume).
- Source: https://api-docs.deepseek.com/

### Qwen Code
- Apache-2.0, fork of Gemini CLI v0.8.2, independent since v0.1. `qwen -p` headless; SDKs (TypeScript, Python, Java); `qwen serve` daemon with HTTP + SSE and Web Shell (set `QWEN_SERVER_TOKEN`, `--require-auth` on shared hosts; default loopback has no bearer auth). Hooks on tool and session lifecycle. `/resume` and reconnecting to active daemon sessions. Storage path and telemetry **unverified** (not on page read).
- Source: https://github.com/QwenLM/qwen-code

### OpenCode
- Server API (OpenAPI 3.1, 205 operations): pairing flow (`POST /api/pair`, `GET /auth/connect/{code}`) yields a session token; sessions CRUD, fork, compact, diff; `POST /api/session/{id}/prompt` queues a message and returns immediately; wait endpoint and `session.execution.*` events; messages `GET .../message`; durable session log streamable with `follow=true`; experimental import/export. CLI: `opencode run --continue|--session <id> [--fork]`, `opencode export [sessionID] [--sanitize]`, import from file or share URL (syntax differs across doc versions). On-disk storage path **unverified**.
- Strongest non-Claude candidate because it offers a live, resumable, start-capable HTTP API.
- Sources: https://opencode.ai/docs/server/ , https://opencode.ai/docs/cli/commands.md

### Cursor
- Cloud Agents API: v1 (public beta) `POST https://api.cursor.com/v1/agents` creates a durable agent and enqueues its first run; v0 (legacy, still working) `POST /v0/agents`, `/v0/agents/{id}/followup`, and webhooks (v1 webhooks listed as coming soon). Basic or Bearer auth; keys from Dashboard or service account. Forum anecdote: POST needs an agent-specific key (unverified). Conversation retrieval, cost data and local IDE logs not verified. A fetch of the old docs URL redirected cross-host to an unrelated domain and was not followed.
- Sources: https://cursor.com/docs/cloud-agent/api/endpoints , https://cursor.com/docs/cloud-agent/api/v0 (via search summaries; page bodies not read)

### Windsurf (now Devin Desktop docs)
- Cascade hooks via `hooks.json` (system/user/workspace; user at `~/.codeium/windsurf/hooks.json`). `post_cascade_response_with_transcript` writes the full conversation to a local JSONL and passes the path (reported `~/.windsurf/transcripts/{trajectory_id}.jsonl`). Official docs warn transcripts contain sensitive code. No start/resume/cost API found. Passive import only.
- Sources: https://docs.windsurf.com/windsurf/cascade/hooks , https://docs.devin.ai/desktop/cascade/hooks.md

### Cline and Roo Code
- Cline (Apache-2.0): task folders under VS Code globalStorage `saoudrizwan.claude-dev/tasks/<id>/` with `api_conversation_history.json`, `ui_messages.json`, `task_metadata.json`, index `state/taskHistory.json`. Cline CLI (`npm i -g cline`) has headless mode, `--json`, piped input; SDK `@cline/sdk` with plugin lifecycle hooks (details not read).
- Roo Code: same two-file layout under `rooveterinaryinc.roo-cline`, plus per-task `history_item.json` (PR #11490, Feb 2026). One blog says the repo was archived 2026-05-15; **unverified**, check the repo before investing.
- Sources: https://github.com/cline/cline , https://docs.cline.bot/troubleshooting/task-history-recovery

### Aider
- Files: `.aider.chat.history.md` (default chat log), `--llm-history-file` for raw LLM traffic, `.aider.input.history`, git commits per change. Scriptable from CLI and Python (scripting page not read). Flags `--message`, `--yes`, `--restore-chat-history`, analytics log: not confirmed on pages read, check `aider --help` for the installed version.
- Sources: https://aider.chat/docs/faq.html , https://aider.chat/docs/config/options.html

### Replit Agent
- No documented agent REST API. Replit offers an MCP server and an Enterprise Admin API (beta) for governance; community requests for a programmatic "create app from prompt" API remain open. Treat as manual import / not feasible.
- Sources: https://docs.replit.com/platforms/mcp-server.md , https://replit.discourse.group/t/programmatic-create-app-from-prompt-api-agent-workspace/7895

### GitHub Copilot cloud agent
- Agent tasks REST API (public preview): start a cloud-agent task per repository, list tasks, get task by repo (fields incl. `state`, `session_count`, `artifacts`). PAT (classic/fine-grained) and OAuth; GitHub App installation tokens were "coming soon" at announcement. Session logs are visible in the UI; a log endpoint is **unverified**. GitHub Actions-based sessions: 28-day retention, 59-minute cap. Output is a PR, which Mission Control can track through the normal GitHub API.
- Sources: https://docs.github.com/en/rest/agent-tasks , https://github.blog/changelog/2026-05-13-start-copilot-cloud-agent-tasks-via-the-rest-api/ , https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent

## 4. Recommended adapter order

Assumption: user mainly runs Claude Code today, wants GLM/Kimi/Codex as fallbacks.

1. **Claude Code (Tier A).** Observe via async HTTP/command hooks + OTel; ingest transcripts from `~/.claude/projects` with a tolerant parser and copy them before retention deletes them; start via `claude -p --output-format stream-json` with an API key; recover via `--resume <id>` (and `--fork-session` for parallel recovery). Highest value, lowest risk.
2. **GLM and Kimi via the Claude Code adapter (config profile, not new code).** Support per-profile `ANTHROPIC_BASE_URL` / key for Z.ai and Moonshot/DeepSeek; get observability for free. Check Z.ai coding-plan terms before any unattended use; prefer pay-as-you-go keys.
3. **OpenAI Codex CLI (Tier A).** `codex exec --json` for live, rollout JSONL for history (detect `.jsonl` and `.zst`), `codex exec resume` for recovery. Validate event schema on a real install first.
4. **OpenCode (Tier A).** HTTP server gives live, start and resume in one API, and also covers many model providers (including GLM). Good generic fallback.
5. **Kimi Code CLI (Tier A) and Hermes Agent / Qwen Code (Tier A/B).** Kimi: `--print`/`--wire`, session folders. Qwen: `qwen serve` HTTP+SSE. Hermes: SQLite reader plus `--oneshot`.
6. **Gemini CLI (Tier A, API-key/Vertex only).** Straightforward but auth/availability changed in June 2026; confirm Antigravity CLI status first.
7. **Cloud agents (Tier B): GitHub Copilot cloud agent, Cursor Cloud Agents, Jules.** Poll-based; only after the core is stable since their APIs are alpha/beta/preview.
8. **Passive importers (Tier C): Cline CLI/task folders, Windsurf transcript hook, Aider history.** Read-only.
9. **Cost reconciliation module:** Claude Admin Usage/Cost API and OpenAI Admin usage/costs, to cross-check harness-reported estimates.
10. **Do not build:** Replit Agent (no API); Roo Code until archive status is verified.

## 5. Cross-cutting rules for Mission Control

- Never present a Tier C/D provider as controllable. UI must label capability per provider (read / live / resume / start) from this matrix.
- Treat on-disk transcript formats as unstable; store raw originals plus a normalized event record, and record the agent CLI version with each ingest.
- Prefer sanctioned channels (hooks, stream-json, OTel, server APIs) over file tailing for live data.
- Cost figures from harnesses are estimates; mark them as such and reconcile with provider billing APIs where available.
- Never store provider API keys in recorded transcripts; use hook/OTel redaction defaults and `--sanitize`/`--redact` options on export where offered.
- Re-verify every "U" item against a real install before building the corresponding feature.
