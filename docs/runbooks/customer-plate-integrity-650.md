# Customer and plate integrity (#650): legacy duplicates and last-visit retention

**Status:** prepared for the owner's authorization. Nothing in this runbook has
been run against any real database. Migration `0219_plate_equivalence`
(re-number at merge) adds the database rule and changes **no existing row**.

## 1. What the code already guarantees (no action needed)

- **One plate, one live car per organization.** `public.salis_plate_canon(plate)`
  gives `ABJ 1234`, `ابح ١٢٣٤`, `1234 ABJ` and the invisible-mark variants one
  key. The `vehicles_plate_canon_guard` trigger refuses a second live,
  unflagged vehicle with that key in the same organization, under the platform
  scope so row-level security cannot hide the first one, and serialises the
  check with a transaction advisory lock. The API returns 409 on `plate`.
- **A car saved before the rule keeps its spelling.** Typing `ابح ١٢٣٤` on a
  booking or job card for a car already on file resolves the row stored under
  that spelling first; only a genuinely new car is stored as `ABJ 1234`.
- **Different organizations are independent.** The same plate in another
  organization never blocks or is modified.
- **Legacy pairs are untouched.** Rows written before the migration that share
  a canonical key are grandfathered for ordinary edits; a third car of that
  class, restoring a deleted twin, or moving a plate into the class is refused.

## 2. Read-only discovery (run first; changes nothing)

Connect with `DATABASE_ADMIN_URL` (platform scope) inside a **read-only**
transaction.

```sql
BEGIN READ ONLY;
SELECT set_config('app.scope', 'platform', true);

-- Every live pair/group sharing one canonical plate key, with history counts.
WITH groups AS (
  SELECT org_id, plate_canon
    FROM vehicles
   WHERE deleted_at IS NULL AND duplicate_of_id IS NULL AND plate_canon IS NOT NULL
   GROUP BY org_id, plate_canon
  HAVING count(*) > 1
)
SELECT o.name AS org, v.org_id, v.id, v.plate, v.plate_canon, v.created_at,
       v.customer_id, v.owner_name,
       (SELECT count(*) FROM job_cards j WHERE j.vehicle_id = v.id) AS job_cards,
       (SELECT count(*) FROM appointments a WHERE a.vehicle_id = v.id) AS appointments,
       (SELECT count(*) FROM vehicle_parties p WHERE p.vehicle_id = v.id) AS parties,
       first_value(v.id) OVER (
         PARTITION BY v.org_id, v.plate_canon
         ORDER BY (SELECT count(*) FROM job_cards j WHERE j.vehicle_id = v.id) DESC,
                  v.created_at, v.id
       ) AS suggested_keeper
  FROM vehicles v
  JOIN groups g ON g.org_id = v.org_id AND g.plate_canon = v.plate_canon
  JOIN organizations o ON o.id = v.org_id
 WHERE v.deleted_at IS NULL AND v.duplicate_of_id IS NULL
 ORDER BY o.name, v.plate_canon, v.created_at, v.id;

-- Rows already flagged by 0185 (same command: npm run db:identity-collisions).
SELECT 'vehicle' AS entity, d.org_id, d.id, d.plate, d.duplicate_of_id, d.deleted_at
  FROM vehicles d WHERE d.duplicate_of_id IS NOT NULL;

-- Every foreign key that points at vehicles, so no history table is missed.
SELECT conrelid::regclass AS referencing_table, a.attname AS column
  FROM pg_constraint c
  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
 WHERE c.contype = 'f' AND c.confrelid = 'vehicles'::regclass
 ORDER BY 1, 2;

-- Last-visit backfill check for retention: customers whose new last_visit_at
-- is earlier than created_at (the eraser will then count them as due sooner).
SELECT o.name AS org, c.id, c.name, c.created_at, c.last_visit_at, c.vehicle_count
  FROM customers c JOIN organizations o ON o.id = c.org_id
 WHERE c.last_visit_at IS NOT NULL AND c.last_visit_at < c.created_at
 ORDER BY o.name, c.last_visit_at;
ROLLBACK;
```

Export the results with the approval request. Suggested keeper is the row with
the most job cards, then the oldest; **the owner decides each group.**

## 3. Authorized correction steps (only after written owner approval)

Never run these in an automated migration, CI job, or task. Do not edit or
delete invoices, payments, journal entries, staff data, or part costs. The
correction re-points vehicle links and hides the duplicate; it never rewrites
history.

1. **Approval and backup.** Record written owner approval naming each
   `(org_id, duplicate_id, keeper_id)` and the person executing. Take and
   verify a backup (`npm run ops:backup`) and record its id/time.
2. **Freeze writes.** Announce a short maintenance window; stop the API or set
   the database read-only for the target organization.
3. **Pre-counts.** For each approved group record counts of `job_cards`,
   `appointments`, every other FK table found in section 2, and
   `customers.vehicle_count` / `last_visit_at` / `total_spent_halalas`.
4. **One transaction per group, with audit rows.** As the migration owner with
   platform scope, for each `(org, duplicate, keeper)`:
   - `UPDATE` each referencing table's `vehicle_id` from duplicate to keeper
     where the move cannot violate a uniqueness rule (for `vehicle_parties`
     skip/merge pairs that already exist on the keeper and report them).
   - Set the duplicate `duplicate_of_id = keeper` (the trigger allows it and
     it is excluded from the canonical rule). Only if the duplicate is a test
     car with no remaining history (for example the staging `AUDIT 0001` pair)
     may the owner instead approve soft-deleting it with `deleted_at = now()`.
   - Insert an `audit_log` row per changed row recording actor, entity,
     before/after ids and reason "plate equivalence correction".
   - Recompute customer figures with `SELECT customer_activity_rebuild();`
     only if counts moved; confirm `vehicle_count` and `last_visit_at` equal
     the figures from the keeper's linked rows.
5. **Post-checks.** Re-run section 2: no unflagged live pair remains for the
   approved groups; totals of job cards, appointments and parties are unchanged
   (only their `vehicle_id` moved); money totals unchanged. Keep the query
   output and audit rows with the approval record.
6. **Rollback.** Restore from the backup if any count differs unexpectedly or
   any money/staff row changed. Never patch history in place.

## 4. Retention review of the last-visit backfill (0218)

- `customerContactEraser.plan` counts a customer from
  `coalesce(last_visit_at, created_at)` (`server/src/retention/erasers/index.ts`).
  Before 0218 `last_visit_at` was always null, so long-standing regular
  customers could be planned for erasure; the backfill now protects them.
- A customer whose only job cards were created **before** the customer row
  (migrated/back-dated records) gets `last_visit_at < created_at` and becomes
  due for erasure sooner than before. Query them with the last statement in
  section 2 **before the first retention run on staging** and have the owner
  decide whether any need an exemption; do not edit the dates automatically.
- Erasure keeps `vehicle_count`, `last_visit_at` and
  `total_spent_halalas` (the workshop's operating history) and removes only
  contact columns; the backfilled figures therefore do not create new personal
  data.
- Segments and marketing audiences that filter on "no visit for N days" or
  "after a visit" now match real people where they previously matched nobody.
  Re-check any saved rule's audience before running a marketing campaign.

## 5. Staging clean-up noted in #650

- `AUDIT 0001` appears twice in the staging vehicle list; `npm run
  db:identity-collisions` lists any row flagged `duplicate_of_id`. Decide with
  the owner which is the test row; if it has no linked job cards, invoices or
  parties, soft-delete it with approval as in step 4. Do not run this from a
  task.
