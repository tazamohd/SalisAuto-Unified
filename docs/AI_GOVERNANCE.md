# AI Governance

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-AIG-001 |
| Type | Normative |
| Owner | 15 AI & Automation (facts) / 24 Documentation (structure) |
| Source of truth | `server/src/ai/**`, `server/src/routes/ai.ts`, `server/drizzle/0029_ai_platform.sql` |
| Generated | No |
| Last verified | 2026-09-26 (batch 8, AI1–AI4) |

Related: [Data Model](DATA_MODEL.md) · [Security](system/security/security-architecture.md) · [Business Rules](MASTER_BUSINESS_RULES.md)

---

## 1. Current state, stated plainly

**Batch 8 (2026-09-26) added AI inference, behind every gate in §4.** Before
it, no model provider client existed anywhere in the codebase. What exists now:

| Capability | Where | Does a model decide anything? |
|------------|-------|-------------------------------|
| One assistant surface (`AIAssistant`); `/ai-chatbot`, `/ai-chatbot-assistant`, `/ai-service-advisor` redirect to it | `server/src/ai/assistant.ts`, `tools.ts` | It answers questions and **drafts** writes. It commits nothing. |
| Per-org settings: on/off (default **off**), PDPL consent, sub-processor, token budget, automation kill switch | `ai_org_settings`, `server/src/ai/settings.ts` | No |
| Prompt templates, AR and EN, versioned | `ai_prompt_templates`, `server/src/ai/templates.ts` | No |
| Output log: every model output with template id, model, tokens, `ai_generated = true` | `ai_outputs` — append-only three ways (no UPDATE/DELETE policy, grants revoked, statement triggers). A governance log readable under `aiadmin`; the chat transcript itself (`ai_messages`) stays private to its author. | — |
| Parts, assignment and scheduling recommenders; maintenance, diagnostics and inventory predictions | `server/src/ai/algorithms.ts`, `recommend.ts` | **No.** Deterministic and statistical; the model may only explain a computed result (`explain.ts`). |
| Damage assessment | `server/src/ai/damage.ts` | **No.** Observations → fixed operations table → an `advisory` draft; never an estimate. |
| Automation: event → condition → action | `server/src/ai/automation.ts` | **No.** Actions limited to notify / assign / create-draft; org kill switch, off by default. |

`ai_agents` and `conversations` are unchanged: display metadata for the CRM
agent-monitoring panel, not the assistant's records.

### 1.1 How each rule below is enforced

| Rule | Enforcement | Proven by |
|------|-------------|-----------|
| §3.1 tenancy | The assistant's read tools call this API through `app.inject` **with the signed-in user's own bearer token**, so RBAC, RLS and field redaction apply exactly as in the app. Threads, messages and drafts carry a restrictive `r_owner` policy on top of tenant and branch policies. | `tests/ai-safety-evals.test.ts` (eval 3) |
| §3.2 personal data | `minimise()` strips phone, email, national/iqama id, address, IBAN, card, date of birth and VIN keys from every tool result before a model sees it. Settings require an explicit PDPL opt-in and a sub-processor acknowledgement; the sub-processor and region are copied onto the org row at consent time. | `tests/ai-safety-evals.test.ts`, `tests/ai-algorithms.test.ts` |
| §3.3 no AI source of truth | No tool approves, rejects, pays, posts, voids, refunds, issues, moves stock or transitions a workflow. Draft tools only record `ai_pending_actions`; the same person must confirm, and the write then runs with their permissions. `FORBIDDEN_PATH` re-checks at confirm. Automation's three actions are fixed by a contract union and a table CHECK. | `tests/ai-safety-evals.test.ts` (evals 1–2), `tests/ai-automation.test.ts` |
| §3.4 attribution | The confirmed write is authored by the person (`created_by`); an `ai_pending_action` audit row links it back to the draft. Automation actions audit with the rule's author as actor and `source: 'job'`. Every model output is stored with its template id and model and shown labelled "AI-generated". | `tests/ai-platform.test.ts` |
| §3.5 honest unavailability | No `ANTHROPIC_API_KEY` → every model call is a 503 `external_dependency_unavailable`. Org switched off → 422. The recommenders, predictions, damage drafts and automation need no key and keep working. | `tests/ai-platform.test.ts` |
| §3.6 cost | Per-org monthly token budget, counted on the org's branch-less settings row in the same transaction that stores each output — so every branch's spend counts against one budget (429 when spent). The check precedes a call, so concurrent calls can overrun by at most what is in flight. The two model-calling routes carry their own `AI_RATE_LIMIT_PER_MINUTE`. | `tests/ai-platform.test.ts` |
| §3.7 human review | Assistant replies go only to the staff member who asked; nothing is sent to a customer. Customer-visible text still goes through the existing, human-sent channels. | — |

### 1.2 Model and provider

`claude-opus-5` by default (`AI_MODEL` overrides), via the official
`@anthropic-ai/sdk`, with server-side refusal fallbacks enabled
(`fallbacks: 'default'`) — a fallback runs on the same provider, so the
recorded sub-processor does not change. A `refusal` stop reason is answered
with a plain refusal, never a guess.

## 2. Why this document exists now

The strategic direction places AI downstream of stable domain APIs and requires
that it never block the core product. That is the right sequencing, and it
means governance is cheap to write now and expensive to retrofit later — after
prompts are in production and personal data is already flowing to a third
party.

Everything below is a **constraint on future work**, not a description of
current behaviour.

---

## 3. Constraints on any AI capability added later

### 3.1 Tenancy is not negotiable

An AI feature reads tenant data. Every read must go through the same principal,
the same scope and the same RLS context as any other read — see
[Database](DATABASE.md). A retrieval index built outside the tenant boundary
reintroduces cross-tenant disclosure through a side door that RLS does not
guard. Any index must be partitioned by organization.

### 3.2 No personal data leaves without a decision

Customer names, phone numbers, national identifiers, vehicle identifiers,
addresses and payment references are personal data. Sending them to a
third-party model provider is a data-transfer decision with residency
consequences under
[`system/business-continuity.md`](system/business-continuity.md) §5.1 — not an
implementation detail. Logs already redact these at the serialiser
([Observability](OBSERVABILITY.md)); a prompt must not undo that.

### 3.3 No AI output may be a source of truth

A model may propose. It may not:

- set or advance a state — see [State Machines](STATE_MACHINES.md);
- compute or alter money — totals, VAT, discount, rounding and allocation are
  server-owned;
- move stock;
- grant, deny or infer a permission;
- approve anything.

Any of those is a business rule, and a business rule is enforced in
`packages/contract/src/rules/` where it is testable and reviewable.

### 3.4 Attribution and audit

An AI-originated suggestion must be distinguishable from a human decision in
the record. If a human accepts a suggestion, the audit row records the human
as the actor and the suggestion as provenance. An unattributable change is
worse than no assistance.

### 3.5 Honest unavailability

An unconfigured or failing model provider returns
`external_dependency_unavailable` (503) and says so. It does not fall back to a
plausible fabricated answer. This is the same rule that governs the OTP
transport and the OBD bridge — see [Notifications](NOTIFICATIONS.md).

### 3.6 Cost and rate limits

Model calls cost money per request and are a denial-of-wallet surface. Any
endpoint that triggers one needs its own budget, separate from the general
`RATE_LIMIT_MAX`.

### 3.7 Human review for anything customer-visible

Text shown to a customer — an estimate explanation, a diagnosis summary, a
message — is reviewed by a human before it is sent, and is available in both
Arabic and English to the same standard as the rest of the product.

---

## 4. Required before any AI feature ships

| Gate | Requirement |
|------|-------------|
| Data flow record | What data is sent, to whom, in which region, retained how long |
| Legal basis | Documented, per data class |
| Provider agreement | Data processing terms, including training exclusion |
| Prompt inventory | Prompts under version control, reviewed like code |
| Evaluation | Measured accuracy on a held-out set, published, not a vendor claim |
| Failure behaviour | Verified 503 path, no fabricated fallback |
| Audit | Provenance recorded on every accepted suggestion |
| Kill switch | A configuration flag that disables the feature without a deploy |

An AI feature that ships without these is not governed; it is merely deployed.

### 4.1 Status of each gate for the batch 8 features

| Gate | Status |
|------|--------|
| Data flow record | Minimised tool results and the user's own messages go to the sub-processor named in Model Settings (default Anthropic, PBC, United States). Stored locally: user messages, final replies, drafts, outputs. Retention of provider-side data is governed by the provider agreement below. |
| Legal basis | Org-level PDPL opt-in recorded with actor and time; withdrawn on switch-off. **Legal review of the basis per data class is still owed** (`LEGAL_REVIEW_REQUIRED.md`). |
| Provider agreement | **Owed** — a DPA with training exclusion must be signed before any org turns AI on in production. The code cannot verify this; the default-off switch is what holds the line until it is. |
| Prompt inventory | Built-ins in `server/src/ai/templates.ts` (reviewed like code); org versions immutable in `ai_prompt_templates`. |
| Evaluation | Safety evals with a scripted model (`tests/ai-safety-evals.test.ts`); the recommenders are deterministic and unit-tested. **A measured quality eval of live assistant answers is still owed.** |
| Failure behaviour | Verified 503 with no key (`tests/ai-platform.test.ts`). |
| Audit | Provenance on every confirmed draft and every automation action. |
| Kill switch | Per-org AI switch and automation switch, no deploy needed. |
