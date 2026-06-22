# SALIS users → `identity_users` — Zero-Downtime Migration Plan

> **Plan DB-S1.5 deliverable B.** Designed by `database-lead` working from the
> S1 schemas, the C4 architecture doc, and SALIS's existing auth surface.
>
> **Goal:** absorb SALIS's existing user records into the platform `identity_*`
> rails losslessly — **no password resets**, no SALIS downtime, no broken
> sessions — and end in a state where one login serves SALIS admin, SALIS
> provider, and the consumer mobile app (per ADR-0003).
>
> **Non-goals:** rewriting SALIS's RBAC (tenant-tier permissions stay in SALIS
> for now), unifying sessions across consumer mobile + SALIS web in this
> migration, KYC tier upgrades beyond what SALIS already has.

---

## 0. Hard constraints (non-negotiable)

| # | Constraint | Source |
|---|---|---|
| 0.1 | No user is forced to reset their password during or after the migration. | Plan DB-S1.5 |
| 0.2 | No SALIS downtime. Dev/staging may have brief read-only windows; prod must not. | Program-plan §1.5 critical path |
| 0.3 | Tenant guard (multi-tenant isolation by `garageId`) is preserved at every step. | `gms/CLAUDE.md` Tenant-guard rule |
| 0.4 | Every phase is rollback-safe. We can revert to "read from SALIS, write to SALIS" at any phase boundary without data loss. | Plan DB-S1.5 |
| 0.5 | Demo accounts (`@{DEMO_EMAIL_DOMAIN}`) continue to behave per `isDemoModeEnabled()` semantics. | `gms/server/auth.ts:69-74` |
| 0.6 | bcrypt(10) hashes are accepted on login until the user has logged in once post-flip and been opportunistically rehashed. | This doc §4 |
| 0.7 | The 4 CRITICAL security triggers from `0001–0004` are LIVE before any wallet flow touches identity records. | Plan SEC-S2 gate |

---

## 1. Source ↔ Target inventory

### SALIS source columns (`gms/shared/schema.ts:86-106`)

```ts
users {
  id            varchar PRIMARY KEY DEFAULT gen_random_uuid()
  fullName      varchar(255)
  email         varchar(255) UNIQUE NOT NULL
  password      varchar(255) NOT NULL              -- bcrypt(10) hash
  phone         varchar(20)
  profileImageUrl varchar(500)
  nationalId    varchar(50)
  isActive      boolean DEFAULT true
  createdAt     timestamp DEFAULT NOW()
  accessEndDate timestamp
  garageId      uuid REFERENCES garages(id)        -- TENANT KEY
  userType      varchar(50)
  firstName     varchar
  lastName      varchar
  updatedAt     timestamp DEFAULT NOW()
  role          varchar(50) DEFAULT 'ADVISOR'      -- per-tenant role
}
```

Related tables that depend on `users.id` (must keep pointing at SALIS, not be
re-pointed): `userRoleBranch`, `technicianProfiles`, `customerProfiles`,
`assistantProfiles`, `sessionLogs`, `activityLogs`, `mfaStatuses`, and ~60
others scoped by `userId varchar`. **We do not touch these.** The legacy
`users.id` remains the FK target for all SALIS-internal references.

### Platform target columns (`platform/schema/identity.ts`)

```
identity_users          (one row per SALIS user)
identity_profiles       (fullName / firstName / lastName / profileImageUrl)
identity_credentials    (kind='password', secret=existing bcrypt hash)
identity_kyc            (tier=tier1 if nationalId present; cipher tbd — see §6)
identity_salis_link     (identity_user_id ↔ salis users.id ↔ salis_garage_id)
```

### Column mapping

| SALIS column | Platform target | Notes |
|---|---|---|
| `users.id` (varchar) | `identity_salis_link.salisUserId` (text) | Bridge only. New `identity_users.id` is a freshly minted uuid. |
| `users.email` | `identity_users.email` | Lowercase + NFKC normalize on insert. SALIS unique constraint guarantees no dup. |
| `users.phone` | `identity_users.phoneE164` | Must convert to E.164 — SALIS allows free-form. Rows that fail E.164 land NULL + log. |
| `users.password` | `identity_credentials.secret` (kind=`password`) | bcrypt(10) hash stored as-is. Detected at login by PHC prefix `$2b$` / `$2a$`. |
| `users.fullName/firstName/lastName/profileImageUrl` | `identity_profiles.*` | Direct copy. |
| `users.nationalId` | `identity_kyc.nationalIdCipher` + `tier=tier1` | Envelope-encrypted via the KMS spec from Plan SEC-S2. If KMS isn't ready in S2, **omit nationalId** from migration and re-collect at next Nafath KYC event. |
| `users.isActive` | `identity_users.status` | `true → active`, `false → suspended`. `accessEndDate` past = `suspended`. |
| `users.userType` | `identity_users.kind` | `customer → consumer`, anything else → `garage_staff`. Mapping table below. |
| `users.role` | NOT MIGRATED to platform RBAC | Stays in SALIS `users.role`. Platform RBAC (`identity_roles`) is for cross-mini-app capabilities only — per `platform/schema/identity.ts:343-372` comment. |
| `users.garageId` | `identity_salis_link.salisGarageId` (text) | Bridge for the SALIS tenant. Platform has no garage table yet. |
| `users.createdAt` | `identity_users.createdAt` | Direct copy. |
| `users.updatedAt` | `identity_users.updatedAt` | Direct copy. |

#### `users.userType` → `identity_users.kind` mapping

| SALIS `userType` | Platform `kind` |
|---|---|
| `customer` (or NULL with no `garageId`) | `consumer` |
| `admin`, `manager`, `advisor`, `technician`, `accountant`, `assistant` | `garage_staff` |
| `super_admin` (platform-level SALIS admin) | `platform_staff` |
| Anything else | `garage_staff` (safe default; flagged in log) |

---

## 2. Phase plan (A → F)

```
A. PRE        Schema + triggers in place, no platform reads/writes.
B. BACKFILL   One-way copy SALIS → identity. Idempotent re-runnable.
C. DUAL-WRITE SALIS writes mirror to identity in the same tx. Reads still SALIS.
D. VERIFY     Reconciliation report; freeze deploys until clean.
E. FLIP       SALIS auth becomes adapter over identity. Opportunistic rehash.
F. RETIRE     Drop dual-write; `users` becomes a view onto `identity_*`.
```

Each phase is a deployable artifact. Rollback at any phase boundary returns the
system to the previous phase's behavior without data loss.

---

### Phase A — PRE

**What changes:** nothing user-facing. The `platform/migrations/0000-0005`
chain has been applied. SALIS runs against `users` as today.

**Exit gate:** Plan SEC-S2 returns `PASS` on the migration chain.

**Rollback:** N/A (no state change).

---

### Phase B — BACKFILL (one-way copy)

**What changes:** a backfill script runs in production, copying every SALIS
user row into `identity_*`. Idempotent — re-runs are upserts keyed on
`identity_salis_link.salisUserId`.

**Pseudocode (target: `platform/scripts/backfill-salis-users.ts`):**

```ts
// Runs against BOTH databases. Reads from SALIS, writes to platform.
// One-way only. SALIS is unaware of platform during Phase B.

for (const salisUser of selectFromSalis(`SELECT * FROM users ORDER BY id`)) {
  await platformDb.transaction(async (tx) => {
    const existing = await tx.query.identitySalisLink.findFirst({
      where: eq(identitySalisLink.salisUserId, salisUser.id),
    });

    const identityId = existing?.identityUserId ?? crypto.randomUUID();

    // 1. identity_users  (upsert)
    await tx.insert(identityUsers).values({
      id: identityId,
      kind: mapUserType(salisUser.userType, salisUser.garageId),
      status: deriveStatus(salisUser.isActive, salisUser.accessEndDate),
      email: normalizeEmail(salisUser.email),
      emailVerificationStatus: "verified",        // SALIS already trusts these
      phoneE164: tryNormalizePhone(salisUser.phone),
      phoneVerificationStatus: salisUser.phone ? "verified" : "unverified",
      locale: "ar-SA",
      createdAt: salisUser.createdAt,
      updatedAt: salisUser.updatedAt,
      metadata: { migrated_from_salis: true, source_role: salisUser.role },
    }).onConflictDoUpdate({
      target: identityUsers.id,
      set: { /* refresh mutable cols */ },
    });

    // 2. identity_profiles
    await tx.insert(identityProfiles).values({
      userId: identityId,
      firstName: salisUser.firstName,
      lastName: salisUser.lastName,
      displayName: salisUser.fullName,
      avatarUrl: salisUser.profileImageUrl,
      countryCode: "SA",
      timezone: "Asia/Riyadh",
    }).onConflictDoUpdate({ target: identityProfiles.userId, set: { /* … */ } });

    // 3. identity_credentials  (password, bcrypt(10), as-is)
    //    Only insert if no active password credential already exists for this
    //    identity user — re-runs must NOT overwrite a credential that may have
    //    been argon2-rotated in Phase E.
    const hasActivePassword = await tx.query.identityCredentials.findFirst({
      where: and(
        eq(identityCredentials.userId, identityId),
        eq(identityCredentials.kind, "password"),
        isNull(identityCredentials.revokedAt),
      ),
    });
    if (!hasActivePassword) {
      await tx.insert(identityCredentials).values({
        userId: identityId,
        kind: "password",
        secret: salisUser.password,    // existing bcrypt hash, verbatim
        createdAt: salisUser.createdAt,
      });
    }

    // 4. identity_kyc  (only if nationalId AND KMS is ready)
    if (salisUser.nationalId && kmsReady()) {
      await tx.insert(identityKyc).values({
        userId: identityId,
        tier: "tier1",
        nationalIdCipher: await kms.encrypt(salisUser.nationalId),
        nationalIdCountry: "SA",
      }).onConflictDoNothing();
    }

    // 5. identity_salis_link  (the bridge — the whole point of this migration)
    await tx.insert(identitySalisLink).values({
      identityUserId: identityId,
      salisUserId: salisUser.id,
      salisGarageId: salisUser.garageId,
    }).onConflictDoUpdate({
      target: identitySalisLink.salisUserId,
      set: { salisGarageId: salisUser.garageId, linkedAt: sql`NOW()` },
    });

    // 6. identity_audit_log
    await tx.insert(identityAuditLog).values({
      userId: identityId,
      event: "user_reactivated",   // closest match; consider adding "user_migrated"
      detail: { source: "salis_backfill", salis_user_id: salisUser.id },
    });
  });
}
```

**Throughput / rate:** batch by 500 rows, commit per batch. ~10k SALIS users
backfills in <2 minutes on a single connection. Re-runnable.

**Exit gate:**
- All SALIS `users` rows have a matching `identity_salis_link` row.
- Reconciliation count: `COUNT(*) FROM users = COUNT(*) FROM identity_salis_link`.
- Spot-check: 50 random SALIS users open in both DBs, every field matches the mapping table above.

**Rollback:** truncate `identity_*` tables (they're write-only in Phase B);
SALIS unaffected. The full chain is `TRUNCATE identity_audit_log,
identity_salis_link, identity_credentials, identity_kyc, identity_profiles,
identity_users CASCADE;`.

---

### Phase C — DUAL-WRITE

**What changes:** SALIS's auth surface (signup, profile update, password
change, deactivation) gains a thin adapter that mirrors every write into the
`identity_*` tables. Reads still go to SALIS — this phase is invisible to
end users.

**Adapter sketch (lives in `gms/server/auth.ts` or a new `gms/server/identity-bridge.ts`):**

```ts
// Pseudocode — actual implementation in BP-IDENTITY-S2.
// Imports the platform db client (separate connection per ADR-0006).

export async function salisCreateUser(input: NewSalisUser): Promise<User> {
  // 1. SALIS-side insert as today (authoritative).
  const salisUser = await db.transaction(async (tx) => {
    return tx.insert(users).values(input).returning().then(takeOne);
  });

  // 2. Platform-side mirror. If this fails, log loudly but DO NOT fail the
  //    SALIS write — the backfill job will catch up. Mark this user as
  //    "platform-mirror-dirty" in identity_audit_log so reconciliation
  //    knows to re-check.
  try {
    await mirrorToIdentity(salisUser);
  } catch (err) {
    logger.error("identity mirror failed", { salisUserId: salisUser.id, err });
    await enqueueMirrorRetry(salisUser.id);
  }

  return salisUser;
}
```

**Cross-DB caveat (ADR-0006 open):** if SALIS and platform Postgres are
separate clusters, the dual-write is **not** atomic. Choices:
1. **Best-effort + retry queue** (recommended). Failures are logged and a
   retry queue catches them; reconciliation is the safety net. Tolerates
   short outages of the platform DB without affecting SALIS.
2. **Two-phase commit via foreign-data wrapper.** Heavy; defer.
3. **Outbox pattern.** SALIS writes a row into a local `outbox` table in the
   same tx; a relay process drains it to platform. Cleanest if you're going
   to need it elsewhere — recommend this if ADR-0006 lands on "separate DBs."

Pick the strategy when ADR-0006 closes. Until then, assume best-effort+queue.

**Exit gate:**
- 7 days of dual-write with zero retry-queue depth.
- Sample-based reconciliation (1% of users daily) finds zero drift.

**Rollback:** disable the mirror call. Identity records that diverged stay as
they are — Phase D's reconciliation catches them.

---

### Phase D — VERIFY

**What changes:** a nightly reconciliation job compares the two sources of
truth column-by-column. Output is a report; alerts on drift.

**Reconciliation query shape:**

```sql
-- Run against a federation view or a freshly copied SALIS snapshot.
SELECT s.id AS salis_id,
       l.identity_user_id,
       (CASE WHEN s.email <> i.email THEN 'email' END) AS email_drift,
       (CASE WHEN s.phone IS DISTINCT FROM i.phone_e164 THEN 'phone' END) AS phone_drift,
       (CASE WHEN s.password <> c.secret THEN 'password' END) AS password_drift,
       (CASE WHEN s.is_active AND i.status <> 'active' THEN 'status' END) AS status_drift,
       (CASE WHEN s.garage_id IS DISTINCT FROM l.salis_garage_id THEN 'garage' END) AS garage_drift
  FROM salis.users s
  LEFT JOIN platform.identity_salis_link l ON l.salis_user_id = s.id
  LEFT JOIN platform.identity_users i ON i.id = l.identity_user_id
  LEFT JOIN platform.identity_credentials c
    ON c.user_id = i.id AND c.kind = 'password' AND c.revoked_at IS NULL;
```

**Drift response policy:**
- `password_drift` AFTER Phase E is **expected** (opportunistic rehash). Ignore
  rows where `c.secret` starts with `$argon2id$`.
- `garage_drift` is a SALIS tenant move — re-run the bridge update for that user.
- Any other drift triggers an investigation and a corrective backfill row.

**Exit gate:**
- 14 consecutive days of clean reconciliation.
- Reconciliation report archived for compliance audit.

**Rollback:** no schema change; nothing to roll back.

---

### Phase E — FLIP (reads switch to platform; opportunistic rehash)

**What changes:** SALIS's `LocalStrategy` becomes a thin adapter over the
identity rail. Login flow:

```
1. User POSTs email + password to SALIS /login.
2. SALIS adapter:
   a. Find identity_users by normalizeEmail(email). If none → fall back to
      SALIS users (transitional path; will be removed at Phase F).
   b. Find active password credential for identity_users.id.
   c. Detect hash format:
        - $2a$ / $2b$ / $2y$  →  bcrypt
        - $argon2id$          →  argon2id
      Verify accordingly.
   d. If bcrypt and verify OK → opportunistically rehash:
        - Compute argon2id(password).
        - INSERT new identity_credentials (kind=password, secret=argon2 hash).
        - UPDATE old credential SET revoked_at = NOW(), revoked_reason='auto_rehash_after_login'.
   e. Check identity_users.status = 'active'.
   f. Check demo-domain rule (per gms/server/auth.ts:69-74) against identity_users.email.
   g. Hydrate SALIS user row (via identity_salis_link.salisUserId) for downstream
      tenant-guard middleware — same RequestHandler shape, no breaking change.
   h. Issue SALIS session (Passport sessions on connect-pg-simple) as today.
      Identity sessions (identity_sessions) are NOT used by SALIS web yet —
      that's a Phase F+ unification.
   i. Emit identity_audit_log { event: 'login_success', detail: { client: 'salis_web' } }.
3. Failure paths emit identity_audit_log { event: 'login_failure', ... }.
```

**Why rehash on login, not bulk:** preserves rollback safety — pre-Phase-E
rows still authenticate via bcrypt. Bulk rehash would require knowing the
plaintext, which we don't have.

**Demo accounts:** the demo-domain gate continues to fire on the identity
adapter, against `identity_users.email`. Same semantics, same failure mode.

**Tenant guard:** the adapter hydrates the legacy SALIS `User` shape from the
bridge so the existing `tenantGuard` middleware needs no change. Every SALIS
route continues to see `req.user.garageId` exactly as today.

**Consumer mobile (when it ships):** signs up directly against the identity
rail. New consumer users get NO `identity_salis_link` row — they have no SALIS
counterpart. This is fine; the bridge is one-way for legacy users only.

**Exit gate:**
- 30 days post-flip with login success rate ≥ 99.5% of pre-flip baseline.
- ≥ 80% of active users have rehashed (argon2id credentials).
- Zero CRITICAL findings on identity_audit_log review.

**Rollback:** revert the auth.ts adapter; SALIS reads from `users` again.
Identity credentials added in this phase are not destroyed — a re-flip resumes
where we left off.

---

### Phase F — RETIRE

**What changes:**
1. Disable the dual-write mirror. All writes now go to identity first; SALIS
   `users` becomes a **view** over `identity_users JOIN identity_salis_link`:

   ```sql
   CREATE VIEW users AS
     SELECT l.salis_user_id     AS id,
            i.email,
            (SELECT secret FROM identity_credentials
               WHERE user_id = i.id AND kind = 'password' AND revoked_at IS NULL
               ORDER BY created_at DESC LIMIT 1)  AS password,
            p.display_name      AS full_name,
            i.phone_e164        AS phone,
            p.avatar_url        AS profile_image_url,
            (... etc)
       FROM identity_salis_link l
       JOIN identity_users i ON i.id = l.identity_user_id
       LEFT JOIN identity_profiles p ON p.user_id = i.id;
   ```

   This requires SALIS routes that mutate `users` to switch to mutating
   `identity_*` via the bridge — a small, mechanical refactor.

2. The 60+ SALIS tables that FK to `users.id` keep working because the view's
   `id` column equals `identity_salis_link.salis_user_id`.

3. Bulk force-rehash for the long-tail of users who never logged in:
   - Email them a "your password expires in 14 days — log in to keep your
     account active" notification.
   - After 14 days, set those `identity_users.status = 'locked'` and require a
     password reset via email link.

4. Drop the bridge eventually (months later): SALIS routes stop using
   `users.id` directly; everything becomes `identity_users.id`. The bridge
   becomes a one-time forwarding table.

**Exit gate:** all SALIS internal references migrated; bridge can be dropped.

**Rollback:** the view is a CREATE OR REPLACE — replacing it back with the
table (from a snapshot) restores SALIS. Painful, but possible.

---

## 3. Cross-DB / ADR-0006 dependency

This plan assumes the dual-write target is reachable from the SALIS process.
Two cases:

| ADR-0006 outcome | Implication for this migration |
|---|---|
| Shared cluster, separate DBs | Use a single connection pool with `SET search_path` per query. Dual-write is two SQL statements in the same client transaction; atomic. |
| Separate clusters (PDPL-driven separation) | Dual-write is NOT atomic. Use the **outbox pattern**: SALIS writes a row into a local `salis_outbox` table in the same tx as the SALIS user update. A relay process drains the outbox into the platform DB. Re-runnable. |

The plan's phase boundaries do not change; only the implementation of
`mirrorToIdentity()` does.

---

## 4. Password lifecycle table

| State | bcrypt(10) hash on row | argon2id hash on row | Login behavior |
|---|---|---|---|
| Pre-Phase-B | YES (in `users.password`) | — | SALIS auth, bcrypt verify. |
| Phase B done | YES | — | Same. Identity has a copy of the bcrypt hash. |
| Phase E, never logged in since flip | YES (in `identity_credentials`) | — | Adapter verifies bcrypt; row migrated as-is. |
| Phase E, logged in once since flip | YES (revoked) | YES (active) | Adapter detects argon2, verifies argon2. |
| Phase F long-tail | YES (revoked) | — | Forced password reset email + temporary lock if not used. |
| Final | — | YES | One credential per user. |

**No user ever sees a password reset prompt because of the migration itself.**
The only forced-reset population is users who haven't logged in since Phase E
+ a grace window — and that's measured as a small fraction.

---

## 5. Sessions

We do NOT unify sessions in this migration. SALIS web keeps its
`connect-pg-simple` cookie sessions (table `sessions`) untouched. The consumer
mobile app gets its own `identity_sessions` rows. Both reference the same
`identity_users.id` ultimately, but the wire protocols stay separate.

Unification is a later concern (post-Wedge-1 launch) and gets its own ADR.

---

## 6. KYC / nationalId — coordinated with security-lead

Per security-lead H-7, `national_id_cipher` is a PDPL data-minimization concern.
Two paths:

1. **Backfill nationalId encrypted (current plan, default).** Requires KMS
   from ADR-0009 in production. Acceptable per PDPL with documented lawful
   basis (ZATCA invoice re-presentation).
2. **Skip nationalId in backfill.** Re-collect at the next Nafath KYC event.
   Eliminates a high-value breach target.

**Recommendation:** option 2 if Wedge-1 launch is before ADR-0009 closes;
option 1 if KMS is live. Decided by `security-lead` + `business-analyst`
during Plan SEC-S2.

---

## 7. Reconciliation invariants (what we monitor forever)

Even after Phase F, the reconciliation pass runs nightly (cost: a single
query):

- `COUNT(users) - COUNT(identity_salis_link)` ≤ 0  (no orphan SALIS users)
- All `identity_users.email` values unique (enforced by partial index)
- All `identity_credentials WHERE kind = 'password' AND revoked_at IS NULL`
  count = 1 per user (enforced by partial index)
- Sum of SALIS-side `users.is_active = true` ≈ identity `status = 'active'`
  (within tolerance for in-flight Phase-E rehashes)

---

## 8. Runbook checklist (the actual operator script)

```
□ Phase A — confirm SEC-S2 PASS, platform 0000-0005 applied to prod.
□ Phase B — run backfill script, await zero retries.
□ Phase B — verify count parity + sample-check 50 users.
□ Phase C — deploy SALIS auth.ts with mirror adapter behind a feature flag.
□ Phase C — enable flag for 5% of writes, monitor retry queue.
□ Phase C — ramp to 100% of writes.
□ Phase D — run nightly reconciliation for 14 days; zero drift.
□ Phase E — security-lead signs off on auth adapter PRD.
□ Phase E — deploy adapter behind feature flag; canary on platform_staff first.
□ Phase E — ramp to 5% / 25% / 100% with login-success-rate alerting.
□ Phase E — observe 30-day rehash window.
□ Phase F — replace users table with view; refactor SALIS write paths.
□ Phase F — bulk force-reset the long tail (lock-after-grace).
□ Phase F — drop identity_salis_link once SALIS refs are migrated.
```

Each box is a deploy-and-verify gate. No box advances until the previous one
is green.

---

## 9. Open dependencies (tracked elsewhere)

| Dependency | Owner | Doc |
|---|---|---|
| ADR-0006 (shared vs separate Postgres) | `system-architect` | `platform/docs/program-plan.md` §5 |
| ADR-0009 (KMS for PII envelope) | `security-lead` | Plan SEC-S2 |
| BP-IDENTITY-S2 (the actual adapter code) | `backend-platform-lead` | Plan in `program-plan.md` §3.3 |
| SEC-S2 (migration chain re-review) | `security-lead` | Pending Opus availability |
| Demo-mode parity verification | `qa-lead` | Plan QA-STRATEGY-S2 §login-paths |

This document is owned by `database-lead` and refreshed at each phase boundary.
