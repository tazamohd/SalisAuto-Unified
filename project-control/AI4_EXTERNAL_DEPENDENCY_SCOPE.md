# AI4 external-dependency scope: ML-Fraud-Detection, Neural-Network-Prediction

Investigated 2026-10-14. These are the two of batch 8's four `EXTERNAL_DEPENDENCY`
screens that are a genuine ML gap (the other two, `Voice-Command-Interface` /
`Voice-Commands`, need a speech-recognition provider — a different,
already-settled question). Both are registry `category: EXTERNAL_DEPENDENCY`,
`status: BLOCKED`, deliberately kept out of `NO_BACKEND`/BLK-013 by the batch-8
triage (`project-control/FEATUREMAP_TRIAGE.md` "AI4, the four deferred
screens") — this isn't an oversight to fix, it's a standing decision to
re-examine.

## What's real today

`server/src/ai/**` is a complete, governed AI platform (`docs/AI_GOVERNANCE.md`):
a real `@anthropic-ai/sdk` client (`model-client.ts`, unconfigured → 503, never
fabricated), an assistant that drafts rather than writes, and — the relevant
precedent here — deterministic/statistical recommenders and predictors
(`algorithms.ts`, `recommend.ts`) that compute a result from the org's own
rows and let a model only *explain* it afterward, never decide it. Three
screens already use that pattern for prediction work: Predictive Maintenance,
Predictive Diagnostics, Smart Inventory Forecasting. `Smart Damage Assessment`
found the same shape for what looked like a computer-vision problem: the
useful part (zone/type/severity → operations draft) needed no model at all.

Both screens here were checked against that same question — "is there a
deterministic path, the way damage assessment found one?" — and the answer is
no, for different reasons each.

## `ML-Fraud-Detection`

**Purpose** (registry): "Machine-learning fraud detection on claims/transactions".

**Data that exists:** `insuranceClaims` (`schema.ts:1499`) is rich —
`incidentType`, `faultStatus`, `liabilityStatus`, `coverageStatus`,
`totalLossFlag`, `claimantType`, `reportSource`, claimed/approved amounts,
incident date, submit/approve actors. `payments`/`gatewayPayments`
(`schema.ts:665`, `:2894`) carry method, provider, amount, status, and for
gateway payments a `mock` flag already.

**Why this isn't a wiring job.** A handful of fraud *signals* could be
computed deterministically, the same way `algorithms.ts` scores parts by
co-occurrence — claim velocity per policy/vehicle, amount vs. this org's own
historical norm, time-to-claim after policy start, disputed-liability rate.
That's a legitimate `confidence`/`basis`-style statistical screen and could be
built without any model. But it would not be *fraud detection* in the sense
the screen's title and purpose claim — real fraud scoring (catching staged
accidents, claim rings, cross-claimant patterns) needs signal across many
organizations' history, which a single tenant's own rows can't provide and
which `AI_GOVERNANCE.md` §3.1 (tenancy) would forbid pooling without a
separate, explicit cross-tenant training decision — a product and legal
question, not an engineering one. Calling a same-org heuristic "ML fraud
detection" would be the exact fabrication this project's discipline exists to
avoid: real figures, honestly labeled, or nothing.

## `Neural-Network-Prediction`

**Purpose** (registry): "Neural-network demand/failure prediction".

**Data that exists:** the same vehicle/job-card/parts/timesheet rows the
three existing statistical predictors already read.

**Why this isn't a wiring job.** This screen is explicitly positioned (per
its own screen comment) as the thing the three statistical predictors are
*not* — "Statistical predictions that need no external model are on
Predictive Maintenance, Predictive Diagnostics and Smart Inventory
Forecasting." Its purpose is a trained neural network, which means weights
learned from training data this deployment doesn't have (no shop runs enough
history alone to train a useful failure-prediction net) and a model-serving
endpoint to run it — infrastructure, not a query. There's no honest
same-org-data path here the way there sometimes is elsewhere in this
project; the gap is real.

## The adapter shape, if either becomes real

Both would follow the same three-state idiom every other external dependency
in this codebase already uses (`server/src/integrations/{obd,vision}.ts`,
`server/src/integrations/config.ts`'s own description of the rule):

- **`unconfigured`** (default) — refuses with `external_dependency_unavailable`
  (503), names the missing config, same envelope every other integration uses.
- **`mock`** — development/test transport, flags every response `mock: true`,
  returns **no score** (not a plausible-looking fake one) — `vision.ts`'s
  `mockVisionScorer` is the exact template: `score: null`, structured shape,
  honest about being unreal.
- **live** — would need a named, chosen provider (there is none yet) before
  this state can exist at all, the same way `OBD_TRANSPORT` has no `live`
  value because no adapter has ever been written for a real bridge.

Concretely, a `FraudScorer`/`PredictionModel` adapter interface in
`server/src/integrations/fraud.ts` / `model-serving.ts`, env vars
(`FRAUD_DETECTION_TRANSPORT` / `NEURAL_PREDICTION_TRANSPORT`, each
`unconfigured | mock`, plus `*_MODEL_URL`/`*_MODEL_TOKEN`) added to
`IntegrationConfig` in `config.ts`, and a status function reported either
through `GET /diagnostics/integrations` (`extraStatuses` in `app.ts`) or
inline on its own route, matching how `vision.ts`'s status is reported inside
`workshop-qc.ts` rather than centrally — either placement already has
precedent.

Every governance constraint in `docs/AI_GOVERNANCE.md` §3 would bind this the
same as everything else in `server/src/ai/**`: tenant-scoped reads only
(§3.1), `minimise()` before anything leaves the process (§3.2), the score is
advisory and never a source of truth — no auto-flagging a claim as fraudulent,
no auto-approving/denying, no state transition (§3.3), every result stored
with its provenance and labeled AI-generated (§3.4), honest 503 when
unconfigured (§3.5), its own rate budget if it ever calls a paid provider
(§3.6).

## Recommendation

Not a same-day wire, for either. Two honest options from here, and they're
genuinely different in size:

1. **Scope only (this doc).** Leave both screens exactly as they are —
   correctly labeled `ExternalDependencyCard`s, not fabricated. Revisit when
   an actual fraud-model or model-serving provider is chosen; that's a
   product/infra decision outside a wiring session.
2. **Build the adapter interface + mock transport, no real model** — the same
   scope `vision.ts` shipped for QC scoring. This is real, shippable,
   non-fabricating work: it gives both screens a documented contract (request
   shape, honest "no score" mock response, loading/error states) instead of a
   static card, and reports status through `/diagnostics/integrations`
   consistently with every other dependency. It does **not** produce a
   working fraud score or neural prediction — "mock" still means `mock: true`
   and `score: null`, exactly like vision scoring today. Worth doing only if
   there's a reason to exercise the contract before a real provider exists
   (tests, a future integration's groundwork); otherwise it's scaffolding
   with no visible difference to a user today, since the screen still shows
   the same honest gap either way.

Training or hosting an actual model is out of scope for any session here —
no environment this code has run in has that infrastructure, same as the OBD
bridge and vision scoring before it.
