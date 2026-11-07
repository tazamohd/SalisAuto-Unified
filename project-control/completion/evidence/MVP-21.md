# MVP-21 — Evidence: documents, media storage and recovery boundaries

**Outcome: NEEDS_HUMAN.** The engineering half is done and proven by tests that ran on this
machine: the document store now resolves its configured directory the way the API and the backup
run mean it, refuses a key that is not this tenant's before touching a file, and answers 404 — not
500 — when a row outlives its bytes. What an agent cannot produce is the half the acceptance
criterion actually names: **storage selected for production and a recovery drill run against it**.
No S3 bucket, mounted volume, backup key or operator exists in this workspace. The configured
storage here is the default local disk under `server/var/`, `server/.env` names **no storage or
backup key at all**, and the only committed drill record is a database-only run from
2026-10-05 on `localhost:5445`, not this release and not this storage. So: local disk works,
the boundaries hold where they were exercised, and *"recovery works on selected production-like
storage"* is **not demonstrated** — it needs an operator, a chosen storage target and a real
restore, which is exactly what MVP-24 exists to do.

**Release SHA:** this task started at `3bb4435306757beb693fe2b56691f30975f2968c` — *"chore(staging):
land multi-session working-tree snapshot"*. **While it was running, the orchestrator landed the
working tree again**, first as `5cee2b7b638687ef920887c00d53b2d36b03ac80` ("… land PRIORITY-01
verification lane and multi-session working tree") and then as further task commits; **the seven
files this task changed are committed in `5cee2b7b6`** (verified with `git log -1 -- <path>` on each).
This agent staged, committed and pushed nothing. No CI ran for any of these SHAs: DEF-091 (P2, open)
still kills every GitHub Actions workflow with `startup_failure`.

**Environment:** Windows 10.0.26300, PowerShell 5.1, Node v24.20.0, npm 11.19.0, OneDrive-synced
working tree. **PostgreSQL was not reachable**: the suite's global setup refused with
`The server suite needs PostgreSQL and could not reach it … tried: postgres://…@localhost:55432/salis_auto`.
A PostgreSQL answers on `localhost:5432`, but it rejects this project's roles (`28P01` for both
`salis_app` and `postgres`), so it is a different instance and was not used. Docker Desktop cannot
start on this host. **Every DB-backed suite below is therefore stated as not run — not as passed.**

**Fixture/live mode:** **fixture only.** Storage driver `local` (the default, because
`STORAGE_DRIVER` is unset); files were written only under OS temp directories and under a
`server/var/.mvp21-…` directory that the test deletes. No S3 endpoint was contacted, no bucket
credential exists, and no government, payment or provider endpoint was called by this task.

**Recorded:** 2026-10-27, +0300.

---

## 1. Prerequisite evidence was checked, not assumed

| Prerequisite | What the tree shows | What it means for this task |
| --- | --- | --- |
| **MVP-07** (scheduled backup + restore drill) | **No `project-control/completion/evidence/MVP-07.md`.** The work exists: `server/src/ops/backup/` (`run.ts`, `archive.ts`, `crypto.ts`, `offhost.ts`, `policy.ts`, `status.ts`), `server/scripts/backup-scheduled.ts`, `server/scripts/backup-restore-drill.ts`, `project-control/BACKUP_RESTORE_DRILL.json`. Three gaps found while verifying recovery (§6). | The archive format and the media roots are real and this task verified them by test. The **drill** is database-only, so the media/document half of recovery has no end-to-end evidence anywhere in the tree. |
| **MVP-08** (adversarial tenant isolation) | **No `MVP-08.md`.** `server/tests/loop-tables-isolation.test.ts` exists and now typechecks, but it needs PostgreSQL and was not run here (MVP-09/MVP-10 evidence record it as previously untracked and non-typechecking). | The RLS half of "tenant data cannot escape" has a suite but **no run on this tree**. This task's isolation evidence is therefore the store-level tests that ran (§3) plus the existing route-level tests that could not run (§4). It does not claim MVP-08. |
| **MVP-16** (system-integration honesty) | `MVP-16-OPEN-WORK.md` records it **DONE**: integrations are seeded `not_connected`, migration `0108` refuses the word `connected`, and `server/tests/integration-status-honesty.test.ts` pins it. | The storage status this task inspected follows the same rule: it reports `local` / `s3` / `unconfigured` and never claims a provider is live without evidence. |

---

## 2. What was verified, and how

Legend: **RUN** = executed here, output in §5; **READ** = verified by reading code and pinned by an
existing test that could not run here (no PostgreSQL); **GAP** = not satisfied, recorded in §6.

| # | Boundary | What the code does | Evidence |
| --- | --- | --- | --- |
| 1 | **Configured storage** | `STORAGE_DRIVER=local` (default) writes to `MEDIA_STORAGE_DIR`; `s3` is live only when bucket + credentials are present (`server/src/integrations/config.ts:351,366`). `STORAGE_DRIVER=s3` with a key missing returns a refusing store — uploads 503 naming the keys, **never a silent fallback** (`server/src/storage/media.ts:288,295`). Documents use their own local store and have **no object-storage driver** (`server/src/storage/documents.ts`, wired at `server/src/app.ts:1211`). | READ: `server/tests/storage-s3.test.ts` (local SigV4 S3 mock; asserts prefix, tenant refusal, allow-list, signed URL TTL, 503 when unconfigured) — needs PostgreSQL, **not run here**. RUN: `server/tests/document-storage-boundary.test.ts`, 9 tests (absolute and relative roots). |
| 2 | **Access isolation** | Keys are `<orgId>/<ulid>.<ext>`; media checks the prefix in `read`/`remove`/`signedUrl` (`media.ts:80`); documents now check shape + prefix before every read (`documents.ts:44,144`). Every route resolves the row under `withTenant()` and `requirePermission()` before asking the store for bytes. | RUN: foreign-org key, traversal keys, absolute keys and foreign-shaped keys all refuse with **400 before any file is touched**; a wrong-shape key cannot be used to probe another tenant. READ: `admin-remainder.test.ts:319-345` (another tenant 404 for row **and** bytes; advisor/manager 403; branch manager narrowed to own branch); `brand-profile.test.ts:330-331` (foreign tenant 404, technician 403). |
| 3 | **Safe paths** | Both stores ask `path.relative` whether a resolved key climbs out of the root — separator-agnostic, so Windows and POSIX behave the same (`media.ts:168`, `documents.ts:117`). | RUN: `server/tests/media-safe-path.test.ts`, 8 tests, real function against `path.win32` and `path.posix`; `document-storage-boundary.test.ts` adds traversal, absolute-path and `C:\Windows\win.ini` refusals through the real store. |
| 4 | **File limits and types** | Documents: 10 MB (`DOCUMENT_MAX_BYTES`), type **proved from the file signature** and required to agree with the declared type; `application/octet-stream` is the only accepted "no idea" claim (`documents.ts:53`). Media: allow-list of JPEG/PNG/WebP (15 MB) and MP4/MOV/WebM (150 MB), re-checked at the store, not only in the route (`media.ts:58`). | RUN: 3 tests over `verifyDocumentBytes` (mismatch, ZIP/executable, empty, oversize) plus "a refused upload leaves no file on disk". READ: `admin-remainder.test.ts:239-271` (PNG labelled PDF, ZIP, garbage, empty, 10 MB + 1, missing title, unknown link target). |
| 5 | **Download authorisation** | `GET /documents/:id/file` needs `admin:v` and an RLS-resolved row (`server/src/routes/documents.ts:138`); inspection media and delivery signatures need `jobcards:v` with the row's own `orgId` passed to the store (`routes/inspection.ts:190,211`, `routes/delivery.ts:124`); repair cases, walkarounds and workshop QC follow the same shape. `storageKey` is never presented. | READ: the routes above; `docs/17_API_INTEGRATION/PROVIDERS.md` §5.2/§5.3. RUN: the store refuses a foreign key, so a corrupt or restored row cannot turn an authorised read into a cross-tenant one. |
| 6 | **Encryption** | Media on S3 can ask the bucket to encrypt (`S3_SERVER_SIDE_ENCRYPTION`, `media.ts:226`). Local media and **all** document files are written mode 0600 and rely on the host volume's encryption — there is no code-level encryption at rest for either local driver. Backup archives and the database dump are encrypted with `BACKUP_ENCRYPTION_KEY` (`server/src/ops/backup/crypto.ts`). | RUN: `backup-crypto-archive.test.ts`, 13 tests (key parsing, tamper refusal, envelope round-trip; archive write/verify extract) — **all passed**. GAP: no volume-encryption requirement is configured or asserted anywhere; `server/.env` has no `BACKUP_ENCRYPTION_KEY`. |
| 7 | **Retention** | The retention engine and data-subject erasure operate on **database columns** through `DATA_CLASSES` (`packages/contract/src/entities/retention.ts:127`); no eraser names `documents`, `inspection_media`, `delivery_signoffs` or any storage directory. Document `DELETE` is a soft delete and **keeps the file**. | READ: `server/src/retention/*` and `server/src/routes/erasure-requests.ts` contain no reference to storage keys or files; `admin-remainder.test.ts` asserts a deleted document is 404 but never that its bytes were removed. GAP (§6, G4): a scanned iqama or registration is personal data outside every class. |
| 8 | **Recovery of media and documents** | A backup run archives `MEDIA_STORAGE_DIR` **and** `DOCUMENT_STORAGE_DIR` by default (`server/src/ops/backup/run.ts:100`), verifies the archive, encrypts it, round-trips the hash and uploads it off-host (`run.ts:221-320`). The archive primitive verifies every entry's SHA-256 and can extract to a target with traversal protection and mode 0600 (`archive.ts:251`). | RUN: archive write → verify → extract round-trip in `backup-crypto-archive.test.ts` (13 passed). READ: `ops:restore-drill` (`server/scripts/backup-restore-drill.ts`) is **database-only** — it has no media/document step; `verify-latest` verifies the media archive but never extracts it. GAPS §6 G1–G3. |

---

## 3. Defects found and fixed in this task

All three are in `server/src/storage/documents.ts`, a module whose failing behaviour the route suites
could not catch because every one of them sets an **absolute** temp directory
(`admin-remainder.test.ts:28`, `coverage-admin.test.ts:22`, `brand-profile.test.ts:24`).

**D1 — a relative `DOCUMENT_STORAGE_DIR` could not work on Windows.** `resolveDir` used
`new URL('.', import.meta.url).pathname`, which on Windows is `/C:/Users/…`; `resolve` then produced
`C:\C:\Users\…` as the package root. With the documented default `var/documents`, every upload died
in `mkdir` with ENOENT. `media.ts` had already been fixed this way (`media.ts:103-117`); the document
store had not. Fixed with `dirname(fileURLToPath(import.meta.url))` (`documents.ts:90`). **Proven by
reverting the fix and watching the new test fail** with
`ENOENT … mkdir 'C:\C:\…\server\var\…\01JORG…'`, then restoring it (§5, commands 5–6).

**D2 — a missing file was a 500, not a 404.** `read` called `stat` and let ENOENT escape. The
ordinary case is a restored database whose media directory did not come back: the row exists, the
file does not, and the client got a 500 with a request id. It now answers
`404 File not found.` — the same answer a missing row gives (`documents.ts:144-155`).

**D3 — the document store read without a tenant guard.** `DocumentStore.read(storageKey)` had no
`orgId`; the only guard was `safePath`, which stops traversal but not a row pointing at another
organisation's key. Media has refused that since it was written (`media.ts:80`). The interface now
requires `orgId`, asserts the key shape and prefix (`documents.ts:44`), and both callers pass the
row's organisation (`routes/documents.ts:144`, `branding/assemble.ts:125,143`). A foreign key is
refused with 400 *before* the file is opened, so it cannot confirm whether the object exists.

Files changed:

| File | Change |
| --- | --- |
| `server/src/storage/documents.ts` | D1 + D2 + D3; key-shape and tenant guard |
| `server/src/routes/documents.ts` | passes the row's `orgId` to `read` |
| `server/src/branding/assemble.ts` | passes `orgId` through `bytesOf` to `read` |
| `server/tests/document-storage-boundary.test.ts` | **new**, 9 DB-free tests |
| `docs/17_API_INTEGRATION/PROVIDERS.md` | new §5.3 — where document bytes live, how they are proved, what is *not* encrypted or retained |
| `docs/gov-access/REGISTER.md` | one checked-and-none-found paragraph (no government dependency) |
| `project-control/completion/evidence/MVP-21.md` | this file |

No migration, no contract change, no screen, no dependency, no `BASELINE.json`, no `.env*` value.
No file was staged, committed or pushed.

`docs/17_API_INTEGRATION/PROVIDERS.md` is a shared file: while this task was running, another lane
added its own §5.4 (the on-prem OBD bridge) to the same page. This task added **only** §5.3; the
diff for that file therefore contains both lanes' work, and the §5.4 text is not this task's.

---

## 4. What was **not** verified here, and why

| Not verified | Why | Where it is evidenced instead |
| --- | --- | --- |
| Route-level upload/download/delete/isolation for documents and media | needs PostgreSQL; unreachable (§5, command 1) | `admin-remainder.test.ts`, `brand-profile.test.ts`, `storage-s3.test.ts`, `inspection-findings.test.ts` — existing, reviewable, **unrun on this tree today** |
| The S3 driver against any real bucket | no bucket, no credentials, and no provider may be contacted by an agent anyway | `storage-s3.test.ts` against a local SigV4 mock; `docs/17_API_INTEGRATION/PROVIDERS.md` §5.2 go-live checklist |
| Media/document restore onto a target directory | no backup key, no archive from this release, no operator-authorised target | the primitive is run-tested (§2 row 8); the drill is not |
| RLS itself (database-enforced) | no database | `server/tests/loop-tables-isolation.test.ts`, unrun; MVP-08 still has no evidence file |
| App gates and app tests (`npm run gates && npm test`) | **no app file was changed by this task**, and `npm run gates` regenerates `app/src/data/generated/*` — files another lane is actively holding modified. Running it would rewrite work outside this task's scope. `cd app && npx tsc --noEmit` **was** run and exited 0. | reported here rather than claimed as passed |

---

## 5. Commands run, with the real output

1. `cd server && npx vitest run tests/media-safe-path.test.ts` → **refused before any test**:
   `The server suite needs PostgreSQL and could not reach it: … tried: postgres://postgres:***@localhost:55432/salis_auto`.
2. Probe of `localhost:5432` with this project's roles → `28P01` for both; it is a different
   PostgreSQL instance, not this project's, and it was not used.
3. `cd server && npx tsc --noEmit`. The **first** run exited 2 with one error that was not from
   this task: `tests/obd-live-bridge.test.ts(17,10): error TS2724: '"../src/integrations/obd"' has
   no exported member named 'liveObdBridge'` — that file and `server/src/integrations/obd.ts` are
   another lane's uncommitted work, and none of this task's files appeared in the output. While this
   task was finishing, that lane landed its fix in the working tree and a **second run exited 0 with
   no output**; both facts are recorded because the first is what a reviewer would have seen at that
   moment. `cd app && npx tsc --noEmit` also exited 0 (no app file was changed by this task).
4. `cd packages/contract && npx tsc --noEmit` → exit 0. `npx vitest run` → **22 passed** (2 files).
5. Regression proof for D1: temporarily restored the old `resolveDir` body, ran
   `cd server && npx vitest run --config vitest.mvp21.config.ts -t "resolves a relative"` →
   **FAILED** with `Error: ENOENT: no such file or directory, mkdir 'C:\C:\Users\…\server\var\.mvp21-documents-…\01JORG…'`.
6. Restored the fix, ran `cd server && npx vitest run --config vitest.mvp21.config.ts` →
   **3 files, 30 tests, all passed**:
   `document-storage-boundary.test.ts` 9, `media-safe-path.test.ts` 8,
   `backup-crypto-archive.test.ts` 13.
   `server/vitest.mvp21.config.ts` is a **temporary** config (the suite's global setup refuses
   without PostgreSQL); it was deleted before this task ended and is not part of the deliverable.

---

## 6. New gaps

| Ref | Gap | Severity for the pilot | Owner |
| --- | --- | --- | --- |
| **G1** | **Media/document restore has never been drilled.** `ops:restore-drill` restores the database only; `ops:backup -- verify-latest` verifies the media archive but does not extract it; no command wires `verifyArchive({ extractTo })` to an operator-chosen directory. | High — the archive is proven, the restore procedure is not. | MVP-24 |
| **G2** | **`npm run ops:backup` does not exist.** `server/scripts/backup-scheduled.ts` documents that command in its header, but `server/package.json` has no such script; `docs/29_OPERATIONS_DEVOPS/BACKUP_SCHEDULE.md`, which the same header cites, is absent. MVP-26 recorded the same gap; it is still open. | High — the documented scheduling entry point fails. | MVP-07 lane |
| **G3** | **A missing storage directory is not a backup failure.** `run.ts:221-270`: a configured root that does not exist is logged as "nothing to archive there", `mediaArchiveOk` is set **true** and the run succeeds with `media.roots: []`. A typo in `MEDIA_STORAGE_DIR` produces a green backup with zero files. | High — silent loss of the files a row points at. | MVP-07 / MVP-24 |
| **G4** | **Stored files are outside retention and erasure.** `DATA_CLASSES` names database columns only; no eraser or retention run touches `documents`, `inspection_media` or the directories. A soft-deleted document keeps its bytes, and a scanned iqama or registration is personal data covered by no class. | High — a PDPL question, not an engineering one. | MVP-22 (counsel/owner) + a follow-up implementation task |
| **G5** | **Documents have no object-storage driver and no at-rest encryption option.** Media can use S3 with `S3_SERVER_SIDE_ENCRYPTION`; documents can only be a directory on the host. A production deployment must therefore supply an encrypted, backed-up volume, and nothing in the repository checks that it did. | Medium — configuration, but invisible if skipped. | Owner/operator (MVP-22/24); see §5.3 of `PROVIDERS.md` |
| **G6** | **No backup key exists on this host.** `server/.env` contains no `BACKUP_ENCRYPTION_KEY`, `BACKUP_*`, `S3_*`, `STORAGE_DRIVER`, `MEDIA_STORAGE_DIR` or `DOCUMENT_STORAGE_DIR` name at all (names enumerated; no value was read). A scheduled run would refuse, and the local directories are the defaults. | Medium — expected before go-live; recorded so it is not mistaken for configured. | Operator |

Observation, not a gap: media accepts a file by its **declared** MIME type while documents prove the
type from the signature. The served `Content-Type` is always one of the allow-listed media types, and
documents also send `nosniff`, so neither store can be made to serve `text/html`; the difference is
recorded rather than "fixed" because sniffing 150 MB videos in memory is a worse trade.

---

## 7. Acceptance criteria

| Criterion | Verdict |
| --- | --- |
| *Tenant data cannot escape intended storage scope.* | **Holds where it was exercised.** Keys are tenant-prefixed; both stores refuse a foreign or malformed key before touching a file; both use separator-safe containment; every download route resolves its row under RLS + a permission. Proven by run at the store (30 tests) and pinned at the route by existing suites that could not run here. **Not** proven against a live object store. |
| *Upload/read/delete/error cases and recovery work on selected production-like storage.* | **Not met.** Upload/read/delete/error are covered at store and route level (route tests unrun today), but **no production-like storage has been selected**, and **media/document recovery has never been executed** (G1). This is not an agent's call to declare. |

---

## 8. External action still needed

1. **Choose the storage target** — local disk on an encrypted, snapshotted volume, or S3-compatible
   for media plus a volume for documents — and set `STORAGE_DRIVER`, `MEDIA_STORAGE_DIR`,
   `DOCUMENT_STORAGE_DIR` (and `S3_*` if chosen), plus `BACKUP_ENCRYPTION_KEY`, in the secret store.
2. **Run the media/document restore drill** with the authorised operator: decrypt a real media
   archive, extract it to an isolated target with `verifyArchive({ extractTo })`, compare file
   counts and SHA-256 against the manifest, and record it — this is MVP-24, not a claim this task
   makes.
3. **Decide the retention/erasure treatment of stored files** with counsel (G4) before any customer
   document is uploaded on real data.
4. **Fix G2 and G3** in the backup lane, or accept them explicitly in writing.

Nothing here is signed for the owner, and no external party was contacted.

---

## 9. Next eligible task

**MVP-22** — privacy, consent, retention and legal terms. Its prerequisites MVP-16 and MVP-17 have
evidence and MVP-21 is this record; **G4 is one of the decisions it must put in front of counsel**,
so the finding above is an input rather than a blocker. **MVP-23** stays blocked on MVP-07's missing
evidence file; **MVP-24** needs MVP-22 first and is the task that must close G1 and G3.
