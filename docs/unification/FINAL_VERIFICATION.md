# FINAL_VERIFICATION

Commands run in this session, their results, and the release recommendation that follows from
them. Nothing here is marked passing without output that was actually observed.

**Environment:** Windows 11 · Node 26.2.0 (CI pins 22) · PostgreSQL 16 in Docker
(`salis-postgres`, non-superuser role `salis_app`) · repo at
`C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified`, branch `main`.

---

## 1. Gates run, with results

| # | Command | Result |
|---|---|---|
| 1 | `cd app && npm ci` | ok |
| 2 | `cd packages/contract && npm ci` | ok |
| 3 | `cd server && npm ci` | ok |
| 4 | `cd app && npm run typecheck` | **PASS** — clean |
| 5 | `cd app && npx vitest run` | **PASS** — 3,593 / 3,593 in 112 files |
| 6 | `cd server && npm run typecheck` | **PASS** — clean |
| 7 | `cd server && npm test` | **PASS** — 2,495 / 2,495 in 32 files, against real PostgreSQL |
| 8 | `cd app && npm run build` | **PASS** — built in 29.86s |
| 9 | `cd app && npm run check-bundle` | **PASS** — largest chunk 342.3 kB against a 375 kB budget |
| 10 | `cd app && npm run check-no-fake` / `check-tokens` / `check-i18n` / `check-a11y` | **PASS** — a11y static sweep reports 0 across all 8 rules |
| 11 | `cd app && npm run check-registry-ratchet` | **PASS** — and **7 counts fell below baseline**, a gain from the merged work |
| 12 | `cd app && npm run lint:css` | **PASS** — no physical-direction utilities in `src/` |
| 13 | `cd app && npm run lint:a11y` | **PASS** — every `aria-label` goes through `t()` |
| 14 | `cd app && npm run check-headers` | **PASS** — 8 headers, all three deploy configs in sync (see the Windows note below) |
| 15 | `cd app && npx playwright test` | **PASS** — 861 passed, 248 skipped, exit 0, 10.8 min (desktop + mobile projects) |
| 16 | `find . -mindepth 2 -name .git` | **PASS** — no nested repositories |
| 17 | `node -e JSON.parse(GOLDEN_PATHS.json / MASTER_REGISTRY.json)` | **PASS** — both valid after conflict resolution |

**On the 248 skips in gate 15** (22% of the suite). Most are legitimate viewport scoping —
`axe.spec.ts:22`, `nav-journey.spec.ts:13`, `keyboard.spec.ts:11` and `data-table.spec.ts:12`
all declare *desktop project only*, so they skip in the mobile project by design. Two are not
scoping and matter:

- `visual.spec.ts:11` — `test.skip(!process.env.VISUAL, …)`. `VISUAL` is set nowhere, so the
  screenshot sweep has never run and there is no snapshot baseline. Visual regression is
  `ABSENT`, not merely untested.
- `states.spec.ts:39` — `test.skip(!hasApi, 'fixtures cannot fail; exercised against a live
  API')`. **Error-state coverage is gated on the live API that does not exist.** This is §4
  showing up directly in the suite: the specs know what they cannot prove and say so.

The spec titles are worth reading for the same reason. *"approving an estimate without a live
API surfaces a real refusal"*, *"the walk-up customer identifies by plate, and the flow honestly
stops there"* — the e2e suite is passing on the fixture build and is explicit that this is what
it is measuring. It is not claiming the journeys work.

Items 4–7 were red when the migration merges landed and are green because of three fixes made
in this session; see §2.

**A Windows note on gate 14.** `npm run check-headers` fails on a Windows checkout for a reason
that is not drift. `git config core.autocrlf` is `true`, so `nginx.conf`, `vercel.json` and
`netlify.toml` sit in the working tree with CRLF, while `scripts/gen-headers.mjs` emits LF and
compares byte-for-byte. Running `gen:headers` "fixes" it and produces a diff that
`git diff --ignore-cr-at-eol` shows to be empty — pure line-ending churn. Those files were
restored rather than committed. **A Windows-based developer will see this gate fail every time
and be tempted to commit the churn.** The durable fix is either a `.gitattributes` entry
pinning these three to LF, or a newline-normalising comparison in the generator; it is worth
doing, because a gate that cries wolf locally is a gate people learn to skip.

## 2. Gates NOT run — and why that matters

| Gate | Status | Why |
|---|---|---|
| `npm audit --audit-level=high` ×3 | **NOT RUN** | Green on `SlClNe@main` in CI; not re-confirmed here. |
| `cd app && npm run coverage` | **NOT RUN** | Never a CI gate either, so the 90% RBAC/Money thresholds are unenforced. |
| `cd server && npm run check-migrations` | **NOT RUN** | Static integrity only; runs in CI. |
| Live end-to-end (front end against the API) | **CANNOT BE RUN** | It does not exist. This is WP-01 and the central finding — see §4. |

## 3. What was fixed in this session, with proof

| Fix | Was | Now |
|---|---|---|
| `04cd6520` — layering violation: `app/src/data/feature-rows.ts` reached a `.tsx` component through the screens tree, so the server's `tsc` had to compile the front end to seed a database | server typecheck: 39 errors | clean; app suite 3,593/3,593 |
| `ccdc8219` — the server's vitest could not resolve the app's `@/` alias | `repository-swap.test.ts` failed to collect, 59 tests never ran | 59/59 pass |
| `335c36a9` — `db-invariants` and `otp-privileges` read `error.code` off the wrapper instead of the driver's `.cause` | 13 failing | 2,495/2,495 |

The third of these deserves emphasis. Those 13 tests guard the invariants that the database
itself refuses negative money and negative stock, and that the application role cannot rewrite
or delete an OTP challenge. **They had never passed anywhere.** They live only on the
consolidated line, and CI builds `SlClNe@main`, which does not contain them — so the strongest
storage-level guards in the repository sat outside every workflow and nobody could have known.

## 4. The finding that governs the release decision

`app/src/data/repository.ts:1592-1605` selects the backend from `VITE_API_URL` and falls back
to `mockRepository` when it is unset. Nothing sets it — no committed env file, no Playwright
config, no CI job, no deployment. **The front end and the API have never been run against each
other.**

This is a gap, not a deception, and the difference matters. The seam is deliberate and it fails
loudly: writes on the fixture build refuse with a visible "Set `VITE_API_URL` to run against
the API" notice, `isLive` gates every screen that needs a server computation, and there are
tests asserting the refusal happens. The API side is genuinely proven — 2,495 tests against a
real PostgreSQL with a non-superuser role, so RLS actually applies, including 20+ tenant-
isolation negatives and a 2,352-cell RBAC matrix.

But it means `project-control/STATUS.json`'s "424 capabilities, 424 e2e-covered, 23/23 golden
paths" describes the **fixture build**, and no user-facing capability can honestly be rated
better than `IMPLEMENTED_UNVERIFIED` until the two halves are joined.

## 5. Capability status

53 capabilities scored from the seven-agent scan and the backlog evaluation
(`CAPABILITY_MATRIX.csv`):

| Status | Count |
|---|---|
| PARTIAL | 19 |
| ABSENT | 15 |
| IMPLEMENTED_UNVERIFIED | 8 |
| VERIFIED | 6 |
| SCAFFOLDED | 4 |
| CONFLICTING | 1 |

All six `VERIFIED` are server-side and security-related: tenant isolation, RBAC, the audit
trail, purchase and payment audit logging, account and session security, seed and migration
safety. Nothing user-facing is `VERIFIED`, and by §4 nothing user-facing can be yet.

## 6. Release recommendation — **NO-GO**

Not because the work is poor. The API line is well engineered: FORCE RLS on 65 of 68 tables,
argon2id, a fail-closed permission matrix, integer halalas, an append-only audit trail, and a
test harness that rebuilds from committed migrations so a green run is evidence the migrations
work. That is a stronger foundation than most products at this stage.

The blockers are specific and each has an owner in `EXECUTION_LEDGER.md`:

1. **The product has never run as one product** (§4, WP-01). Everything else is downstream.
2. **ZATCA Phase 2 is not implemented on the launch line**, and what is there is wrong: the QR
   writes the customer's name where the seller's belongs, only 5 of 9 TLV tags are emitted, and
   the invoice hash is not a hash of the invoice XML. Issuing a production invoice in Saudi
   Arabia on this is not possible (WP-03, WP-04).
3. **Receiving does not create stock.** `received_qty` goes up and `parts.on_hand` never moves
   (WP-05). A garage would order parts it already has.
4. **There is no file storage anywhere**, which blocks check-in photos, progress photos and the
   handover signature — the signature is captured and discarded (WP-08).
5. **Secrets are still in git history** (`.env`, `user_credentials.csv`) and must be purged and
   rotated before this repository is anything but private.
6. **A red build can ship**: `deploy-pages.yml` does not depend on `ci.yml`, nothing probes
   `/health` or `/ready`, and there is no migration-on-deploy, rollback or backup configuration.

**Conditional GO becomes reachable** once WP-01 is done and WP-03, WP-05 and WP-08 land — at
that point the P0 loop can be measured rather than argued about, and this document can be
rewritten against real numbers instead of static analysis.

## 7. Canonical outputs

| | |
|---|---|
| Local working tree | `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified` |
| Remote | `https://github.com/tazamohd/SalisAuto-Unified` (public as of 2026-09-25; see `project-control/RISK_REGISTER.json` R-04) |
| Default branch | `main` |
| Nested repositories | none — verified |
| Source trees | `OneDrive\Desktop\SlClNe`, `C:\Users\Salisco\SlClNe`, `C:\Users\Salisco\SALIS-GMS` all untouched |

**Not yet pushed.** Per the brief, the unified `main` is not pushed until the release gates
pass; §2 lists gates that have not been run. The local repository is complete and clean, and
the push is one command once the remaining gates are run:

```
git push -u origin main
```

The temporary migration remotes `slclne` and `local-slclne` are still configured and must be
removed before that push, leaving exactly one writable `origin`.
