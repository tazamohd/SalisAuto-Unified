# AI Governance

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-AIG-001 |
| Type | Normative |
| Owner | 15 AI & Automation (facts) / 24 Documentation (structure) |
| Source of truth | `server/src/db/schema.ts` (`ai_agents`, `conversations`) — absence of inference verified by search |
| Generated | No |
| Last verified | 2026-09-05 against `7d83317a` |

Related: [Data Model](DATA_MODEL.md) · [Security](system/security/security-architecture.md) · [Business Rules](MASTER_BUSINESS_RULES.md)

---

## 1. Current state, stated plainly

**The product performs no AI inference.** Verified at the commit above: no
model provider client is present in `server/` or in the shared contract, and
no route calls one.

Two tables exist and hold display metadata only:

| Table | Columns of note | What it is |
|-------|-----------------|------------|
| `ai_agents` | `name`, `role`, `model`, `status`, `tasks`, `success_rate_label`, `icon` | A directory of agent *descriptions* |
| `conversations` | `title`, `user_name`, `message_count`, `conversation_date`, `tokens_label` | Conversation *summaries* |

Note `success_rate_label` and `tokens_label` are `varchar`, not numerics. They
are labels for a UI, not measurements of anything the system computed.

No message content, no prompt, no completion and no model call is stored or
made.

---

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
