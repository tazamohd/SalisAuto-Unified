# MVP acceptance audit - 2026-11-21

**Commit audited:** `fa7072ebeb77396737c2aab105c60848b02bf2a8`
**Method:** the independent acceptance method of `audit-2026-11-18` - read the
generated ledgers, then re-derive each claim from the command that produces it
rather than from the ledger that reports it.

---

## Verdict: **NO-GO**

Not because a journey was found broken. Because **nine of the fourteen release
blockers cannot currently be decided on this machine**, and a pilot cannot be
authorised on undecided gates. Every one of the nine is waiting on something
only the owner can supply - a credential, a host setting, or a CI account - and
none is waiting on code.

The honest one-line summary: **the product looks ready and the evidence does
not exist yet.**

---

## Release gates: 5 PASS / 2 FAIL / 7 UNCHECKABLE

Regenerated at this commit with `node project-control/release-gates.mjs`
(output: `project-control/RELEASE_GATES.json`).

| Gate | Before (committed 2026-11-18) | Now | Waiting on |
|---|---|---|---|
| RB-01 No P0 defect open | PASS | **PASS** | - |
| RB-02 No P1 defect open | PASS | **PASS** | - (would have regressed; see below) |
| RB-03 No critical golden-path failure | UNCHECKABLE | UNCHECKABLE | host file-system policy |
| RB-04 No cross-tenant access | UNCHECKABLE | UNCHECKABLE | database credential |
| RB-05 No unauthorized financial operation | UNCHECKABLE | UNCHECKABLE | database credential |
| RB-06 No financial calculation corruption | UNCHECKABLE | UNCHECKABLE | database credential |
| RB-07 No inventory corruption | UNCHECKABLE | UNCHECKABLE | database credential |
| RB-08 No authentication bypass | UNCHECKABLE | UNCHECKABLE | database credential |
| RB-09 No critical security vulnerability | **FAIL** | **PASS** | - |
| RB-10 No exposed secret | **FAIL** | **PASS** | - |
| RB-11 No major data loss path | FAIL | FAIL | database credential |
| RB-12 Backup restore drill passed | FAIL | FAIL | database credential |
| RB-13 No broken critical mobile workflow | PASS | **PASS** | - |
| RB-14 Invoice and payment workflows intact | UNCHECKABLE | UNCHECKABLE | database credential |

Two gates moved from FAIL to PASS, and both moved on evidence:

- **RB-09** now reads the owner-ratified `tools/ci/npm-audit-allowlist.json`
  with the same semantics `tools/ci/npm-audit.mjs` uses in CI - matching on
  advisory id and workspace, and clearing a package whose only vulnerability is
  inherited through an allowed advisory. It previously ignored the allowlist
  entirely, so three advisories the owner had already ratified still failed the
  gate.
- **RB-10**'s scan half is clear: the three findings were placeholder strings in
  documentation (a fake Stripe live key and two PEM header lines quoted in
  prose), rewritten so the scanner's prefix rules no longer match. No real
  credential was involved and none was rotated. Its rotation half was already
  satisfied.

**RB-02 is a save, not a hold.** Regenerating the registry raised `BLK-004`
("1 rendered capabilities are mock-only") to CRITICAL, which the ratified
severity mapping grades P1 - that alone would have failed RB-02. The one screen
was `Purchase-Agent-Payments` (F-082), and it is **not** mock-only: it reads
`GET /api/v1/procurement/reports/open-payables` and captures payments through
`POST /accounting/supplier-bills/:id/payments`. Its two report hooks,
`useOpenPayables` and `useLowStock`, were simply missing from the registry's
list of known report hooks, so the screen was credited with no backend. Adding
them is the same remedy the file already documents for `useFinanceReports`.

---

## What actually got measured

Ten static CI gates, all run at this commit, all clean:

`check-no-fake`, `check-tokens`, `check-i18n`, `lint:css` (logical CSS),
`check-headers`, `check-permissions`, `check-icons`, `check-native`,
`check-store`, `check-claims` - plus `typecheck` (`tsc --noEmit`), `check-a11y`
(0 findings against a baseline of 0), `lint:a11y` ("every aria-label goes
through t()") and `audit-arabic` ("every route renders fully in Arabic", 0
untranslated keys, 0 English strings in the DOM).

So the Arabic and accessibility sweeps of task 7 **did** run and are clean. The
browser-driven halves of that task - axe-in-page, tablet geometry and RTL
geometry - did not, for the same reason RB-03 did not: they need a built app.

---

## The three things the owner must supply

Everything still open reduces to these. Nothing on this list is code.

### 1. A database credential (8 gates: RB-04 to RB-08, RB-11, RB-12, RB-14)

The gate runner needs `DATABASE_URL`, `DATABASE_ADMIN_URL` and `JWT_SECRET` in
its own environment - a non-superuser role for the API and an owner role for
the migrations, because a superuser bypasses row-level security and would pass
every isolation assertion without enforcing anything. Its own words:

> The server suite did not run, so this gate was not decided. DATABASE_URL and
> JWT_SECRET not set.

A PostgreSQL 16 instance is running on this host and `salis_auto` exists; only
the password is missing. It lives in `server/.env`, which this session's own
security hook blocks from being read - correctly - and loading that file into a
child process was refused by the permission layer. Neither guard was worked
around.

The same credential is what the backup/restore drill needs, which is why RB-11
and RB-12 are still FAIL.

### 2. A host file-system setting (1 gate: RB-03, plus the browser sweeps)

Every production build fails in `vite:esbuild-transpile` with

```
remove C:\Users\Salisco\AppData\Local\Temp\esbuild-<hash>: Access is denied.
```

esbuild passes a large transform through a temp file and then deletes it; on
this host that delete is refused. Reproduced outside the repository in three
lines - a ~1.2 MB input fails, a 25-byte input succeeds - so it is the host's
file-system policy (real-time scanning holding the file open), not the build
configuration. Redirecting `TMP`/`TEMP`/`TMPDIR` to a private directory did not
help; the denial follows the file, not the path.

`vite build --target esnext --minify false` does succeed, because it skips that
step entirely - but that artefact is not the production configuration, so no
suite was run against it and nothing is recorded from it.

### 3. GitHub Actions billing (the staging route for both of the above)

Actions is stopped for billing, so `staging-backup-drill.yml` cannot run the
drill with `secrets.STAGING_DATABASE_ADMIN_URL`, and the gates cannot be
produced on a clean machine. Restoring it would clear routes 1 and 2 at once.

---

## Staging acceptance: BLOCKED, not failed

`project-control/completion/evidence/STAGING_ACCEPTANCE_4018cb962f.json`
records all 33 journey steps as BLOCKED, with three named blockers
(`GH-ACTIONS-DOWN`, `STAGING-NO-CREDENTIAL`, `STAGING-NO-DATA`) and an owner
action against each. Three checks did pass against the live staging API -
`/health`, `/ready`, and a 401 on an unauthenticated read - and two failed: the
garage list is empty and the demo login is refused. **A BLOCKED record is not a
soft pass**, and the file says so in its own text.

So the brief's "staging acceptance 3/3 with SHA" is **not met**, and cannot be
met from here: it needs a credential and seeded data on the staging host.

---

## MVP screen readiness, re-derived

From `project-control/MASTER_REGISTRY.json` at this commit. The status ladder is
cumulative and every rung is read from evidence the generator computes, so these
are not hand-set:

| Rung | Count |
|---|---|
| PRODUCTION_READY | 107 |
| TESTED | 48 |
| DATA_BACKED | 195 |
| IMPLEMENTED | 62 |
| BLOCKED | 31 |
| REFERENCE_ONLY | 28 |

**The 3 MVP journeys hold 51 screens.** 22 are PRODUCTION_READY; the other 29
are held by exactly two things, and the list is short enough to act on:

- **19** by `mobile=PARTIAL`
- **16** by a missing component test

Worth stating plainly, because the brief assumed otherwise: **no journey screen
is missing a loading, empty or error state.** That half of task 8 was already
done before this work started. The brief's "127 PARTIAL on mobile" is also
stale - it is 178 across the whole inventory, 19 on the journeys.

Two concrete promotions landed here:

- **D-Login** owed its designed mobile layout (`BLK-006`, HIGH) while being the
  way into all three journeys. Its mobile board is not the desktop board
  reflowed - a navy header band carrying the title, Terms anchored to a white
  footer bar - so it was built that way. Now `mobile: DONE`,
  `PRODUCTION_READY`, and `designedMobileOwed` is 0.
- **F-082** as described above. `mockOnly` is now 0.

Both CRITICAL and HIGH blockers are therefore gone. Two MEDIUM remain:
`BLK-009` (1 design not in the registry: `PublicPortal.Marketplace`) and
`BLK-010` (49 screen files unreachable from any route).

---

## Scope decisions still unsigned

`project-control/decisions/OWNER_SIGNOFF_PACK.md` lists **25** signable items,
not the 10 the brief expected - 8 scope, 7 provider, 9 org-config, 1
requirements countersignature. Every `SIGN / REJECT` line is blank. Nothing in
it was signed, and no owner sign-off was invented anywhere in this work.

Provider readiness: **1 of 9 verified** - ZATCA Fatoora, sandbox only, and that
run proved the pipeline rather than a production CSID. Three providers are
needed for MVP (ZATCA, a payment gateway for journey step 7, SMS/OTP), eight are
proposed for deferral. The payment gap has its own record,
`DEC-MVP-PAYMENT.md`, proposing launch on counter tenders with online card
after; it is AWAITING_OWNER_SIGNATURE and unsigned.

---

## Two corrections to the brief's premises

Recorded because they change what the owner is deciding:

1. **HyperPay is not implemented in this tree.** Moyasar is the implemented
   adapter. Choosing HyperPay carries build cost, which is why it is option C
   in the payment record rather than the assumed default.
2. **Journey step 33 is the supplier A/P payment (SUP-11), not card checkout.**
   The card gap is at steps 7 and 21. Step 21 is a counter tender and already
   covered - Mada, cash, Visa, Mastercard, credit, bank transfer and cheque are
   all in the contract with Arabic labels. Only step 7, a customer paying by
   card with nobody at a counter, needs a gateway.

---

## What would make this a GO

In dependency order, and none of it is code:

1. Put a database URL pair and `JWT_SECRET` in the gate runner's environment,
   then re-run `node project-control/release-gates.mjs`. That decides eight
   gates at once (RB-04 to RB-08, RB-14) and lets the drill write a fresh record
   for RB-11/RB-12.
2. Exclude the build temp directory from real-time scanning, or restore CI, then
   re-run `node app/scripts/golden-paths.mjs` and the browser sweeps. That
   decides RB-03.
3. Seed staging and supply a login, then re-run the live journey suite for the
   3 MVP journeys, to replace the BLOCKED acceptance record with a measured one.
4. Sign or reject the 25 items in the sign-off pack - in particular the payment
   launch decision, which determines whether journey step 7 ships at all.

Until 1 and 2 are done, the remaining gates are not failing. They are unmeasured,
and this audit will not call an unmeasured gate a pass.

---

## Addendum, same day: after merging origin (85 commits)

Everything above was derived at `fa7072ebeb`. Pushing this work meant merging the
85 commits this branch had gained, and three of its statements have to be
corrected against what that merge brought in. The verdict does not change.

**Golden paths were measured, on this branch, elsewhere.** The merged branch
carries a `project-control/GOLDEN_PATHS.json` written at
`ff238dacfcfcfacdcdfcd84848645a8dc75e39d4` recording **23 of 23 PASSING, 0
failing, 0 unwritten**, from a real Playwright run over desktop and mobile. So
"golden paths 23/23" in the brief *was* met by another session, and the claim
above that it could not be measured was true only of this machine. Two caveats
stand: that record carries `releaseDirty: true`, so its SHA does not pin the
tree it ran against, and RB-03 is still UNCHECKABLE here for a different and
correct reason — the gate refuses it as evidence for a different commit, in its
own words, "A green run from another commit or the other lane is not evidence
for this tree."

**RB-10 is FAIL again, and the finding behind it does not hold up.** The
documentation placeholders are still clean and gitleaks reports 0 findings over
the working tree and history. The gate now fails on `ROT-005`, which records
"Google AI Studio API key material" in a saved browser page at
`project/2/API keys _ Google AI Studio.mhtml`. **That entry is a false
positive**, investigated the same day and written up in
`project-control/completion/evidence/ROT-005_FALSE_POSITIVE_INVESTIGATION.json`:

- The literal string `AIza` does not appear anywhere in the file — not in the
  raw bytes, not with quoted-printable soft line-breaks stripped (in case a key
  had been split across lines), and not inside its one base64 part after
  decoding. There is no Google API key in it, masked or whole.
- Re-running gitleaks 8.30.1 over the blob gives 21 `generic-api-key` hits whose
  captured values are 16–23 characters at entropy 3.57–4.01. A real Google key
  is 39 characters at entropy about 5. The matches sit on Angular markup —
  `ms-api-key-key-string _ngcontent=`, `MakerSuiteVeMetadataKey:` — so the rule
  matched the words *api-key* in CSS class names and captured the adjacent
  component scoping hash. Most captured values end in `3D` or `D=`: a
  URL-encoded equals sign.
- Eleven other credential shapes (ya29 tokens, refresh tokens, OAuth client ids,
  session cookies, `Set-Cookie`, bearer headers, JWTs, PEM keys, AWS keys, Slack
  tokens, Stripe live keys) return zero. The 541 high-entropy tokens are inline
  base64 font and image data; one is a `fonts.gstatic.com` `font?kit=` parameter.

The page was saved with the key values hidden behind AI Studio's show action, so
the capture recorded the table and not the secrets. The file is already off
every tip, removed on 2026-11-20 by `1d2a7f0e31`, so no history rewrite is
needed on security grounds. **The owner closed ROT-005 as a false positive on
2026-11-21**, on that evidence and in preference to a precautionary rotation, so
the entry moved out of `pending` with `resolvedWithoutRotation: true` — nothing
was rotated, because nothing needed rotating. RB-10 is **PASS** again, and the
rotation log has no pending entry left for the first time.

While checking whether anything like it was missed: that `.mhtml` is the only
saved page ever committed on any branch, and the one real `.env` in history
(`a756981ef7`, 2026-07-25, a local `postgres@localhost/slis_gms` password and a
41-character SESSION_SECRET) is already `ROT-001`/`ROT-002`, both rotated and
confirmed by the owner on 2026-10-01.

**Gate count: 5 PASS / 2 FAIL / 7 UNCHECKABLE.** It went to 4 PASS on the merge
when RB-10 fell to ROT-005, and back to 5 PASS when that entry was closed as a
false positive. RB-01, RB-02, RB-09 and RB-13 held throughout. The only gates
still FAIL are RB-11 and RB-12, both on the one withheld database credential, so
**the owner list below is unchanged: a database credential, a host file-system
setting, CI billing, and the 25 unsigned decisions.** Nothing new was added to
it.

One more correction, to the migrations rather than the gates: the merge revealed
that `0166_rls_gap_tables` committed here is the same migration the branch had
already landed as `0163_rls_gap_tables`, promoted from `drizzle/drafts/`. Git
merged the journal into duplicate indexes 166 and 167 without reporting a
conflict. The duplicate was dropped, and `0167_automation_outbox` — genuinely
new, but numbered onto indexes the remote had taken, and creating tables no code
in the tree reads yet — was parked at `server/drizzle/drafts/automation_outbox.sql`
with the reason in its header, to be promoted with `drizzle-kit generate`.
