# Active MVP Conductor and Budget Watch

Created 2026-10-06. Codex is the single scheduler; Claude receives bounded specialist reviews. Neither can certify its own work, invent quota data, or bypass the user's integration approval rules.

## What is active

- Codex thread heartbeat: SALIS MVP Conductor and Budget Watch, every six hours.
- Local deterministic monitor: mvp-conductor.ps1.
- Structured task board: conductor-state/state.json, 54 planned product tasks with owners/dependencies.
- Capability/module catalog and evidence hashes: conductor-state/snapshot.json.
- Event log: conductor-state/events.jsonl; unchanged observations produce no new change event.
- Usage-receipt ingestion and per-capability/provider token, credit and cost aggregation.

This is automated observation and assignment planning. Automatic source-writing worker dispatch is disabled until device, worktree/file ownership, provider and budget preflight are complete. No Claude process or other worker was launched by this setup. Ruflo routing/claims can support later dispatch but are not filesystem or account spending controls themselves.

## Budget rules

- Under 70% used: normal routing only when quota evidence and execution preflight are valid.
- 70-84% used: limit that provider to coordination or specialist review; prefer verified lower-cost workers for implementation.
- 85% or more used: stop new model work on that provider.
- Unknown/stale quota: no unattended dispatch; do not interpret as zero usage.
- Quota observations expire after six hours. A new observation must reference new evidence; never refresh the timestamp of an old screenshot/report to make it appear current.
- Codex weekly usage was tool-verified at 71% during setup. Claude 75% is user-reported, not independently account-verified.
- Provider subscriptions do not share a universal token pool. Token counts, AI credits, dollars and request quotas are separate units and must not be added as equivalent values.
- Limits apply to this coordinator's routing. They cannot cap unrelated IDE sessions, account-wide activity, external subscriptions or a model call already in flight.
- Codex heartbeat itself uses the signed-in Codex allowance. Six-hour scheduling limits polling overhead but does not make monitoring free.

## Usage receipts

Workers should export real usage statistics and give each run one primary capability/module for attribution. Store only redacted metadata, not prompts, keys or raw .env output. Missing usage stays null; it is not zero. Do not sum capability totals when the same registry module belongs to several capabilities without resolving shared attribution.

```json
{
  "provider": "Copilot",
  "module": "CAP-WORKSHOP",
  "task": "T26",
  "runId": "unique-worker-run-id",
  "totalTokens": null,
  "aiCredits": null,
  "costUsd": null,
  "evidence": "path to actual redacted CLI usage report"
}
```

Example receipt only; no usage claimed. Ingest a real receipt with:

```powershell
$conductor = 'C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified\motaz\mvp-conductor.ps1'
pwsh -File $conductor -Action Monitor
pwsh -File $conductor -Action Status
pwsh -File $conductor -Action RecordUsage -ReceiptPath 'C:\path\to\redacted-receipt.json'
```

RecordQuota requires an explicit percentage and evidence reference. It must identify the quota window (weekly/monthly/etc.) in the evidence; this initial policy uses provider usage percentage and does not model every simultaneous window. Extend to all provider windows before fully unattended dispatch.

## Source and status handling

The snapshot observes the current shared baseline read-only and hashes checked-in release/evidence artifacts. It labels those as checked-in claims, not fresh executed certification. Individual worker worktree changes and Device B are not automatically visible until their manifests/receipts arrive. Task completion remains an evidence-reviewed state transition; the monitor does not mark tasks done from green prose or changed hashes.

## Next prerequisites

1. Finish T01 device inventory and confirm the Dell connection/source-transfer route.
2. Finish T02-T06 ownership/worktrees and isolated QA environment.
3. Add supported per-provider live quota/usage adapters; keep unverifiable subscriptions out of unattended routing.
4. Verify Ruflo claims and adapter permissions against a bounded pilot.
5. Enable one source worker and one independent QA worker only after these checks; preserve one authoritative scheduler and all existing stop conditions.

This automation never enables commit/push/merge/deploy/purchase/signature permissions.
