# SALIS AUTO — product-owner decisions that are still open

Re-verified against main @ 5ea348d4e on 2026-12-22, 15:00 +0300.

Two of the five decisions in the original pack are answered by the code now, one of them
turned out to be an engineering task rather than a product decision, and two are still
waiting on you. Each one below carries the current behaviour, the evidence and the
options, so it can be decided without re-reading the code. Nothing here was decided in
this session.

---

## D1 - Task 2.2.1: do storekeepers see Declined work?  STILL OPEN

**Current behaviour on main (verified, not assumed):**
- The storekeeper role is role id parts. The estimates module still grants it v, that is
  READ ONLY, in app/src/data/generated/rbac.ts (estimates block) and in
  docs/19_SECURITY/RBAC_MATRIX.md (estimates row, parts column = v).
- The DeclinedJobs screen is gated by the estimates module (rbac.ts:1403) and the nav
  item is Declined work / precipitate, route /declined-jobs (design-nav.ts:181).
- PR 500 (the WS2 menus and permissions change, merged) did NOT touch this grant.
Consequence: a storekeeper already sees Declined work, read only. The task is a
confirmation of current behaviour, not a change.

**Options:**
- (a) Keep as-is. No code change; storekeepers keep read access to Declined work.
- (b) Hide it. Remove parts from the estimates module grant. Note this removes access to
  EVERY estimates-gated screen, not just Declined work, so it is wider than the task
  title suggests and it needs its own review.
- (c) Make it useful: grant storekeepers write on estimates so they can act on declined
  work. That widens what a storekeeper can change in a money screen.

**Recommendation:** (a) or (b). (c) should not be taken by default. If the concern behind
the task is that declined-job prices are commercially sensitive, (b) is the answer and it
must be done as a module-grant change with its own review. This is a business judgement
about who inside the garage may see a declined quote.

---

## D2 - Task 3.3.1: how are missing part costs filled?  ANSWERED AND BUILT

**Your decision: (a) — fall back to the last PO price, labelled as an estimate, and fall
back to (b) when there is no prior PO. It is built on this branch.**

What it was on main (verified before the change):
- server/src/modules/inventory/inventory.service.ts:283 resolved a costing as
  unitCostHalalas ?? part.costHalalas, so a missing cost stayed null rather than being
  invented. Nothing the merged PRs changed.
- The last PO price already existed as a concept: procurement-reports.repository.ts
  (last_po_price) and reorder.repository.ts (last_po_price) — both keyed on the SKU
  rather than the part, and permission-gated: procurement-reports.service.ts:393 includes
  it only for a principal holding procurement:v.

What it is now:
- server/drizzle/0187_part_cost_estimated.sql adds `parts.cost_is_estimated`, and the
  flag travels with the figure: it is redacted with the cost it qualifies
  (registry/redactions.ts) and presented on the wire (registry/domains/parts.ts).
- server/src/modules/inventory/inventory.repository.ts adds `lastPurchasePriceForPart` —
  the part-level lookup: the unit price on the newest purchase-order line for the same
  SKU, the rule the reorder report already reads.
- server/src/modules/inventory/inventory.service.ts books the estimate: a receipt that
  states no cost, on a part with no cost on record, takes that price and marks the cost
  estimated. A receipt that states its own cost supersedes the estimate. With no prior
  purchase there is nothing to fall back to, so the cost stays null and the movement is
  recorded without being posted — an unknown cost is not a zero cost.
- The marker on screen: app/src/components/ui/EstimatedChip.tsx, beside the cost in the
  inventory pricing tab, the inventory screen's unit-cost column and the part detail, in
  English and Arabic ("Estimated" / "تقديري").

The rule the estimate rests on: it is visible as an estimate, because a last PO price is
not a current price and mixing the two silently corrupts margin reporting.

**Still open:** the figure is only ever as good as the last PO price. The estimate does
not replace entering the real cost — the flag is what says so — and a part bought once
still wants its cost entered.

---

## D3 - Task 6.3.1: Remember me  ANSWERED AND WIRED (closed on this branch)

This one no longer needed a decision - it needed a two-line change, and it has been made.

PR 562 (merged 2026-12-22 10:23) landed the server half of the answer, and it landed it
properly:
- server/src/auth/routes.ts:139 accepts rememberMe: z.boolean().optional() on the login body;
- server/src/auth/service.ts:800 picks the refresh-token lifetime from that flag, using
  signer.rememberMeTokenTtlSeconds;
- server/src/auth/config.ts:170 adds REMEMBER_ME_TTL_DAYS;
- server/tests/auth-remember-me.test.ts covers it.

**The gap was on the web client: it never sent the flag, so the checkbox did nothing in
the browser.** PR 562 touched no app file. On main:
- app/src/screens/auth/Login.tsx:120 holds the remember state and it was read only to draw
  the checkbox (lines 646, 653, 660);
- the sign-in call at Login.tsx:192 was signInWithPassword(normalized, password);
- app/src/providers/SessionProvider.tsx:222 still declares
  signInWithPassword: (email: string, password: string).

**Your decision: wire it. It is done on this branch:**
- app/src/providers/SessionProvider.tsx - signInWithPassword takes rememberMe and sends it in
  the login body, where the server already honours it;
- app/src/screens/auth/Login.tsx - the sign-in passes the checkbox state;
- app/tests/session-remember-me.test.tsx - new coverage: ticked sends true, unticked sends
  false, the box starts ticked.

**One consequence to note:** the box starts ticked, so sign-ins now get the remembered
session (REMEMBER_ME_TTL_DAYS, default 90 days) by default where they previously got the
ordinary one (REFRESH_TOKEN_TTL_DAYS, default 30 days) - the flag never used to reach the
server. On a shared workshop terminal, remembering the session is how one person's access
outlives their shift, so if the launch includes shared front-desk machines, ticking-by-
default is the wrong default. That is a one-line change if you want it.

---

## D4 - Task 7.1.1: seller details and the Fatoora portal sign-in  STILL OPEN

**This one needs material only you have.** The code side is ready: PR 495 (merged) added
the onboarding panel and the settings screens where the seller VAT number, CR and
address are captured from the organization, and PR 561 added the FI8 mock flows. The
server reads ZATCA_MODE (off | mock | sandbox | simulation | production),
ZATCA_API_BASE and ZATCA_KEY_ENCRYPTION_KEY (32 bytes, base64) from
server/src/integrations/config.ts:107-116, and picks the Fatoora base per mode.

**What is needed from you, none of which can be guessed:**
- the VAT registration number of the selling entity,
- the CR (commercial registration) number,
- the registered address as ZATCA has it,
- a Fatoora portal account and sign-in, for the compliance onboarding, and
- a decision on whether onboarding runs against Fatoora sandbox first (ZATCA_MODE=sandbox)
  or goes straight to production.

**Do not** have an agent create the portal account, and do not put the VAT number or the
CR into a chat message, a commit, or a shared file. Task 7.1.4 (production CSID and key
storage) has the same constraint and should be read before anything is typed.

---

## D5 - Task 8.3.2: go or no-go for launch  STILL OPEN, and not decidable yet

A go/no-go needs the re-run of all MVP scenarios on staging (8.3.1) plus the
outside-service rows 7.1.5 and 7.2.3, and none of those can be produced from here:
- The staging database URL, the staging SSH host, the SSH key and the SSH user exist only
  as write-only GitHub Actions secrets. No agent-side route to staging exists.
- STAGING_UAT_PASSWORD is not a secret in the repository, so the UAT tenant workflow
  cannot create the tenant the audit rows need.
- The repository variable STAGING_AUTO_DEPLOY is not set, so staging auto-deploy is off.
- Task 7.1.5 (test invoice, ZATCA QR) needs the seller credentials from D4 and the
  production CSID from 7.1.4.

**What is already in hand, and is the real input to the decision:** on current main the
fresh-database migration sequence applies all 187 migrations (329 tables, 327 with
row-level security), the migration journal is in step, the app suite is green, npm audit
is clean on critical and high in all three packages, the RB-09 gate evidence matches the
live audit, and all ten of the workbook's untested scenarios now have an automated live
spec that passes (the nine non-ZATCA ones in 37.5 s; FI8 in 1.8 s against the mock).

**Recommended gate for the go/no-go, in this order:**
1. Staging access opened (STAGING_UAT_PASSWORD, then the staging DB setup, UAT tenant and
   backup drill workflows).
2. D1, D2 and the D3 gap closed.
3. D4: seller details and the Fatoora sign-in.
4. The staging backup drill run and its record (0.3.1).
5. The full scenario re-run on staging (8.3.1), then the score (8.3.2).
6. A production CSID and key storage on the server (7.1.4), the production environment
   provisioned (T-NEW-04), and a smoke test after release (7.3.3).

Steps 1 to 4 are prerequisites for step 5; step 5 is the input to the decision; steps 3
and 4 are owner actions that no amount of local testing substitutes for.