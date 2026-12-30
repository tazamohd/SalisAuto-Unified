-- A customer's vehicle count and last visit, kept from the vehicles and the
-- job cards themselves.
--
-- `customers.vehicle_count` and `customers.last_visit_at` are read by the
-- customer list, by segments ("no visit for N days", "at least N vehicles"), by
-- the marketing audiences and by the eraser of old customer data, but nothing
-- ever wrote them after the row was created: every real customer read 0
-- vehicles and no visit. They are now kept the way 0184 keeps the spend.
--
-- WHAT COUNTS
--   vehicle_count   the customer's vehicles (`vehicles.customer_id`) that are
--                   not deleted. It follows a vehicle being added, deleted,
--                   restored or moved to another owner.
--   last_visit_at   when the latest job card opened for the customer
--                   (`job_cards.customer_id`) and not deleted was opened, i.e.
--                   its `created_at`. A card that names a customer only in
--                   words counts for nobody: a name is never matched.
--
-- HOW
--   The count is one signed delta per customer and statement, added with
--   `x = x + delta` as in 0129 and 0184, so concurrent writers compose under
--   READ COMMITTED. A date cannot be undone by subtraction: a new card moves
--   it forward with `greatest`, and a card that leaves (deleted, restored,
--   moved to another customer) has its customers' dates read again from the
--   cards. Every path, the new card's included, takes the customer row's lock
--   first and only then reads: so while one transaction is adding a card, even
--   a back-dated one that moves nothing, another that is deleting the latest
--   card waits, and then sees it. An UPDATE that touches none of that (a stage
--   move, an assignment) does nothing.
--   Customers are always written in (org_id, id) order, so two statements
--   cannot deadlock each other.
--
-- THE CUSTOMER'S VERSION
--   A car added or a job card opened is not an edit of the customer, so it must
--   not refuse the save of somebody who has that customer open. When a write
--   moves these two figures and nothing else, `version` and `updated_at` stay.
--   Every other write to a customer bumps them as before, 0184's spend too.
--
-- SAFETY (0184's)
--   The functions are SECURITY DEFINER with `app.scope` raised to 'platform'
--   for their own body only, because the customer may sit in a branch the
--   writer cannot see; the search path is
--   pinned, with pg_temp last; and the organization is
--   matched on every row, so an id from another tenant never reaches that
--   tenant's customer. `customer_activity_rebuild()` recomputes every customer:
--   the fill-in below, and the repair after a bulk load that bypassed the
--   triggers. The application role may not run it.

CREATE OR REPLACE FUNCTION customers_bump_version() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $fn$
BEGIN
  /* The whole row is compared, so a column added later still bumps. A generated
   * column has no value yet in NEW; `phone_key` follows `phone`, which is
   * compared. */
  IF (NEW.vehicle_count, NEW.last_visit_at) IS DISTINCT FROM (OLD.vehicle_count, OLD.last_visit_at)
     AND to_jsonb(NEW) - ARRAY['vehicle_count', 'last_visit_at', 'phone_key']
       = to_jsonb(OLD) - ARRAY['vehicle_count', 'last_visit_at', 'phone_key'] THEN
    RETURN NEW;
  END IF;
  NEW.version := OLD.version + 1;
  NEW.updated_at := now();
  RETURN NEW;
END;
$fn$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS customers_bump_version ON "customers";
--> statement-breakpoint
CREATE TRIGGER customers_bump_version BEFORE UPDATE ON "customers"
  FOR EACH ROW EXECUTE FUNCTION customers_bump_version();
--> statement-breakpoint
-- The recompute's read: one customer's latest live card.
CREATE INDEX "job_cards_customer_visit_idx" ON "job_cards" USING btree ("org_id","customer_id","created_at") WHERE "job_cards"."deleted_at" is null and "job_cards"."customer_id" is not null;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION customer_vehicle_count_apply() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp SET app.scope = 'platform' AS $fn$
DECLARE
  src text;
  d record;
BEGIN
  src := CASE TG_OP
    WHEN 'INSERT' THEN 'SELECT 1 AS sign, * FROM customer_vehicles_new'
    WHEN 'DELETE' THEN 'SELECT -1 AS sign, * FROM customer_vehicles_old'
    ELSE 'SELECT 1 AS sign, * FROM customer_vehicles_new UNION ALL SELECT -1 AS sign, * FROM customer_vehicles_old'
  END;
  FOR d IN EXECUTE format($q$
    SELECT x.org_id, x.customer_id, sum(x.sign)::integer AS delta
      FROM (%s) x
     WHERE x.customer_id IS NOT NULL
       AND x.deleted_at IS NULL
     GROUP BY x.org_id, x.customer_id
    HAVING sum(x.sign) <> 0
     ORDER BY x.org_id, x.customer_id
  $q$, src)
  LOOP
    UPDATE customers
       SET vehicle_count = vehicle_count + d.delta
     WHERE org_id = d.org_id AND id = d.customer_id;
  END LOOP;
  RETURN NULL;
END;
$fn$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION customer_last_visit_apply() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp SET app.scope = 'platform' AS $fn$
DECLARE
  d record;
BEGIN
  IF TG_OP = 'INSERT' THEN
    FOR d IN
      SELECT n.org_id, n.customer_id, max(n.created_at) AS opened_at
        FROM customer_jobs_new n
       WHERE n.customer_id IS NOT NULL
         AND n.deleted_at IS NULL
       GROUP BY n.org_id, n.customer_id
       ORDER BY n.org_id, n.customer_id
    LOOP
      /* Taken even when the date will not move: see HOW above. */
      PERFORM 1 FROM customers WHERE org_id = d.org_id AND id = d.customer_id FOR NO KEY UPDATE;
      UPDATE customers
         SET last_visit_at = greatest(last_visit_at, d.opened_at)
       WHERE org_id = d.org_id AND id = d.customer_id
         AND (last_visit_at IS NULL OR last_visit_at < d.opened_at);
    END LOOP;
    RETURN NULL;
  END IF;

  FOR d IN EXECUTE CASE TG_OP
    WHEN 'DELETE' THEN $q$
      SELECT DISTINCT o.org_id, o.customer_id
        FROM customer_jobs_old o
       WHERE o.customer_id IS NOT NULL
         AND o.deleted_at IS NULL
       ORDER BY 1, 2
    $q$
    ELSE $q$
      SELECT DISTINCT v.org_id, v.customer_id
        FROM customer_jobs_new n
        JOIN customer_jobs_old o ON o.id = n.id
       CROSS JOIN LATERAL (VALUES (n.org_id, n.customer_id), (o.org_id, o.customer_id)) AS v (org_id, customer_id)
       WHERE v.customer_id IS NOT NULL
         AND ((n.org_id, n.customer_id, n.created_at) IS DISTINCT FROM (o.org_id, o.customer_id, o.created_at)
              OR (n.deleted_at IS NULL) <> (o.deleted_at IS NULL))
       ORDER BY 1, 2
    $q$
  END
  LOOP
    PERFORM 1 FROM customers WHERE org_id = d.org_id AND id = d.customer_id FOR NO KEY UPDATE;
    UPDATE customers c
       SET last_visit_at = s.opened_at
      FROM (
        SELECT max(j.created_at) AS opened_at
          FROM job_cards j
         WHERE j.org_id = d.org_id
           AND j.customer_id = d.customer_id
           AND j.deleted_at IS NULL
      ) s
     WHERE c.org_id = d.org_id AND c.id = d.customer_id
       AND c.last_visit_at IS DISTINCT FROM s.opened_at;
  END LOOP;
  RETURN NULL;
END;
$fn$;
--> statement-breakpoint
-- Not SECURITY DEFINER, and EXECUTE is revoked from PUBLIC, as
-- `customer_spend_rebuild` (0184).
CREATE OR REPLACE FUNCTION customer_activity_rebuild() RETURNS void
LANGUAGE plpgsql SET search_path = public, pg_temp SET app.scope = 'platform' AS $fn$
BEGIN
  LOCK TABLE vehicles, job_cards IN SHARE MODE;
  UPDATE customers c
     SET vehicle_count = coalesce(v.held, 0),
         last_visit_at = j.opened_at
    FROM customers cu
    LEFT JOIN (
      SELECT org_id, customer_id, count(*)::integer AS held
        FROM vehicles
       WHERE customer_id IS NOT NULL AND deleted_at IS NULL
       GROUP BY org_id, customer_id
    ) v ON v.org_id = cu.org_id AND v.customer_id = cu.id
    LEFT JOIN (
      SELECT org_id, customer_id, max(created_at) AS opened_at
        FROM job_cards
       WHERE customer_id IS NOT NULL AND deleted_at IS NULL
       GROUP BY org_id, customer_id
    ) j ON j.org_id = cu.org_id AND j.customer_id = cu.id
   WHERE cu.id = c.id
     AND cu.org_id = c.org_id
     AND (c.vehicle_count IS DISTINCT FROM coalesce(v.held, 0)
          OR c.last_visit_at IS DISTINCT FROM j.opened_at);
END;
$fn$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION customer_activity_rebuild() FROM PUBLIC;
--> statement-breakpoint
DROP TRIGGER IF EXISTS vehicles_customer_count_insert ON "vehicles";
--> statement-breakpoint
CREATE TRIGGER vehicles_customer_count_insert AFTER INSERT ON "vehicles"
  REFERENCING NEW TABLE AS customer_vehicles_new
  FOR EACH STATEMENT EXECUTE FUNCTION customer_vehicle_count_apply();
--> statement-breakpoint
DROP TRIGGER IF EXISTS vehicles_customer_count_update ON "vehicles";
--> statement-breakpoint
CREATE TRIGGER vehicles_customer_count_update AFTER UPDATE ON "vehicles"
  REFERENCING OLD TABLE AS customer_vehicles_old NEW TABLE AS customer_vehicles_new
  FOR EACH STATEMENT EXECUTE FUNCTION customer_vehicle_count_apply();
--> statement-breakpoint
DROP TRIGGER IF EXISTS vehicles_customer_count_delete ON "vehicles";
--> statement-breakpoint
CREATE TRIGGER vehicles_customer_count_delete AFTER DELETE ON "vehicles"
  REFERENCING OLD TABLE AS customer_vehicles_old
  FOR EACH STATEMENT EXECUTE FUNCTION customer_vehicle_count_apply();
--> statement-breakpoint
DROP TRIGGER IF EXISTS job_cards_customer_visit_insert ON "job_cards";
--> statement-breakpoint
CREATE TRIGGER job_cards_customer_visit_insert AFTER INSERT ON "job_cards"
  REFERENCING NEW TABLE AS customer_jobs_new
  FOR EACH STATEMENT EXECUTE FUNCTION customer_last_visit_apply();
--> statement-breakpoint
DROP TRIGGER IF EXISTS job_cards_customer_visit_update ON "job_cards";
--> statement-breakpoint
CREATE TRIGGER job_cards_customer_visit_update AFTER UPDATE ON "job_cards"
  REFERENCING OLD TABLE AS customer_jobs_old NEW TABLE AS customer_jobs_new
  FOR EACH STATEMENT EXECUTE FUNCTION customer_last_visit_apply();
--> statement-breakpoint
DROP TRIGGER IF EXISTS job_cards_customer_visit_delete ON "job_cards";
--> statement-breakpoint
CREATE TRIGGER job_cards_customer_visit_delete AFTER DELETE ON "job_cards"
  REFERENCING OLD TABLE AS customer_jobs_old
  FOR EACH STATEMENT EXECUTE FUNCTION customer_last_visit_apply();
--> statement-breakpoint
-- The fill-in. CREATE TRIGGER above holds locks on `vehicles` and `job_cards`
-- that exclude writers until this migration commits, so the figures computed
-- here and the triggers that keep them from now on meet exactly.
SELECT customer_activity_rebuild();
