# SALIS AUTO — Release Plan

**Last reviewed:** 2026-12-27 against `origin/main` 85d44303d

Waves, gates and the certification model. Live state is in
`project-control/STATUS.json`, `RELEASE_GATES.json` and `BLOCKERS.json`; this
page is the policy those files are measured against. Where the two
disagree, the files are right.

---

## Where we are (2026-12-27)

The build waves have landed: every registered capability renders with no
placeholder and none is fixture-only (`STATUS.json`). What remains is integration
with outside providers and certification.

**Not certifiable yet.** The last recorded gate run (`RELEASE_GATES.json`,
2026-12-22) reports `certifiable: false`:

- **RB-10 (exposed secret) is recorded as failing**, because ROT-006 and ROT-007
  were unrotated on that date. The owner confirmed on 2026-12-26 that those keys
  are revoked, and `SECRET_ROTATION_LOG.json` closes both. The gates have to be
  run again before RB-10 can be read as passing.
- **Human sign-offs are unrecorded** (risk R-13): the requirements baseline
  countersignature, the external penetration test, UAT with a pilot workshop and
  the go/no-go decision.
- **The repository is public** (risk R-04, open again).
- **Test layers still owed** are listed in `MASTER_TEST_STRATEGY.md`.

Target launch: 22 February 2027 (`project-control/decisions/DEC-MVP-PAYMENT.md`).

---

## Waves

| Wave | Content | Exit |
|---|---|---|
| **W0** | Registry, control system, gates | Regenerates cleanly; gap report accurate |
| **W1** | UI foundation · backend + schema + RLS · auth and authz · test harness | Contracts stable and merged. **Critical path** — ten product agents wait here |
| **W2** | Ten product domains against real endpoints | Every domain capability implemented |
| **W3** | Mobile, tablet, Arabic/RTL, accessibility, security, performance | Sweeps current with W2, not queued behind it |
| **W4** | Full regression, golden paths, chaos | No regression carried forward |
| **W5** | Restore drill, staging, certification | Every gate passes |

The original estimate was 265 engineer-days, with W1 as the critical path.

---

## Gates

Run before any merge. CI runs the same checks and more.

```bash
# in app/
npm run gates             # registry, no-fake, tokens, i18n, a11y, layers and the other static gates
npm run typecheck
npm test
npm run build
npm run smoke
npm run golden

# in server/ (needs PostgreSQL)
npm run typecheck
npm test
npm run rbac-lab          # persona matrix

# in the repository root
node tools/docs/check.mjs
node project-control/release-gates.mjs
```

The ratchets (`project-control/BASELINE.json`) are deliberately not all
zero-gates yet. A gate that fails on every run gets switched off within a day;
one that forbids regression is obeyed. They become zero-gates at W5 via
`--strict`.

---

## Certification

Twenty-two categories, each scored out of 10, **each requiring ≥ 9.5**:

Architecture · UI/UX · Desktop · Tablet · Mobile · Arabic/RTL · Backend · Data ·
Mini ERP · ERP · Portals · Website · AI · Integrations · RBAC · Security ·
Accessibility · Performance · Testing · Observability · Recovery · Documentation

A strong category never compensates for a weak one. Security and business
integrity cannot be averaged away.

### Absolute blockers

Any one of these means not ready, whatever the scores say:

P0 or P1 defect · critical golden-path failure · cross-tenant access ·
unauthorized financial operation · financial or inventory corruption ·
authentication bypass · critical security vulnerability · exposed secret ·
major data-loss path · failed backup restore · broken critical mobile workflow ·
broken invoice or payment workflow

### Final sweep

Before certification, the repository is searched for `TODO`, `FIXME`, `XXX`,
`PendingScreen`, "Coming Soon", "Not Implemented", `placeholder`, `console.log`,
empty handlers, unexplained disabled buttons, fake API responses, hardcoded
permissions, hardcoded colours, duplicate components, unused and orphan routes.
Every hit is resolved or documented — none is ignored.

### The report

`docs/SALIS_AUTO_FINAL_PRODUCTION_CERTIFICATION.md`, generated from the registry
and CI artefacts, never hand-written: coverage per surface and dimension,
security findings, integrity status, suite results, open defects, known
limitations, blockers, final score.

**10/10 — PRODUCTION READY** is stated only when the evidence supports it, and
never on route coverage alone. A beautiful UI with broken persistence is not
10/10. A working backend with broken mobile is not 10/10. A complete desktop app
missing its portals is not 10/10. A complete app with untested recovery is not
10/10.

---

## Progress and remaining estimate — as of tranche 4-A (2026-08-12)

> **Historical snapshot.** Kept for the estimate's reasoning. For current state read "Where we are" above.

**Where the build is.** 155 of 402 routes render real, connected screens (38%);
app 697 tests, server 274, both ratchet gates at baseline. Done and verified:
the registry and gate system; the foundation UI (modal, form, six shells, state
kit); the backend — schema, RLS, JWT auth, server-side RBAC, audit, concurrency
and idempotency; and the connected domains — the workshop check-in→delivery
chain, customer/vehicle, invoicing/payments, inventory with server-enforced
movements, the accounting surfaces, CRM detail, the technician and customer
portals, and the public Tier-A site. In flight: the backend fill (4-A, CRM and
fleet writes).

**What remains**, estimated against the Part 10 day model (one senior
full-stack engineer):

| Bucket | ~Eng-days |
|---|---|
| Backend fill — F-022/27/28/29 + greenfield insurance/fleet/loans/HR schema, seed, RLS | 18 |
| Wire the CRM/finance/workshop CTAs to the new endpoints | 5 |
| HR, insurance, fleet, loans screens | 11 |
| AI hub + Administration (~27 screens) | 14 |
| Remaining portals — supplier, kiosk, call-centre | 9 |
| Website Tier B/C + landing sections + SEO + analytics | 12 |
| 175 feature-map screens (7 tranches) | 28 |
| Integrations, files, notifications, search, print/PDF | 14 |
| Security suite, accessibility, performance budgets | 12 |
| Responsive / tablet / Arabic-RTL certification sweep | 18 |
| Full test suites — contract, golden paths, visual regression, integrity | 16 |
| Backup/DR drill, CI/CD, staging, certification report | 12 |
| **Total remaining** | **≈ 169** |

**Translations of that ≈169 engineer-days:**
- **Solo senior full-stack engineer:** ~33 working weeks (~7.5 months).
- **Three-person team** (2 frontend, 1 backend): ~16 weeks (~3.5–4 months) —
  the Part 10 3× ratio.
- **This multi-agent build:** ~20–25 more tranches. Product screens parallelise
  at ~20/tranche across four non-contending domain agents; the **backend is
  serial** (registry/schema/seed are single shared files, ~3–4 sequential
  slices); hardening + certification add ~6–8 tranches. At the observed cadence
  — roughly 1–3 tranches per working session, paced by usage limits and the
  manual bundle handover — that is on the order of **10–20 more sessions** of
  the size run so far.

**Not counted in agent time — hard external dependencies.** The integrations
(ZATCA, payment, SMS, WhatsApp, email, OIDC, maps, OBD) cannot reach *live*
without credentials the user provisions; until then they ship complete —
adapter, mocked contract, failure states — at registry status
`EXTERNAL_DEPENDENCY`, never claimed live (§40). Certification also needs
provisioned hosting and a real backup/restore drill. These set a floor the code
cannot move on its own.

The single biggest lever on elapsed time is the backend serial bottleneck: every
product domain that needs new persistence waits behind one backend agent, which
is why tranche 4 is backend-first.

---

## Open items outside the code

As of 2026-12-27. Each needs the owner; no agent can close it.

- **Decide the repository's visibility.** GitHub's API reported it `public` on
  2026-12-27. The options are in risk R-04.
- **Countersign or reject the requirements baseline**
  (`project-control/REQUIREMENTS_BASELINE.json`, `signoff`).
- **Commission the external penetration test** (`docs/19_SECURITY/PENTEST_SCOPE.md`)
  and **UAT with a pilot workshop** (`docs/27_TESTING_VALIDATION/UAT/`).
- **Re-enter `STAGING_DATABASE_URL` and `STAGING_DATABASE_ADMIN_URL`**, which
  hold truncated values (DEF-092), so no staging database workflow can connect.
- **Get the Arabic text signed off** by a native reviewer (DEF-013).
- **Provider credentials** are still needed before an integration leaves
  `EXTERNAL_DEPENDENCY`; the registry lists each with its blocker.

Closed since the August version: the three chat-exposed GitHub tokens were
replaced (BLK-003), every entry in `SECRET_ROTATION_LOG.json` is closed (ROT-006
and ROT-007 on the owner's statement, not checked at the providers), secret
scanning runs in CI, and cloud sessions push their own branches (risk R-02).
