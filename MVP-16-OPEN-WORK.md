# MVP-16 — System-Integrations honesty: status and remaining work

**Status: DONE. The fiction is gone from every layer.**
Recorded 2026-10-24 on `main`. This file replaces an earlier version of itself
that said the work had been lost — it had not. It was re-implemented by other
lanes while this file was being written. That earlier version was wrong and has
been corrected here.

Since this file was written, the one live defect it recorded — the design
generator's missing regression guards — has been fixed. See §4.

Nothing in this file is a request to rebuild what already exists. Read §2 first.

---

## 1. What happened

The MVP-16 work was written on 2026-10-14, then lost to a `git reset` /
`git checkout` on the working tree. `git fsck --lost-found` confirmed it was
unrecoverable. This file was written to reconstruct it.

**It no longer needs reconstructing.** Two lanes landed the work in the interim:

| Commit | Lane | What it did |
|---|---|---|
| `191331710` | "honest integration fixture" | Fixed the design bundle: `project/gms-data.js` now carries `not_connected`, not `connected`, for ZATCA / Absher / Najm / Tawuniya / Mada / SADAD / Wialon and the rest |
| `784b9d5fc` | V5-03 Integration Center (#151) | One status model for every integration: a 30-entry catalog, credential sealing, health checks, a shared badge, and a DB constraint |
| `58f960ccc` | "name the OTP row by the id the server sends" | Pinned the `otp_sms` id |

The `git reset` cost nothing but time. The work exists on `main`.

---

## 2. Current verified state — read this before changing anything

### 2.1 The seed data no longer claims a connection

Both the design bundle and the generated table carry the honest vocabulary:

```
project/gms-data.js          ZATCA / Absher / Najm / Tawuniya / Mada / SADAD
                             / Wialon / Salla / SAP / QuickBooks / WhatsApp /
                             Unifonic  →  not_connected
app/src/data/generated/tables.ts   same 15 rows, same statuses
```

The bundle also gained the three rows it was missing (Xero, Oracle Financials,
Sage), so `port-design` no longer trips its regression guard on `SYS_INTEGRATIONS`.

### 2.2 The database refuses the old word

`server/drizzle/0108_integration_center.sql`:

```sql
ALTER TABLE "integrations" ADD CONSTRAINT "integrations_status_check"
  CHECK (status IN ('not_connected','needs_credentials','sandbox','live'));
```

A bundle that reintroduced `connected` would fail the seed loudly rather than
land a fiction. The seed deliberately does not map the status — it inserts what
the bundle says, so a bad status is an error, not something quietly rewritten
into something plausible.

### 2.3 One status model, three screens

`app/src/components/ui/IntegrationStatusBadge.tsx` is the single definition.
Its comment records the bug it replaced: three screens had three mappings, two
of which still compared against `connected` — a value that no longer existed —
so one said "Not connected" about an integration the Center had just checked as
live.

An unrecognised value renders as `not_connected` rather than as itself, so a
raw column value can never reach the screen.

### 2.4 The status comes from adapters, not from a column

`packages/contract/src/entities/integration-center.ts` carries `hasAdapter` on
every catalog entry. **Only three of thirty are true**, and all three are real:

| Catalog key | Adapter | Where |
|---|---|---|
| `zatca` | ZATCA e-invoicing | `server/src/zatca/` (12 modules) |
| `card_gateway` | Moyasar | `server/src/integrations/center/adapters.ts` |
| `sms_whatsapp` | Unifonic + WhatsApp Business | `server/src/integrations/messaging.ts` |

Everything else — `obd_bridge`, `telematics`, `insurer_claims`, `accident_reports`,
`erp_suite`, and the rest — is `hasAdapter: false` and says so.

### 2.5 Two status surfaces, both honest

- `GET /api/v1/diagnostics/integrations` (`server/src/routes/obd.ts:193`) — the
  EXTERNAL_DEPENDENCY surface. Gated on `jobcards:v`. Reports `obd`, `otp_sms`,
  `messaging`, `push` and any `extraStatuses`.
- `GET /api/v1/integration-center` — the catalog view the screen reads, with
  credential sealing and per-tenant records.

### 2.6 The guard exists and is tested

`server/tests/integration-status-honesty.test.ts` is titled MVP-16 and pins:

- an adapter with no implementation is never reported as configured — including
  the strongest form, that `OBD_TRANSPORT=live` is **rejected by the schema
  outright**, so no environment can make the OBD row claim a live bridge
- the `state` string and the `configured` flag never contradict each other
- the endpoint speaks one id vocabulary

---

## 3. What is genuinely still open

### 3.1 No vendor is connected — and that is correct

Absher, Najm, Tawuniya, Mada/HyperPay, SADAD, Wialon, ZATCA, WhatsApp,
Unifonic, Salla, SAP, QuickBooks: **all `not_connected`**, because this repo
ships no connector for any of them.

`server/.env` has `OBD_BRIDGE_URL` and `OBD_BRIDGE_TOKEN` empty and
`OBD_TRANSPORT` / `OTP_TRANSPORT` unconfigured. Commercial accounts and
credentials would be needed to connect any of them.

**Do not invent credentials to make a gate pass.** The absence of a connection
is the honest state and the tests enforce it.

### 3.2 The OBD bridge still has no live adapter

`server/src/integrations/obd.ts` offers `unconfigured` and `mock` only. There
is deliberately no `live` value, because a live bridge needs an HTTP adapter
that does not ship. The env comment says so, and the honesty test asserts the
schema rejects `live`.

The design for one was written and lost with the 2026-10-14 work. It is
recorded in §6 because it is the one adapter whose contract is defined in-repo
and therefore wireable without a vendor.

### 3.3 PostgreSQL is down — the server suite cannot run

`server/.env` points at `localhost:55432`, a Docker/WSL relay to a stopped
container. `docker ps` times out. Local Postgres on 5432 is running but rejects
the project credentials.

`server/vitest.config.ts` installs a global-setup that **refuses to run**
rather than report misleading skips. Consequence:

```
project-control/RELEASE_GATES.json   RB-01, RB-02, RB-12 = UNCHECKABLE
                                     RB-03, RB-10, RB-13 = FAIL
```

`RB-01`/`RB-02` are undecided, not passing — the P0/P1 defect counts were
never evaluated.

**To unblock:** start the DB container, then `cd server && npm test`.

The honesty test is a pure unit suite (no database), so it can be verified with
a temporary config that omits the global-setup — that is how it was confirmed
while the container was down.

**Re-checked 2026-10-27 (MVP-04): still down, and the window is narrow.** The
relay at `localhost:55432` was briefly answering — `npm run db:migrate`
completed with "migrations applied" (296 public tables and 1183 RLS policies
afterwards) — and then the connection dropped mid-suite
(`Error: write CONNECTION_CLOSED localhost:55432`) and the port stopped
answering altogether, because Docker Desktop itself cannot start on this host
("Docker Desktop is unable to start"). Local Postgres on 5432 still rejects the
project credentials. So the server suite still cannot complete here, and the
release-gate consequence above still stands: RB-01/RB-02 are undecided, not
passing. What did run, and is recorded in
`project-control/completion/evidence/MVP-04.md`: the migration set applies
cleanly and `npm run check-migrations` reports "OK — 140 migrations, journal
and files in step, tip snapshot 0139_snapshot.json present".

### 3.4 RB-10 — three exposed GitHub PATs unconfirmed rotated

Pre-existing, not MVP-16. A prefix-rule scan over the tree finds nothing, but
`BLK-003` records that rotation of three chat-exposed PATs is not confirmed.
Needs the repo owner.

---

## 4. The generator's missing guards — FIXED

**`app/scripts/port-design-data.mjs` did not guard `nav.ts`. Now it does.**

`tables.ts`, `rbac.ts` and `screens.ts` each have a regression guard that
refuses to regenerate when curated rows would be lost. `nav.ts` had none.

Running `npm run port-design` on 2026-10-24 regenerated `nav.ts` from the
bundle and **dropped the "Vehicle Cost Report" entry**, because
`project/gms-data.js` does not carry it while the committed `nav.ts` does. The
screen itself (`app/src/screens/workshop/VehicleCostReport.tsx`) still exists,
so the nav entry was the only thing keeping it reachable.

The same unguarded run also dropped three rows from `spec-screens.ts` and two
from `spec-screen-details.ts` — the same screen plus the two privacy-request
screens. So **three** files needed the guard, not one.

### What was done

`app/scripts/port-design-data.mjs` gained three guards, each following the
pattern the existing ones use:

| File | Guard | Matches on |
|---|---|---|
| `nav.ts` | `navRegressions` | per group, then per item; items by `key`, falling back to label then route |
| `spec-screens.ts` | `specScreensRegressions` | per row, by `name` |
| `spec-screen-details.ts` | `specScreenDetailsRegressions` | per key, by spec id |

All three now go through `guardedEmit` instead of `emit`, so a regeneration
that would drop curated content leaves the file untouched and the run reports
what it would have lost:

```
SKIPPED nav.ts — regenerating it would lose 1 curated entry:
- NAV drops "Finance › Vehicle Cost Report"
SKIPPED spec-screens.ts — regenerating it would lose 3 curated entries:
- SPEC_SCREENS drops "Vehicle-Cost-Report"
- SPEC_SCREENS drops "Privacy-Requests"
- SPEC_SCREENS drops "Client-Portal-Privacy-Requests"
SKIPPED spec-screen-details.ts — regenerating it would lose 2 curated entries:
- SPEC_SCREEN_DETAILS drops "238"
- SPEC_SCREEN_DETAILS drops "240"
```

The details guard is **separate** from the screens guard on purpose:
`guardedEmit` skips one file without skipping the other, so a shared guard
would have left `spec-screen-details.ts` writable while its routing table was
held back.

An item that moved between groups is reported as a move, not a loss — a
reorganisation is not a regression.

`app/tests/port-design-guards.test.ts` pins all of it (5 assertions): that each
guard fires, that the guarded files are byte-identical afterwards, and that the
report names `project/gms-data.js` so the fix is actionable.

### Still open

The underlying divergence is untouched: `project/gms-data.js` still does not
carry the Vehicle Cost Report or the two privacy-request screens. The guards
now make that visible instead of silent. Mirroring those rows into the bundle
would make the two agree and let the files regenerate normally — but the
bundle is a design artefact and the committed files are the truth, so the
guard is the right layer.

Note `port-design` is **not** part of `npm run gates`, which is how this
happened without CI noticing.

**Superseded (2026-12-20):** the guards described in this section were removed.
`nav.ts`, `rbac.ts`, `screens.ts`, `tables.ts`, `spec-screens.ts` and
`spec-screen-details.ts` are now labelled authored files and `port-design` no
longer reads or writes them; `app/tests/port-design-authored.test.ts` replaces
`port-design-guards.test.ts`.

---

## 5. Optional work — designed, never written

Lower priority than §3–§4.

### 5.1 A live OBD bridge adapter

`OBD_TRANSPORT` gains `live`. The adapter POSTs to the bridge:

```
POST {OBD_BRIDGE_URL}/v1/devices/{deviceCode}/rescan
POST {OBD_BRIDGE_URL}/v1/devices/{deviceCode}/clear
Authorization: Bearer {OBD_BRIDGE_TOKEN}

body:     { deviceId, knownDtcs: [{ code, description, severity }] }
response: { status, dtcs: [{ code, description, severity }], readAt }
```

`obdConfigured` becomes computed — true only when `live` **and** both
credentials are present — instead of always false.

The property that matters: **it must never fabricate a scan.** An unreachable
bridge, an error status, a non-JSON body, a missing `dtcs` array, or a DTC with
no code must all raise and return **503**. A `200` with no DTC list is the
dangerous case — read as empty it means "car is clear". `mock: true` stays
reserved for the mock transport.

The honesty test's own reasoning generalises this: the schema rejecting `live`
is the strongest guarantee available while no adapter exists, and it must give
way only when the adapter genuinely ships.

### 5.2 A `configured` flag on the Integration Center rows

The Center's rows carry `status` (`not_connected` / `needs_credentials` /
`sandbox` / `live`) and `hasAdapter`, but not the `configured` boolean the
`/diagnostics/integrations` rows carry. The two surfaces describe the same
adapters in different vocabularies. Unifying them would make one answer
instead of two.

---

## 6. i18n — closed, no action

A Tranche 11 block of 49 Arabic translations was written and verified at
3435/3435. **This is no longer outstanding**: other lanes rewrote the screens
that needed those keys, and `check-i18n` now passes at **6542/6542**
independently. The strings (`Digits entered`, `No data yet`,
`Demo environment`, …) no longer exist anywhere in source.

Do not re-apply the lost translations.

---

## 7. Unrelated work in the tree — do not confuse it with MVP-16

At the time of writing, 11 paths are dirty in the working tree. They are **not**
MVP-16 — they belong to other lanes in flight:

- `server/src/registry.ts` — fuel-log collections (MM-04)
- `docs/gov-access/REGISTER.md` — MM-13 and PR #204 notes
- `app/src/data/ar-overrides.ts` — fuel strings
- `app/src/data/generated/{i18n-coverage,master-registry}.ts`,
  `project-control/*.json`, `docs/MASTER_SCOPE_REGISTRY.md`,
  `docs/SALIS_AUTO_MASTER_MATRIX.md` — regenerated by `npm run registry`

**Do not commit these with an MVP-16 change.** They belong to their owners.

---

## 8. Order of work, if anything is picked up

1. ~~Fix the `nav.ts` regression guard (§4)~~ — **done**, along with the two
   `spec-*` guards it turned out to need.
2. Bring the DB container up and run the full server suite (§3.3).
3. If a vendor is to be connected, get real credentials first (§3.1).
4. Only then consider the optional work (§5).

---

## 9. One-line summary

The screen no longer claims Absher, Najm, Tawuniya, Mada, SADAD, Wialon or any
other vendor is connected — the seed rows say `not_connected`, the database
refuses the word `connected`, one shared badge renders every screen, and only
three of thirty catalog entries claim an adapter, each of them real. The work
survived after all. The generator's missing regression guards are fixed too;
what remains is a database that is not running and vendor credentials nobody
has.
