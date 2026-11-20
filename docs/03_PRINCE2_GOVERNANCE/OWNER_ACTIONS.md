# Owner actions

**Status:** NORMATIVE · **Owner:** Project owner (executive) · **Rolled up:** 2026-10-01 · **Reconciled:** 2026-11-18 (OA-14 host/SMS state re-checked against [LEGAL_REVIEW_REQUIRED.md](../../LEGAL_REVIEW_REQUIRED.md) and the [production checklist](../29_OPERATIONS_DEVOPS/PRODUCTION_SETUP_CHECKLIST.md); the open-item handoff with per-item evidence, dependencies and stop conditions is [LAUNCH_EVIDENCE_RECONCILIATION_2026-11-18.md](../30_RELEASE_CERTIFICATION/LAUNCH_EVIDENCE_RECONCILIATION_2026-11-18.md)) · **Next review:** each time a batch merges

This is every open item across all tracks that only the owner can close. Engineering
work that an agent can do is not listed here. It lives in the blockers, defects and
findings registers.

- **[H] Human action.** A thing only the owner, or someone the owner delegates, can do.
  Examples: rotate a credential at a provider, change a GitHub setting, sign something.
- **[D] Decision.** A choice only the owner can make. Engineering is blocked or guessing
  until it is made.

| Status | Meaning |
|---|---|
| `OPEN` | Nobody has acted yet. |
| `IN PR` | The engineering half is done in an unmerged pull request. The owner half is still open. |
| `BLOCKED` | Waiting on another owner action, which is named. |
| `WAITING` | No action is needed until a named trigger happens. |
| `REPORTED` | Said to be done, but the register that should record it has not been updated. Confirm it, then update the register. |

**Sources rolled up:**

- this repository at `main`;
- the Batch 1–3 pull request, [tazamohd/SalisAuto-Unified#50](https://github.com/tazamohd/SalisAuto-Unified/pull/50), and its "Owner actions" list;
- the other open pull requests;
- [`RISK_REGISTER.json`](../../project-control/RISK_REGISTER.json), [`RELEASE_GATES.json`](../../project-control/RELEASE_GATES.json), [`BLOCKERS.json`](../../project-control/BLOCKERS.json) and [`SECRET_ROTATION_LOG.json`](../../project-control/SECRET_ROTATION_LOG.json);
- [`LEGAL_REVIEW_REQUIRED.md`](../../LEGAL_REVIEW_REQUIRED.md) and its sub-processor register;
- the workflow files under `.github/workflows/`.

When a track adds an [H] or [D] item, it adds a row here in the same change.

## Summary

| Area | Open [H] | Open [D] | Waiting or blocked | Reported, to confirm |
|---|---|---|---|---|
| Security incident (DEF-001) | 1 (OA-08 follow-up) | 0 | 0 | 0 |
| Platform, CI and environments | 3 | 1 | 2 | 1 |
| Release gates (per gate group) | — | — | 2 | — |
| Pull requests awaiting the owner | 2 | 0 | 0 | 0 |
| Legal, privacy and sub-processors | 3 | 7 | 3 | 0 |
| Documentation | 0 | 2 | 0 | 0 |
| **Total (OA items)** | **9** | **12** | **5** | **2** |

## Do first: dated or blocking everything else

| ID | | Action | Deadline or effect | Status |
|---|---|---|---|---|
| OA-01 | [D] | Decide whether to notify SDAIA under PDPL about the public database dump (DEF-001) | Decision recorded 2026-10-01: **notify** | `DONE` (decision) — filing reference owed |
| OA-10 | [H] | Restore GitHub Actions runners: **Settings → Billing and plans → Actions** | Since the repository went private, every CI check fails in about 2 seconds with no steps run. No gate can be decided until this is fixed | `OPEN` |
| OA-02 | [H] | Purge `audits/slsdb.sql` from git history on every branch, and from forks and mirrors | Residual risk accepted 2026-10-01; tip is clean; history still carries the blob | `ACCEPTED_RISK` |

## Security incident — DEF-001, the public database dump

The incident record and the purge runbook are `docs/19_SECURITY/INCIDENT_2026-09-25_PUBLIC_DB_DUMP.md`. The rotations are `ROT-001` to `ROT-004` in `project-control/SECRET_ROTATION_LOG.json`. Owner decisions of 2026-10-01 are recorded in both; `DEF-001` is closed in `project-control/DEFECTS.json`.

| ID | | Action | Evidence | Status |
|---|---|---|---|---|
| OA-01 | [D] | PDPL (SDAIA) breach-notification decision. Record the decision and its reasoning either way | Decision recorded 2026-10-01: **notify**. Incident doc § Notification decision | `DONE` — decision recorded; filing reference still owed when SDAIA acknowledges |
| OA-02 | [H] | History purge of `audits/slsdb.sql`, then ask GitHub Support to drop cached views | Residual risk **accepted** by owner 2026-10-01 under private-repo containment (DEF-001 resolution). Purge/Support not obtained | `ACCEPTED_RISK` — recommended follow-up, not open gate |
| OA-03 | [H] | `ROT-001`: rotate the SALIS-GMS `SESSION_SECRET` in every environment still running GMS, or record that GMS is decommissioned | `SECRET_ROTATION_LOG.json` ROT-001: decommissioned, recorded 2026-10-01 | `DONE` |
| OA-04 | [H] | `ROT-002`: rotate every other credential in the tracked GMS `.env`, starting with the Neon database password | ROT-002 confirmed by owner 2026-10-01 | `DONE` |
| OA-05 | [H] | `ROT-003`: reset the passwords of the 7 demo accounts in every system where they exist | ROT-003 confirmed by owner 2026-10-01 | `DONE` |
| OA-06 | [H] | `ROT-004`: rotate the `neondb_owner` credentials, and force password resets for the 370 affected users if that database still serves anyone | ROT-004 confirmed by owner 2026-10-01 | `DONE` |
| OA-07 | [D] | Decommission the legacy SALIS-GMS on Replit and Neon (sub-processors SP-06 and SP-07), or keep it and bring it under the DPA. Either choice also settles OA-03 | ROT-001 records GMS as decommissioned (owner 2026-10-01). Sub-processor register still needs the legal row updated | `DONE` for OA-03; register update remains under legal items |
| OA-08 | [H] | Find and take down the public copies named as exposure sources: the `mnus/CDX/gpt` repositories and the `import/*` branch histories | Not done; not a gate condition under 2026-10-01 residual-risk acceptance | `OPEN` — recommended follow-up |
| OA-09 | [H] | Confirm the repository is private, and close risk R-04 in the register | GitHub API 2026-10-01: `private: true`. R-04 set `mitigated` in `project-control/RISK_REGISTER.json` | `DONE` |

## Platform, CI and environments

| ID | | Action | Evidence | Status |
|---|---|---|---|---|
| OA-10 | [H] | Fix Actions billing so CI gets runners | #50 owner actions | `OPEN` |
| OA-11 | [H] | Apply the branch-protection ruleset | `docs/29_OPERATIONS_DEVOPS/BRANCH_PROTECTION.md` in #50 | `OPEN` |
| OA-12 | [H] | Correct the `HOSTINGER_FTP_SERVER` secret. The company-site deploy fails DNS resolution (`EAI_AGAIN`) even after two updates. When it deploys, remove the temporary debug step | `.github/workflows/deploy-hostinger.yml` | `OPEN` |
| OA-13 | [H] | Connect the GitHub account to the agent environment, or close R-02 if cloud sessions can already push. The Batch 11 session pushed its own branch | R-02 in [`RISK_REGISTER.json`](../../project-control/RISK_REGISTER.json) | `REPORTED` |
| OA-14 | [D] | Choose the production host and region for the API and database (SP-11). **Decided by the owner 2026-11-12: every sub-processor must be authorized in the Kingdom; SP-11 is Google Cloud in the Dammam region (`me-central2`), purchased through the reseller CNTXT, and SP-08 is Unifonic for SMS.** What is left is human rather than a decision — sign the CNTXT contract and get Unifonic's residency claim in writing. The same constraint the same constraint now puts SP-01 (Vercel), SP-02 (GitHub), SP-03 (Hostinger), SP-04 (Google Fonts) and SP-14 (AI model provider) out of compliance — each needs an in-Kingdom replacement or a recorded lawful-transfer basis | [Sub-processor register](../../LEGAL_REVIEW_REQUIRED.md); item 3 of the legal checklist; [production checklist](../29_OPERATIONS_DEVOPS/PRODUCTION_SETUP_CHECKLIST.md) Step 0 | `OPEN` — host and SMS vendor chosen; CNTXT contract, SP-12 to SP-14, and the five non-KSA parties outstanding |
| OA-15 | [H] | Run a backup and restore drill against a real environment, and commit its record, to settle RB-12 | [Release gates](../30_RELEASE_CERTIFICATION/RELEASE_GATES.md) RB-12 | `BLOCKED` on OA-14 |
| OA-16 | [H] | Provide the gate run with a Postgres that has an owner role and a non-superuser role (`DATABASE_URL`, `DATABASE_ADMIN_URL`, `JWT_SECRET`) — in CI as well as locally | Local run 2026-10-01 satisfied this (docker `salis-app` role, RLS in force; suite 2263/2290, mapped gates PASS). CI still cannot get runners (OA-10) | `OPEN` for CI; local evidence recorded |

## Release gates

The gates are owned by `project-control/release-gates.mjs`. The owner does not set a
gate. The owner removes whatever stops the check from running.

| Gate | What stops it | Owner item | Status |
|---|---|---|---|
| RB-01, RB-02 (no P0 or P1 defect open) | Closed once DEF-001 is closed on recorded owner decisions (private repo, residual history risk accepted, rotations confirmed, PDPL notify decision recorded) and no other open item grades P0/P1 | DEF-001 closed 2026-10-01 | **Cleared** — gates PASS on 2026-10-01 re-run |
| RB-04 to RB-08, RB-11, RB-14 | Server suite must run under a non-superuser app role | Local Postgres `salis_app` (not superuser, not BYPASSRLS) + missing `@anthropic-ai/sdk` installed | **Cleared locally 2026-10-01** — all mapped assertions PASS; CI path still needs OA-10/OA-16 |
| RB-09 (no critical security vulnerability) | `npm audit` must run in each workspace | npm audit ran 2026-10-01 (Windows `.cmd` spawn fixed in release-gates.mjs) | **Cleared** — 0 critical; high advisories are non-production |
| RB-12 (backup restore drill) | There is no real environment / drill record | OA-14, OA-15 | `BLOCKED` |
| Certification report 2026-10-01 | Measurement from gate output + owner sign-offs | `docs/30_RELEASE_CERTIFICATION/CERTIFICATION_REPORT_2026-10-01.md` | Recorded — **not certifiable** (RB-12 UNCHECKABLE; other [H] open) |

## Pull requests awaiting the owner

| ID | | Action | Status |
|---|---|---|---|
| OA-17 | [H] | Review the open feature pull requests: [#34](https://github.com/tazamohd/SalisAuto-Unified/pull/34) (BLK-013 scope), [#57](https://github.com/tazamohd/SalisAuto-Unified/pull/57) (Arabic 2030 landing page) and [#58](https://github.com/tazamohd/SalisAuto-Unified/pull/58) (brand kit round 2) | `OPEN` |
| OA-18 | [H] | Review and merge [#50](https://github.com/tazamohd/SalisAuto-Unified/pull/50) (Batches 1–3). It carries the incident record, the rotation log, the defect ledger and the branch-protection document this list cites. It shows `unstable` only because CI cannot get runners (OA-10) | `OPEN` |

## Legal, privacy and sub-processors

Items 1 to 7 are numbered as in [`LEGAL_REVIEW_REQUIRED.md`](../../LEGAL_REVIEW_REQUIRED.md). SP-numbers refer to its sub-processor register.

| ID | | Action | Source | Status |
|---|---|---|---|---|
| OA-19 | [H] | Supply the registered legal entity name, CR number and registered address for the Terms and the Privacy Policy | Item 1 | `OPEN` |
| OA-20 | [D] | Decide whether a named DPO or privacy contact is required, and who it is | Item 2 | `OPEN` |
| OA-21 | [D] | Confirm or remove each IN USE and HELD DATA sub-processor (SP-01 to SP-07). For each one kept, give the contracting entity, the region and the transfer safeguard | Item 3, sub-processor register | `OPEN` |
| OA-22 | [D] | Choose vendors for SMS, payments, email, object storage and any AI model (SP-08, SP-09 and SP-12 to SP-14) before production data exists | Sub-processor register | `OPEN` |
| OA-23 | [D] | Correct the DPA before it is sent to anyone. It names Stripe while the product names HyperPay (SP-09, SP-10), and it claims KSA hosting with no host chosen (SP-11) | [`data-processing-agreement.md`](../legal/data-processing-agreement.md) §4.1 | `OPEN` |
| OA-24 | [D] | Self-host the fonts on the company site, or disclose Google Fonts. Today every visitor's IP address goes to Google before any consent is given (SP-04) | Sub-processor register | `OPEN` |
| OA-25 | [H] | Confirm that `info@salisauto.sa`, `+966112345678` and `hello@salisco.sa` are real, monitored channels, and name the mailbox provider that receives demo requests (SP-05) | Item 4; SP-05 | `OPEN` |
| OA-26 | [D] | Choose the canonical production domain. The sitemap, `robots.txt` and canonical URLs assume `salisauto.sa`, while the app is served at `salisauto.app` | "Related: origin domain" in the legal checklist; commit `2f0cce90` | `OPEN` |
| OA-27 | [H] | Supply the VAT registration number and the invoicing details for the platform's own commercial terms | Item 5 | `WAITING` for final pricing |
| OA-28 | [D] | Approve replacement wording for the public Privacy Policy, which tells visitors to "see LEGAL_REVIEW_REQUIRED.md". It is an internal filename on a public page | `app/src/screens/public/PrivacyPolicy.tsx`; sub-processor register step 5 | `OPEN` |
| OA-29 | [H] | Name the vendors in the Cookie Policy the moment any analytics or cookie-setting vendor is integrated | Item 6 | `WAITING` (no vendor yet) |
| OA-30 | [H] | Obtain qualified Saudi counsel's sign-off on the legal pages, the DPA and the sub-processor list | Item 7 | `OPEN` |
| OA-31 | [H] | Before any specific promotion is republished, supply its start and end dates, eligibility, branches, redemption rules, exclusions and terms link | "Related: promotions" in the legal checklist | `WAITING` for an offer |

## Documentation

| ID | | Action | Source | Status |
|---|---|---|---|---|
| OA-32 | [D] | Agree whether `docs/legal/` moves into `26_LEGAL_COMPLIANCE/`. Its content is legally owned, so the migration keeps it in place until the owner agrees | [Migration ledger](../00_DOCUMENT_CONTROL/MIGRATION_LEDGER.md), `legal/` rows | `OPEN` |
| OA-33 | [D] | Ratify the `ARCHIVE` dispositions (`unification/`, `research/`) and the four `UPDATE` reviews (`MASTER_SRS.md`, `MASTER_GAP_REPORT.md`, `components.md`, `domains.md`) before they are executed. Archiving the only record of a decision cannot be undone by a later reader | [Migration manifest](../00_DOCUMENT_CONTROL/DOCUMENTATION_MIGRATION_MANIFEST.md) | `OPEN` |

## Deliberately not listed

These are open, but an agent can close them without the owner:

- BLK-013: rendered capabilities with no backend collection.
- DEF-007 to DEF-009.
- The RTL and brand findings.
- Risks whose owner in the register is an agent number (R-05, R-06, R-07, R-10, R-11).

They are tracked in [`BLOCKERS.json`](../../project-control/BLOCKERS.json), the defect ledger in #50 and [`RISK_REGISTER.json`](../../project-control/RISK_REGISTER.json). Putting them here would make this list too long to act on.

[← PRINCE2 governance](README.md) · [Documentation index](../00_DOCUMENT_CONTROL/DOCS_INDEX.md)
