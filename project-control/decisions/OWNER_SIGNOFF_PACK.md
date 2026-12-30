# Owner sign-off pack — the decisions the MVP pilot is waiting on

**Status: AWAITING_OWNER_SIGNATURE**

| | |
|---|---|
| Assembled | 2026-11-21 |
| Release under test | `4018cb962f17885ddb421b1422417586f147a059` (branch `docs/message-deliveries-rls-notes`) |
| Assembled by | MVP acceptance run (agent). **No line below is signed.** |
| Signed lines | 0 of 25 |

---

## What this pack is

Every item below is a question the codebase cannot answer for you. Some are
scope questions — which screens are the pilot. Some are provider questions —
which outside company the pilot depends on. Some are plain numbers the system
is built to refuse to guess, so that no screen ever shows an invented figure.
One is a countersignature on the requirements baseline.

**What signing one line means.** It means you have read the paragraph above
that line and accepted the stated decision as the project's position. The line
is the record; nothing else in the repository treats a decision as made. For the
organization-configuration items, signing authorizes the values to be entered
through the application (`PUT /org-decisions/:key`) — your signature here is the
authority, the application is where the value lands.

**What happens if you reject a line.** Each paragraph says so specifically.
In general: rejecting a scope line sends that scope question back for a second
option to be prepared, and the pilot's scope stays unsigned, which is the
condition that currently blocks milestone M0's done-condition
(`project-control/mvp/M0_SCOPE_AND_DECISIONS_2026-11-14.md`). Rejecting a
provider line usually means the affected journey step becomes manual at the
counter rather than automatic — the pilot can still run. Rejecting a
configuration line leaves the key unset, and the screens that depend on it keep
saying so by name; nothing breaks, a feature is simply absent. Rejecting the
countersignature stops release certification, which is already the open risk
`R-13` in `project-control/RISK_REGISTER.json`.

---

## The count: I found 25 signable items, not 10

The brief for this pack said ten. The project's own tracking does not carry a
set of exactly ten owner decisions, and I did not pad or trim to reach that
number. Here is where the figure comes from and what is actually there.

**The three named decisions** are real and are the only ones drafted with
options and a recommendation: Decisions 1, 2 and 3 in Part 3 of
`project-control/mvp/M0_SCOPE_AND_DECISIONS_2026-11-14.md` (MVP screen scope,
native apps, provider substitutions). Part 4 of that same document then names
four more things it deliberately does not decide. Add the items held "pending
owner decision" in `project-control/mvp/MVP_FREEZE.md` §3 and §5, the open
external-dependency items, and the requirements-baseline countersignature, and
the honest total is twenty-five discrete lines in four classes:

| Class | Items | What they are |
|---|---:|---|
| (a) Scope and baseline | 8 | Which screens and which code are the pilot |
| (b) Provider and external dependency | 7 | Which outside companies and credentials the pilot depends on |
| (c) Organization-configuration values | 9 | Numbers and policies the system refuses to guess |
| (d) Requirements-baseline countersignature | 1 | The release-certification gate |
| **Total** | **25** | |

One thing to know about the numbers behind class (c). The decision register
`project-control/DECISIONS.md` now holds **27 rows with status OPEN**, 30
WITHDRAWN (the screen or key that asked the question was removed) and 9 carrying
a DECIDED mark. Until 2026-11-21 it read 35 OPEN, because eight ids — D-214
through D-221 — each appeared twice, once marked `DECIDED 2026-10-30 by the
owner (tazamohd)` and once as an identical duplicate marked `OPEN`. Those eight
duplicates were deleted on 2026-11-21 after each pair was verified identical
except for the status cell; the owner's recorded decisions were untouched. That
was a ledger repair, not a decision, and it is why the open count in this pack
is 27 rather than 35. See OCF-09. The 27 open keys are grouped into eight lines
below rather than twenty-seven, because they cluster by module and you would
otherwise be signing the same judgement eight times over.

---

## Before you start: three facts that bear on several lines

1. **ZATCA e-invoicing is proven in sandbox, not in production.** A real call
   was made today against the Fatoora developer portal and cleared every
   compliance document — three standard invoices CLEARED, three simplified
   REPORTED, a compliance CSID and a production CSID issued, exit 0. Evidence:
   `project-control/completion/evidence/ZATCA_SANDBOX_4018cb962f.log`. Nothing
   was stored; the keys were discarded with the process. Production use still
   needs your real VAT registration and an OTP from the Fatoora portal, which
   only you can obtain.
2. **The implemented card-payment adapter is Moyasar. HyperPay/Mada is not
   implemented in this tree.** No payment provider credential is configured, so
   no payment provider has ever been called from this code. The same is true of
   the SMS/OTP provider.
3. **Nobody can currently log in to staging.** The staging API is live at
   `https://api.salisauto.app` and both `/health` and `/ready` answer 200. But
   staging has no demo passwords, and the repository has no
   `STAGING_UAT_PASSWORD` secret, so no acceptance journey can be run there by
   a human today. See `deploy/stack/README.md` §3 (the optional
   `STAGING_DEMO_PASSWORD` secret: "Without it those accounts have **no**
   usable password") and `deploy/stack/CONFIGURATION_CHECKLIST.md`. This is
   item OPR-06.

---

# Class (a) — Scope and baseline decisions

## OSP-01 — Which screens are the MVP

The project has computed three possible answers and recommends the middle one:
the **296 screens the journey rule selects** — the 51 that perform a step of one
of the three MVP journeys plus the 245 that those steps depend on — with 140
screens classed FULL (a later release) and 28 classed REFERENCE (the design
system, never routed). The alternatives are the 51 journey screens alone, which
is smaller only in name because the 245 supporting screens are by construction
the ones those steps need, or all registered screens, which is what "built" and
"shipped" have meant to each other so far and is the problem this milestone
exists to close. **If you do nothing:** the scope stays unsigned, the scope
document `docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` (SA-MVP-SCOPE-001)
stays PROPOSED — PENDING OWNER APPROVAL, and M0 cannot close. **One caution
before you sign a number:** the screen count has moved three times in a week —
464 on 2026-11-13, 466 on 2026-11-14, and **471 on 2026-11-19**
(`project-control/STATUS.json`: 412 product, 28 reference-only, 31
external-dependency). The 296/140/28 split was computed against 464. Sign the
*rule* (the journey scope), and have the plan artefacts regenerated against the
current registry before the figures are quoted anywhere as final; signing the
bare number 296 today would name a split that no register currently reproduces.
*Sources: `project-control/mvp/M0_SCOPE_AND_DECISIONS_2026-11-14.md` Part 3
Decision 1 and §1.2 (C-1); `project-control/STATUS.json`;
`project-control/mvp/MVP_CAPABILITY_MATRIX_COUNTS.json`;
`docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` §2.5.*

`SIGN / REJECT: ____________________  (name, date)`

## OSP-02 — Whether the native phone apps are in the pilot

The recommendation is that the **customer's journey stays in the MVP, served by
the responsive web application**, and that the two native shells
(`D-Native.iOS`, `D-Native.Android`) move to a later release. The facts behind
it: the customer-app surface is 11 screens, 7 of them required by the customer
journey; the native surface is 2 screens, neither frozen; and the native builds
in this tree are fixture builds whose only API address is a relative path —
with the demo logins removed, the mobile build shows a sign-in that cannot
succeed. The other two options are to put the native apps in and wire them,
which makes the pilot depend on a build that has never reached the API, or to
take the customer journey out of the MVP, which is a different product. **If
you do nothing:** the native apps' status stays PENDING in
`docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` §2.4 alongside store distribution
and offline-first mobile, and nobody knows whether to build against them.
**If you accept:** the two native screens are recorded as later release and the
customer journey is proven on a phone viewport instead. **If you reject in
favour of including them:** the native build's API address and the mobile
sign-in path become MVP work items that do not exist today.
*Sources: `project-control/mvp/M0_SCOPE_AND_DECISIONS_2026-11-14.md` Part 3
Decision 2; `project-control/mvp/MVP_FREEZE.md` §5;
`docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` §2.4.*

`SIGN / REJECT: ____________________  (name, date)`

## OSP-03 — Naming a person for the screens that have no owner

143 of the 226 screens at the DATA_BACKED rung carry no owner: the owner field
holds a wave number, a range such as `08–17`, or a dash. M0's done-condition
requires "named owners", and this is the part of it that no agent can do —
naming a person is your act, not a computation. The decision you are signing is
not the list itself but the undertaking to produce it: that each screen in the
signed MVP scope gets a named person recorded in the registry before the pilot
runs. **If you do nothing:** 143 screens have nobody answerable for them, M0
stays open regardless of OSP-01, and any defect found in the pilot has no
default owner. **If you reject:** say what should stand in place of a person —
a team, or a single accountable owner for the whole set — because the register
can hold any of those, but it cannot hold a blank.
*Sources: `project-control/mvp/M0_SCOPE_AND_DECISIONS_2026-11-14.md` §1.2
(C-5) and Part 4; `project-control/MASTER_REGISTRY.json`;
`project-control/OWNERSHIP.json`.*

`SIGN / REJECT: ____________________  (name, date)`

## OSP-04 — What the word "verified" is allowed to mean

Today the status ladder in `project-control/STATUS.json` reports 471 screens as
Arabic-verified, 471 as tablet-verified and 471 as axe-swept. Those figures are
inferred from the presence of a CI job name and a test file — not from a stored
run of that check against this commit. The decision is whether a rung may be
claimed from configuration, or only from a recorded run bound to a commit. The
recommendation is the second: that "verified" means a stored run. **If you do
nothing:** the registers and the release evidence keep measuring two different
things, which is why M0's "no conflicting counts" cannot be satisfied by making
the numbers agree. **If you accept:** a large part of the release evidence has
to be regenerated as real runs, and the ladder counts will fall sharply before
they rise again — that drop is the correction, not a regression. **If you
reject** and allow configuration to count, say so explicitly in the ladder's
own note, so that no later reader mistakes a job name for a result.
*Sources: `project-control/mvp/M0_SCOPE_AND_DECISIONS_2026-11-14.md` §1.2
(C-3) and Part 4; `project-control/STATUS.json` (`statusLadder`).*

`SIGN / REJECT: ____________________  (name, date)`

## OSP-05 — The three capabilities no journey names

CAP-AI, CAP-CRM and CAP-REPORTING are named by none of the three MVP journeys,
so the scope freeze did not freeze them — but the scope document lists them
under Phase 1. The two documents disagree, and reconciling them is your call.
The freeze's own position is that an unfrozen capability stays classified screen
by screen rather than being declared in or out wholesale. **If you do nothing:**
the pilot's scope contains a contradiction that will surface the first time
someone asks whether a reporting screen is in. **If you accept them as in:**
they come with their screens and endpoints into the signed scope and need
owners under OSP-03. **If you reject them:** they are recorded as later release
and the scope document's Phase 1 list is corrected to match.
*Sources: `project-control/mvp/MVP_FREEZE.md` §3 and §5;
`docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md`.*

`SIGN / REJECT: ____________________  (name, date)`

## OSP-06 — HR administration: in the pilot or after it

HR is 22 screens. Twelve of them — the technician records, scheduling, time
clock, attendance, timesheets, workload and performance — are the minimum a
workshop needs and are inside the freeze. Payroll (3 screens, 19 endpoints) is
recorded as post-MVP. The remaining five — the staff directory, departments,
leave, training, commissions and performance reviews, carrying 63 endpoints —
were deliberately **not** labelled post-MVP; they were held out pending your
decision, because they are neither minimum mechanics nor payroll. **If you do
nothing:** those five screens are in neither list, and whoever reads the scope
next will guess. **If you accept them as out:** the pilot workshop keeps staff
records by whatever means it uses today. **If you reject and bring them in:** 63
endpoints join the certification surface.
*Sources: `project-control/mvp/MVP_FREEZE.md` §2 (GAP-007) and §5.*

`SIGN / REJECT: ____________________  (name, date)`

## OSP-07 — The four customer-app screens beyond the journey

The customer app's seven journey screens are in the MVP. Four more — Insurance,
Loans, Marketplace and Wallet, 6 endpoints between them — are built but are not
part of any journey step, and the freeze holds them out pending your decision.
Insurance is additionally outside the approved MVP per `GAP-008`. One related
fact bears on the choice: the Marketplace screen is the subject of open blocker
`BLK-009` — the design file exists, the screen is not routed, and it holds a
hard-coded priced catalogue. A screen that shows invented prices to a customer
is worse than a screen that is absent. **If you do nothing:** four screens sit
in an undecided state and the priced catalogue stays in the tree. **If you
accept them as out (recommended):** they are recorded as later release and the
hard-coded catalogue is removed rather than shipped. **If you reject and bring
them in:** the invented prices must be replaced with real data before the pilot,
and that is new work.
*Sources: `project-control/mvp/MVP_FREEZE.md` §2 (GAP-005) and §5;
`project-control/BLOCKERS.json` (`BLK-009`).*

`SIGN / REJECT: ____________________  (name, date)`

## OSP-08 — Taking the last two upstream commits onto the release branch

The long-running divergence between `main` and the feature line was reconciled
by the 2026-11-12 merge, and what remains is small and specific: the branch is
61 commits ahead of `origin/main` and **2 behind**. Whether to take those two
upstream commits before the pilot's release commit is fixed is your call, not an
agent's — `BLK-M02` is recorded with owner `human` for exactly that reason.
**If you do nothing:** the release under test
(`4018cb962f17885ddb421b1422417586f147a059`) stays 2 commits behind upstream,
and every piece of evidence in this pack is bound to that commit, which is
coherent but not current. **If you accept:** the two commits are merged and the
release commit changes, which means the ZATCA sandbox evidence, the gate runs
and the test counts are re-bound to a new hash. **If you reject:** the pilot
ships from this commit and the two upstream commits wait.
*Sources: `project-control/mvp/M0_SCOPE_AND_DECISIONS_2026-11-14.md` §2.3;
`project-control/mvp/MVP_BLOCKERS.json` (`BLK-M02`, status OPEN, owner
`human`).*

`SIGN / REJECT: ____________________  (name, date)`

---

# Class (b) — Provider and external-dependency decisions

The first two items in this class are drafted as their own records by other
agents in this session. They are summarized here and carry their own signature
lines so you can work through everything in one sitting, but the reasoning and
the evidence live in those files, and this pack does not restate them in full.

## OPR-01 — How the pilot takes money (drafted separately)

**File: `project-control/decisions/DEC-MVP-PAYMENT.md`** — status
AWAITING_OWNER_SIGNATURE. That record proposes that the **MVP launches with
cash, on-account and Mada-at-counter, and that online card checkout is wired
after launch** once a gateway credential exists. Its reasoning: of the three
money-taking steps in the 33-step journey manifest, **two need no external
provider at all** — step 21 (payment at the counter) and step 33 (paying a
supplier) — because the counter tender list is already in the contract
(`packages/contract/src/entities/payment.ts` and `payment-method-line.ts`) and
carries **Mada, cash, Visa, Mastercard, credit card, bank transfer and cheque,
each with its Arabic label**. A Mada payment taken on the workshop's own card
terminal is recorded exactly like cash, through the workshop's existing merchant
arrangement. Only **step 7** — the customer paying by card inside the app or
portal, with no person at a counter — needs a gateway, and the implemented
adapter is **Moyasar**; HyperPay is not implemented anywhere in this tree, so
choosing it carries build cost. The record puts **three options** to you:
**A**, sign and launch on counter tenders; **B**, reject and hold the pilot
until online card works; **C**, reject and also switch provider to HyperPay,
which adds an adapter that does not exist. It also carries **three attached
sub-decisions** that need their own answers under B or C: which gateway, whether
the customer app is allowed to store cards (a separate, separately-unconfigured
tokeniser path — saving a card is a different risk conversation from charging
one once), and refund authority. **If you do nothing:** the gateway stays
`unconfigured`, a checkout answers unavailable, no payment row is written, and
the pilot has no in-app card payment — but the counter works. **If you reject**
and require online card checkout at launch, the pilot waits on a merchant
account and a live transaction (`EXT-004`). *One correction to that record
before you read it: it describes the refund sub-decision as row `D-145`, "itself
still OPEN". In `project-control/DECISIONS.md` as it now stands, D-145 is marked
**WITHDRAWN** — refund handling moved to the credit-note refunds implementation
and this row's table and routes were removed. The refund-authority question is
still a real question if you take an online card path; the row id cited for it
is stale.* Read the file before signing this line.

`SIGN / REJECT: ____________________  (name, date)`

## OPR-02 — Deferring the non-MVP external providers (drafted separately)

**File: `project-control/decisions/DEC-MVP-PROVIDER-DEFER.md`** — status
AWAITING_OWNER_SIGNATURE. That record proposes putting **eight external
providers out of MVP scope**: the insurer relationship itself, **Najm**,
**Taqdeer**, **Moroor / Absher**, **Elm Ertah**, **Mojaz**, the
**Sentry / metrics / alerts / RUM / synthetic monitoring** stack, and the
**on-premises OBD bridge**. The rule it applies is narrow and checkable: a
provider is needed for the MVP only when one of the 33 journey steps cannot
complete without it, and **no step names any of these eight**. For each one the
record states what is lost, what the user sees instead, and what re-enabling
would need — and the common answer to the middle question is the important one:
the system reports the check as unavailable and leaves the manual path visible.
**It never invents data.** Deferring therefore records an existing honest
refusal as intended, rather than leaving eight integrations sitting in the plan
as unfinished work nobody is building. **One of the eight is different from the
rest, and the record says so itself:** observability is flagged as *the* item on
the list the owner may want to reconsider before a real pilot, because it is the
only one that affects your ability to find out that something went wrong.
Deferred, a pilot failure is noticed by a person — from a screen, a report or
the server log — not by a monitor; no alert fires on its own, no metrics series
exists, and the staging `/health` and `/ready` 200s are a liveness answer, not
observability. **If you do nothing:** these providers stay unassessed, the
integration register stays unwritten, and Phase 5 stays BLOCKED. **If you
reject** the deferral for any one of them, that provider becomes MVP integration
work with no adapter to start from. Read that file before signing this line, and
read its observability section twice.

`SIGN / REJECT: ____________________  (name, date)`

## OPR-03 — Naming Moyasar and Unifonic as the MVP providers

There is a documented contradiction in the project: the **code** ships
boundaries for Moyasar (card payments) and Unifonic (SMS/OTP); the
**requirements baseline** names Stripe and Twilio. The recommendation is to
correct the baseline to name what the code implements. The alternative is to
write two new adapters against providers the pilot has no requirement for, or
to name neither, which takes two steps away from journeys the MVP has. All four
providers currently read `NOT_ASSESSED` in the journey manifest, so nothing is
yet committed either way. The pilot can run under the recommendation without
credentials, because the boundaries refuse honestly rather than faking: an
unconfigured provider answers `external_dependency_unavailable` with a 503, in
both languages. **If you do nothing:** the baseline and the code keep naming
different companies, which is finding R-12 of the 2026-11-14 audit and will
reappear at certification. **If you accept:**
`project-control/REQUIREMENTS_BASELINE.json` and
`project-control/mvp/MVP_JOURNEY_MANIFEST.json` are made to say the same thing,
and the `NOT_ASSESSED` marks become accepted providers each with an open
credential task (`EXT-004`, `EXT-005`). **If you reject** in favour of Stripe
and Twilio, two adapters must be built that do not exist today.
*Sources: `project-control/mvp/M0_SCOPE_AND_DECISIONS_2026-11-14.md` Part 3
Decision 3 and §2.4; `project-control/REQUIREMENTS_BASELINE.json`
(`knownGaps` → `BL-GAP-PROVIDERS`, disposition `deferred`);
`project-control/mvp/EXTERNAL_DEPENDENCIES.json`.*

`SIGN / REJECT: ____________________  (name, date)`

## OPR-04 — When the pilot is allowed to depend on ZATCA

ZATCA needs no provider decision — it is the statutory e-invoicing authority
and there is no alternative. What needs your decision is **when the pilot starts
depending on it**, and only you can supply what production depends on. The
sandbox is proven: a real call today cleared three standard documents, reported
three simplified documents, and was issued both a compliance CSID and a
production CSID (evidence:
`project-control/completion/evidence/ZATCA_SANDBOX_4018cb962f.log`, exit 0,
nothing stored). Production needs your real VAT registration number and an OTP
from the Fatoora portal, which is issued to the registered taxpayer and cannot
be obtained by anyone else. The mode is `ZATCA_MODE=off` today. **If you do
nothing:** the pilot runs with e-invoicing off, which means the billing
capability cannot be certified and any invoice the pilot raises is not cleared
with the authority. **If you accept:** you supply the VAT registration and
obtain the portal OTP, and a date is set at which the pilot's invoices become
real cleared invoices. **If you reject** — that is, choose to pilot with
e-invoicing off — record it, because it is a knowing decision to run a Saudi
workshop pilot outside the statutory invoicing path, and the pilot's invoices
must then be treated as non-statutory.
*Sources: `project-control/mvp/M0_SCOPE_AND_DECISIONS_2026-11-14.md` §2.4;
`project-control/completion/evidence/ZATCA_SANDBOX_4018cb962f.log`;
`project-control/mvp/MVP_FREEZE.md` §5.*

`SIGN / REJECT: ____________________  (name, date)`

## OPR-05 — Re-setting the two staging database secrets

`STAGING_DATABASE_ADMIN_URL` and `STAGING_DATABASE_URL` hold a truncated
connection string. No staging workflow can reach the database until they are
re-set, and only the holder of the repository's secrets can set them. This is
an action rather than a choice, but it is in this pack because nothing moves
without it and because a checklist exists so you do not have to guess the
shape: `deploy/stack/CONFIGURATION_CHECKLIST.md` validates both URLs by
shape — scheme, user, password, host, database, percent-encoding, distinct
roles — and prints no part of any value, so its output is safe to paste into a
run log. **If you do nothing:** `DEF-092` stays open and the staging path to
M4's smoke test stays blocked. **If you reject** — meaning you decide staging
is not part of the pilot's evidence — then say which environment is, because
the acceptance journeys have to run somewhere.
*Sources: `project-control/mvp/M0_SCOPE_AND_DECISIONS_2026-11-14.md` §2.4
(`DEF-092`) and Part 4; `deploy/stack/README.md` §3;
`deploy/stack/CONFIGURATION_CHECKLIST.md`.*

`SIGN / REJECT: ____________________  (name, date)`

## OPR-06 — Giving somebody a way to log in to staging

The staging API is live — `https://api.salisauto.app` answers 200 on both
`/health` and `/ready`. But **no human can sign in to it.** Staging has no demo
passwords, and the repository has no `STAGING_UAT_PASSWORD` secret. The
staging README is explicit that the `STAGING_DEMO_PASSWORD` secret is optional
and that without it the seeded accounts have *no* usable password, and that the
public `DEMO_PASSWORD` is never applied to this internet-facing database. The
consequence is concrete: no acceptance journey, no UAT, and no two-tenant run
can be performed on staging today. You have two ways to unblock it — supply a
UAT password as a repository secret, or authorize the *Staging DB setup*
workflow to seed demo accounts and set their password — and both are decisions
about exposing an internet-facing environment, which is why neither was taken
for you. **If you do nothing:** the pilot's acceptance evidence cannot be
produced anywhere, and the certification items in `R-13` stay unrecorded. **If
you accept:** name which of the two routes, and who receives the credential.
**If you reject** both, the alternative is creating a single real organization
and owner through the public sign-up path documented in
`deploy/stack/README.md` §4 step 3, with no demo data — which is slower but
exposes no shared password.
*Sources: `deploy/stack/README.md` §3 and §4;
`deploy/stack/CONFIGURATION_CHECKLIST.md`;
`project-control/RISK_REGISTER.json` (`R-13`).*

`SIGN / REJECT: ____________________  (name, date)`

## OPR-07 — The CI that has not run since October

Every GitHub Actions workflow fails to start with `startup_failure`, and nothing
has run since 2026-10-19. This is GitHub-side and needs your account, not a code
change. It matters less than it sounds: the release gate this project actually
reads is the local `release-gates.mjs`, which does not consult Actions, so the
gate results in `project-control/RELEASE_GATES.json` are unaffected. It matters
more than it sounds for staging, because the staging deploy and the staging
database setup are both workflows. **If you do nothing:** the staging deploy
cannot be run from CI, so OPR-05 and OPR-06 cannot be completed through the
intended path even once the secrets exist. **If you accept:** the Actions
startup failure is investigated on the GitHub side and CI resumes. **If you
reject** — deciding CI is not needed for the pilot — then the staging deploy has
to be performed by hand over ssh, and that path should be written down before
anyone attempts it under time pressure.
*Sources: `project-control/mvp/M0_SCOPE_AND_DECISIONS_2026-11-14.md` §2.4
(`DEF-091`); `project-control/RELEASE_GATES.json`.*

`SIGN / REJECT: ____________________  (name, date)`

---

# Class (c) — Organization-configuration values the system refuses to guess

A `[D]` is a business value a screen needs that the codebase may not invent: a
threshold, an interval, a period boundary, a price rule. Each one is a key with
**no default**. Until the organization sets it, the API reports the key as
unconfigured, and every screen that depends on it says so and names the
decision — it does not substitute a plausible number. That is deliberate, and it
is why the pilot can run with every one of these unset: no screen will ever
show you an invented figure.

**27 keys are open and uncontested**, grouped below into eight lines by module,
plus one line to resolve a contradiction in the register itself. Signing a
grouped line authorizes the values in that cluster to be entered through the
application; the individual key list for each is in
`project-control/DECISIONS.md`, which is the register of record. Rejecting a
line, or simply leaving a key unset, is a legitimate answer in every case — the
only consequence is that the feature it feeds stays absent and says so.

## OCF-01 — The financial year, the reporting time zone, and the workshop's clock

Three keys set the time frames every finance and operations report is read in:
which month the financial year starts in (`finance.fiscalYearStartMonth`, D-001),
which time zone weekday-and-hour reports are drawn in
(`bi.reportingTimeZone`, D-016), and which time zone the workshop itself keeps
(`hr.timeZone`, D-051). **If you do nothing:** the finance and BI screens offer
calendar periods only and no fiscal-year or year-to-date filter; the Business
Heatmaps grid is drawn in UTC and says so; and Live Service Tracking does not
judge whether a job is behind its booking, because it will not guess a zone.
Timestamps are stored in UTC either way, so nothing is lost or mis-recorded —
only the reading frame is missing.
*Source: `project-control/DECISIONS.md` rows D-001, D-016, D-051.*

`SIGN / REJECT: ____________________  (name, date)`

## OCF-02 — The six monthly KPI targets

Six numbers the KPI Dashboard compares each month's actuals against: monthly
revenue (`kpi.monthlyRevenueTargetHalalas`, D-010), job cards opened
(`kpi.monthlyJobsOpenedTarget`, D-011), average invoice value
(`kpi.averageInvoiceTargetHalalas`, D-012), collection rate
(`kpi.collectionRateTargetBps`, D-013), customer rating
(`kpi.customerRatingTargetTenths`, D-014) and net margin
(`kpi.netMarginTargetBps`, D-015). **If you do nothing:** the dashboard shows
every actual with no target beside it. The actuals are real and correct; there
is simply nothing to compare them to, and no screen invents a benchmark.
*Source: `project-control/DECISIONS.md` rows D-010 through D-015.*

`SIGN / REJECT: ____________________  (name, date)`

## OCF-03 — When a customer counts as lapsing, and when a first visit has converted

Two windows the CRM analysis needs: after how many days without an invoice a
customer counts as lapsing (`crm.lapsedCustomerDays`, D-017), and how many days
after a first workshop visit a further visit counts as that first visit
converting (`crm.firstVisitReturnDays`, D-018). **If you do nothing:** Customer
LTV Analysis labels nobody at risk, and First-Visit Conversion counts nobody as
converted and reports no rate. Both screens still show the underlying customer
and invoice history; only the derived judgement is absent.
*Source: `project-control/DECISIONS.md` rows D-017, D-018.*

`SIGN / REJECT: ____________________  (name, date)`

## OCF-04 — Reorder lead time and the service-reminder interval

How many days after an automatic reorder the goods are needed by
(`procurement.reorderLeadTimeDays`, D-030), and how many days after a vehicle's
last recorded service the next one is due (`portal.serviceIntervalDays`, D-050).
**If you do nothing:** drafted requisitions carry no needed-by date and the Parts
Auto Reorder screens say the lead time is not configured; and the customer
portal's service reminders list upcoming appointments only, showing no due date.
One limitation worth knowing when you set D-050: mileage-based reminders are not
offered at all, because no odometer reading is recorded at each service — the
interval can only be in days.
*Source: `project-control/DECISIONS.md` rows D-030, D-050.*

`SIGN / REJECT: ____________________  (name, date)`

## OCF-05 — Compliance, quality and who may see what

Four items that are part threshold and part access policy: how many days before
a tool's calibration date it counts as due soon
(`quality.calibrationDueSoonDays`, D-070); what the environmental permit allows
per month by waste type (`environment.monthlyWasteLimits`, D-071); who may see
and record the compliance, quality and safety registers (D-072); and who may see
that AI automations ran (D-182). The last two are different in kind from the
rest: both are recorded as **proposed and in force until confirmed**, meaning a
role matrix is already operating that you have not approved. **If you do
nothing:** Equipment Calibration shows valid and overdue only; Environmental
Compliance shows collected quantities with no permit limit to compare them to;
and two access matrices stay in force unconfirmed, which is the item here that
most deserves a reading rather than a signature — an unconfirmed access rule is
still an access rule.
*Source: `project-control/DECISIONS.md` rows D-070, D-071, D-072, D-182.*

`SIGN / REJECT: ____________________  (name, date)`

## OCF-06 — The margin band for price suggestions

The lowest and highest gross margin on a part's sell price the organization
targets (`pricing.targetMarginMinBps`, D-212; `pricing.targetMarginMaxBps`,
D-213). **If you do nothing:** Dynamic Pricing and the Intelligent Price
Optimizer show cost, sell price and the resulting margin, and suggest no price.
One safeguard holds whatever you decide: a suggestion is never applied
automatically — a price changes only when a person updates the part.
*Source: `project-control/DECISIONS.md` rows D-212, D-213.*

`SIGN / REJECT: ____________________  (name, date)`

## OCF-07 — Check-in policy and who may assign work

Seven keys covering how a car is taken in and how a job is assigned: whether
check-in requires a walkaround photo (D-090) or a recorded exterior condition
(D-091), whether it offers add-on suggestions (D-092), whether a late arrival
needs approval (D-093), which roles may assign a job card and set its expected
duration (D-094), whether a missing duration is auto-filled from this garage's
own median for that service (D-095), and which roles may approve a technician's
request for more parts (D-096, decided on 26 December 2026: a new workshop starts
with owner, manager and storekeeper). **If you do nothing:** check-in proceeds with no
photo and no condition record, no add-ons are suggested, late arrivals are not
separately gated, the assign route is governed by the `jobcards:e` permission
alone, nothing is auto-filled. A workshop created before the D-096 decision has no
approvers until the defaults backfill runs or it sets its own list; until then the
approve and decline routes refuse and name D-096. One rule is fixed regardless: the
technician who requested the parts may never approve their own request,
whatever role they hold.
*Source: `project-control/DECISIONS.md` rows D-090 through D-096.*

`SIGN / REJECT: ____________________  (name, date)`

## OCF-08 — How long database backups are kept

Two documents in this repository disagree: `business-continuity.md` §4.1 says 30
days for the daily full dump, `backup-recovery.md` §3.2 says 90 days for
production. This one is **not** an organization setting — a dump holds every
tenant's data, so the retention period is a platform decision and cannot be set
per garage. **If you do nothing:** the Backup and Data Backup screens show the
retention period as not decided and name D-160, and the documented conflict
stands. **If you accept:** name one figure, and the losing document is
corrected rather than left to be found later by someone restoring under
pressure.
*Source: `project-control/DECISIONS.md` row D-160; `docs/BACKUP_RESTORE.md`.*

`SIGN / REJECT: ____________________  (name, date)`

## OCF-09 — Confirming the workshop stage gates you already decided

This is the lightest line in the pack: it asks you to confirm that a decision
you made four weeks ago still stands. On **30 October 2026** the eight workshop
stage gates and the QC checklist were recorded as DECIDED by the owner
(`tazamohd`) as product policy — the gates **on**, the same as unset, and the
standard six QC items: hold at inspection until a finding is checked (D-214),
wait for shop approval and customer signature before repair (D-215), hold at
repair while a timer or hold is open (D-216), hold at delivery until an invoice
is issued (D-217), keep the card open until invoices are paid and delivery is
signed off (D-218), require a recorded QC result before leaving quality check
(D-219), the six-item checklist (D-220), and a gate pass only once every invoice
is paid in full (D-221). **You are not being asked to fix anything here.** Until
today each of those eight ids also appeared a second time in
`project-control/DECISIONS.md` as a duplicate row reading OPEN, so the register
stated both things at once and over-reported what was outstanding by eight.
**That was repaired on 2026-11-21:** the eight pairs were verified identical
except for the status cell, and only the OPEN duplicates were deleted — the
owner's recorded decisions were not touched. The register now holds exactly
**27 rows with status OPEN**, which is the figure used throughout this pack.
That was a ledger repair, not a decision, and it needs no signature. What is
left for you is one question: does the 30 October policy still stand as product
policy? **If you do nothing:** it stands as recorded; nothing is blocked and
nothing is contradictory. **If you want a change:** name which of the eight,
because a garage can still switch any of them individually through
`PUT /org-decisions/:key` — and one of them, D-221, is specifically the switch
that lets a car leave on account for a fleet or insurance customer.
*Source: `project-control/DECISIONS.md` rows D-214 through D-221 (DECIDED
2026-10-30 by the owner, `tazamohd`) and row D-222 (DECIDED, owner,
30 Oct 2026); duplicate OPEN rows for D-214–D-221 removed 2026-11-21 as a
ledger repair.*

`SIGN / REJECT: ____________________  (name, date)`

---

# Class (d) — The requirements-baseline countersignature

## OBL-01 — Countersigning the requirements baseline

This is the one item that is a signature rather than a choice of options, and it
is the gate release certification waits on. The baseline
(`project-control/REQUIREMENTS_BASELINE.json`, version 1.0, 2026-10-03) traces
**13 requirement units, all 13 implemented**, against an Approved PRD
(`SA-REQ-PRD-001`) and an Approved SRS (`SA-REQ-SRS-001`) covering 93 functional
requirements and 23 golden paths, with **5 non-functional units, 5 deferred
exclusions and 6 named gaps — none of them blocking**. The six gaps are named
rather than hidden: incomplete endpoint-to-test matching, incomplete lifecycle
transition declarations, unverified external providers, PDPL and ZATCA legal
sufficiency (which is counsel's opinion, not engineering's), unsourced market
and pricing figures, and subordinate functional documents still in Draft
beneath an Approved PRD and SRS. The signature block currently reads
`countersignature: PENDING`, `countersignedAt: null`, `decision: PENDING`, with
the owner recorded as `tazamohd`, and the artefact itself carries the note that
an agent must not fabricate it. Your three options are the ones the artefact
defines: `ACCEPT_RC_SCOPE_WITH_NAMED_GAPS`, `REQUEST_CHANGES`, or `REJECT`.
**If you do nothing:** risk `R-13` stays open — gates hold 14 of 14, but the
external pentest, the UAT run with a pilot workshop, this countersignature and
the go/no-go meeting are all unrecorded, and release certification cannot
complete. **If you accept with named gaps:** the six gaps above are accepted on
the record as known and non-blocking, which is a statement you are making, not
one the repository can make for you. The procedure for recording it is in
`docs/30_RELEASE_CERTIFICATION/REQUIREMENTS_BASELINE_SIGNOFF.md` §9 — set
`countersignature` to `COUNTERSIGNED`, `countersignedAt` to a timestamp, and
`decision` to one of the three options, in both the document and the JSON.
*Sources: `project-control/REQUIREMENTS_BASELINE.json` (`signoff`,
`knownGaps`, `traceSummary`);
`docs/30_RELEASE_CERTIFICATION/REQUIREMENTS_BASELINE_SIGNOFF.md` §9;
`project-control/RISK_REGISTER.json` (`R-13`, open, owner `owner`).*

`SIGN / REJECT: ____________________  (name, date)`

---

# What I could not decide for you, and why

**The three named scope decisions (OSP-01, OSP-02) and the provider decision
(OPR-03).** Each has a recommendation with evidence behind it, and each was
deliberately left unaccepted by the document that drafted it. A recommendation
is an argument; acceptance is an act of authority, and it is yours.

**Naming people (OSP-03).** 143 screens have no owner. The register can hold any
name you put in it and can hold none; it cannot invent one. No measurement
produces a person.

**What "verified" means (OSP-04).** This is a definition, not a fact. The
registers currently infer verification from a CI job name; the release evidence
expects a stored run. Which of those two the project means is a choice about the
standard of proof, and choosing it decides how much evidence has to be
regenerated. An agent picking the cheaper definition would be marking its own
homework.

**Anything requiring your identity or your money.** The Fatoora portal OTP is
issued to the registered taxpayer. The VAT registration is yours. A merchant
account for a payment gateway is opened by the business, not by its software.
These are not gaps in the code.

**Setting any secret (OPR-05, OPR-06, OPR-07).** The two truncated staging
database URLs, a staging UAT password, and the GitHub-side Actions failure all
need credentials held by you. I confirmed what is missing and that
`https://api.salisauto.app` answers 200 on `/health` and `/ready`; I did not
and could not supply a value, and authorizing a shared password on an
internet-facing environment is a decision about exposure, not a configuration
step.

**Every `[D]` value in class (c).** These exist precisely because the codebase
refuses to invent them. Choosing a revenue target, a lapse window or a margin
band on your behalf would reintroduce the invented-number problem the whole
`org_decisions` mechanism was built to prevent. The system's refusal is the
feature.

**The two decisions drafted elsewhere (OPR-01, OPR-02).** Their reasoning
belongs to those records. Both `DEC-MVP-PAYMENT.md` and
`DEC-MVP-PROVIDER-DEFER.md` are on disk and both read
AWAITING_OWNER_SIGNATURE. I summarized each in one paragraph and gave it a
signature line so this pack is complete in one sitting; I did not write those
files and did not restate their evidence. Where I noticed a citation in one of
them that the register no longer supports — the refund row `D-145`, described
there as OPEN and now marked WITHDRAWN — I said so in the item rather than
repeating it.

**One thing I corrected rather than decided.** Two documents point at
`project-control/mvp/MVP_SCOPE_AND_ACCEPTANCE.md`, which does not exist; the
scope document is at `docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md`. The
citations in this pack use the real path. That is a reference fix, not a
decision, and the originating documents still carry the broken path.

**And one count I did not reconcile.** The open-blocker set has moved since the
M0 document described it: `project-control/BLOCKERS.json` (2026-11-20) now
reads 4 open — `BLK-004` (down from 5 mock-only capabilities to 1), `BLK-006`,
`BLK-009` and `BLK-010` (49 unreachable screen files, down from 57) — and
`BLK-012` and `BLK-013` are no longer in it. Whether those left the list
because they were fixed or because a detector changed is not something I
established, and it bears on OSP-04. I did not fold it into any signature line,
because signing a scope against a blocker set whose movement nobody has
explained would make this pack the place that laundered it.

---

**Nothing in this document is signed.** Twenty-five lines await a name and a
date. The status line at the top of this file stays `AWAITING_OWNER_SIGNATURE`
until you change it.
