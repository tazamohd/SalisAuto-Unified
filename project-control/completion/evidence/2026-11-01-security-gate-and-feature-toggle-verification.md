# Verification — the 17 Oct feature-gate decision, and the security-cleanup state

Checked 2026-11-01 against `origin/main` at `1acb67fae`. This answers the open item
"Confirm the security-cleanup gate — decided 17 Oct to gate all features; not
verified from this check."

**Short answer: the gate exists, is wired correctly, and does what it claims —
but it gates three features, not all of them, and the word "all" in the 17 Oct
decision is not what the code does.** Detail below, with the exact lines.

## 1. What the 17 Oct decision was

Two commits on 2026-10-17, both on `main`:

| commit | what it did |
| --- | --- |
| `5a7b1316f` `feat(db): add the feature_flags table` | added `tenant_feature_flags` (migration `0089`), one row per (organization, feature key) |
| `dbd764b48` `Wire feature toggles into the sidebar and gate their routes (#127)` | wired the table into the sidebar and into the API as a refusal |

The design decision that matters for verification is in `0089`'s own header
(`server/drizzle/0089_feature_flags.sql`):

> `enabled` carries no default. A row always states its value, so an absent row
> means *not configured* rather than on or off, and a reader falls through to the
> behaviour the feature already has. The note's `DEFAULT true` would make a missing
> row silently grant a feature, which is backwards for a column whose whole job is
> to withhold one.

That is the correct polarity for a gate, and the code holds to it: **only a stored
`false` withholds a feature.** No row means the feature behaves as it always did.

## 2. The gate is real and it is wired in the right order

This is the check that matters most, because a Fastify hook only applies to routes
registered *after* it. A gate registered too late is dead code that reads as
protection.

| check | evidence | verdict |
| --- | --- | --- |
| The server gate is registered before the routes it covers | `server/src/app.ts:1029` `registerFeatureGate(api, …)`, against `registerPortalRoutes` at `:1060`, `registerPartsNetworkRoutes` at `:1140`, `registerAiRoutes` at `:1146` | **correct order** |
| The client gate hides the screen | `app/src/data/rbac.ts:214` `SCREEN_FEATURE`, consumed by `featureOff()` and `navFor()` | wired |
| The client redirects, not just hides | `RequireAccess` sends the user to `/unauthorized` when the screen's feature is off | wired |
| The flag is read under the **organization's** context, not the caller's | `server/src/routes/feature-flags.ts` — `systemPrincipal(principal.orgId, principal.userId)`, with the reason given in the source: a customer-portal principal reads no rows from that table, so reading as the caller would fail open for exactly the audience the `customerPortal` flag exists for | **correct, and the reason is documented** |
| Only a stored `false` refuses | the gate's `if (row && row.enabled === false)` | correct |
| The refusal is tested against a real database | `server/tests/feature-gate.test.ts` — no row passes; an enabled row passes; a stored `false` refuses with 403 for the assistant, the parts network and the customer portal; the refusal stays inside its own prefix; a soft-deleted row, another org's row and an anonymous caller change nothing; the customer-portal case pairs "a customer reads no flags" with "a customer is still refused" | **tested, including the fail-open case** |

The `feature-gate.test.ts` commit message records how the test was made able to
fail: breaking the gate two ways — never refusing fails five tests, and reading as
the caller fails the customer-portal one. That is a test that can fail.

## 3. The gap: it gates three features, not "all"

`FEATURE_ROUTES` (`server/src/routes/feature-flags.ts:57`) and `SCREEN_FEATURE`
(`app/src/data/rbac.ts:214`) name the same three:

| feature key | server prefix refused | client screen family |
| --- | --- | --- |
| `aiChatbot` | `/ai/assistant` | `AIAssistant` |
| `partsMarketplace` | `/parts-network` | `PartsNetwork` |
| `customerPortal` | `/portal/customer` | `CustomerPortal` |

The `0089` migration names **six** headline keys: `aiChatbot`,
`predictiveMaintenance`, `partsMarketplace`, `videoEstimates`, `barcodeScanner`,
`customerPortal`.

**Three of the six are not gated by any route prefix:**

- `predictiveMaintenance` — the client's own comment says it is absent because
  "no screen is unambiguously it". The `0089` header says the same.
- `videoEstimates` — a capability inside a screen, not a screen. Confirmed in code:
  `GET /video-estimates` (`server/src/routes/estimate-videos.ts:143`) is registered
  at `app.ts:1200`, after the gate, but `/video-estimates` is **not** in
  `FEATURE_ROUTES`, so the gate does not reach it.
- `barcodeScanner` — likewise a capability inside a screen.

So the accurate statement is: **the mechanism gates every feature that is a screen
of its own, and gates none of the three that are capabilities inside a screen.**
A tenant that switches off `videoEstimates` today gets a flag that is stored and
readable but does not withhold the video-estimates API. That is a deliberate
choice, not an oversight — the code says so in three places — but it is narrower
than "gate all features", and it is the gap the 17 Oct decision leaves open.

The gate is also prefix-based, so a new feature gets no protection until someone
adds its prefix to `FEATURE_ROUTES` and its family to `SCREEN_FEATURE`. Nothing
enforces that pairing: the two lists are maintained by hand and nothing checks
they agree. A test asserts the gate's behaviour; none asserts that every
gated feature has a route prefix, or that the two lists match.

## 4. The security-cleanup half

The 17 Oct work also touched the security surface, and that part is complete on
`main`:

| check | evidence | verdict |
| --- | --- | --- |
| The live server honours no `AUTH_BYPASS` | `git grep AUTH_BYPASS origin/main -- server/src app/src packages` returns **nothing** | **clean** |
| It is pinned by a test, not by convention | `server/tests/env.test.ts:36` — "has no AUTH_BYPASS knob: the variable is dropped, not honoured" | pinned |
| The committed bypass default is gone from the tip | `.replit` is not on `main` at all | clean |
| The legacy package that *did* honour it is gone from the live tree | `audits/fixes/` (23 files, incl. `server/middleware/auth.ts` with the `AUTH_BYPASS` dev bypass) is still on `main` as a tracked directory, but **nothing imports it** — `git grep -ln "audits/fixes" origin/main -- server/ app/ packages/ .github/` returns nothing | **not reachable, not deleted** |

**The last row is the one open thread.** `audits/fixes/` is dead code that is still
committed. It is not a live vulnerability — no import path reaches it, and the live
server has no bypass knob — but it is the third-party remediation package for the
legacy Express app, it arrived with the same audit import that brought in the
database dump (INC-2026-09-25), and it contains a dev-mode auth bypass that a
future import could revive.

It is removed by **PR #229** (`chore(security): delete the unused audits/fixes
package; record gates D-214..D-221 as decided`), which is **open, not merged**.
That PR also carries the D-214..D-221 decision record discussed in §5.

## 5. The D-214..D-221 decision, for completeness

The same PR #229 records the eight workshop gates as decided. On `main` today all
eight rows still read `OPEN`; the decision is written but unmerged.

The decision itself is unambiguous and carries no behaviour change: **all eight on,
D-220 as the standard six QC items — the same as unset.** Each garage can still
switch them through `PUT /org-decisions/:key`. The behaviour is already what the
code does with the keys unset (`checkGatePassRelease` in
`packages/contract/src/rules/workshop.ts` treats unset as on, and the other seven
gates read the same way), so merging #229 changes no behaviour — it records a
decision that was already the default.

**This is item 16's answer: the decision is made and written, and it is waiting on
a merge of #229, not on a further decision.** Nothing further is needed from the
owner on the gates themselves unless the owner wants a gate switched *off* — which
the row text makes possible at any time, per garage, through the API.

## 6. What was checked, and what was not

**Checked:** the migration's polarity; the server gate's registration order against
the three route groups it covers; the client hide-and-redirect path; the org-context
read and its stated reason; the stored-`false`-only rule; the database-backed test
and its two deliberate break-points; the six headline keys against the three gated
prefixes; the `AUTH_BYPASS` absence in live code and the test that pins it; the
reachability of `audits/fixes/`; PR #229's status.

**Not checked, and named rather than glossed:**

- No row exists in `DECISIONS.md` for the feature gate. The 17 Oct work is a
  *mechanism*, not a decision row, so there is no "who decided what, when" record
  for the gate the way D-214..D-221 have one. If the owner wants that on the
  register, it needs a new row and a decision — it does not exist today.
- Whether `predictiveMaintenance` has a screen that is unambiguously it, and
  whether `videoEstimates` and `barcodeScanner` should become gated surfaces, are
  product decisions. This pack does not make them.
- No runtime probe was run against a live server for the 403 (the suite run in
  progress exercises the API, but not the feature gate's tenant-level refusal).
  The claim rests on `feature-gate.test.ts`, which runs the gate against a real
  PostgreSQL with the org-context read.

## 7. The three states this leaves

| thread | state | who closes it |
| --- | --- | --- |
| The feature gate works, for the three features it names | **verified** | closed by this document |
| The other three headline features are not gated | **known gap, deliberate, documented in code** | the owner, if it wants them gated |
| `audits/fixes/` still committed | **not reachable, removal open in PR #229** | merge of #229 |
