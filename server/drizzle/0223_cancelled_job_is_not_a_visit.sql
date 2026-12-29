-- A cancelled job card is not a visit: the car may never have come in.
--
-- 0221 keeps `customers.last_visit_at` as the date of the customer's latest job
-- card and counted a cancelled one. The customer list, the vehicle list and the
-- profile's visit count all leave cancelled cards out, so segments and marketing
-- audiences, which read the stored date, disagreed with them. The date is now
-- that of the latest card that is neither deleted nor cancelled.
--
-- WHAT CHANGES
--   Only the bodies of 0221's two functions. Its triggers, its locking (the
--   customer's row first, then the read), its write order and its rule that the
--   customer's version does not move all stay. A card that is cancelled, or
--   reopened after it, has its customer's date read again from the cards, as a
--   deleted or restored one does. Any other status move still does nothing.
--
-- SAFETY
--   CREATE OR REPLACE keeps the owner, the grants and the triggers. The lock
--   comes first: no card can change under the old rule between the new
--   functions and the refill at the end, and it is the order the refill uses.
--   The refill touches only customers whose stored date is not the new one.

LOCK TABLE vehicles, job_cards IN SHARE MODE;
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
         AND n.status <> 'cancelled'
       GROUP BY n.org_id, n.customer_id
       ORDER BY n.org_id, n.customer_id
    LOOP
      /* Taken even when the date will not move: see HOW in 0221. */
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
         AND o.status <> 'cancelled'
       ORDER BY 1, 2
    $q$
    ELSE $q$
      SELECT DISTINCT v.org_id, v.customer_id
        FROM customer_jobs_new n
        JOIN customer_jobs_old o ON o.id = n.id
       CROSS JOIN LATERAL (VALUES (n.org_id, n.customer_id), (o.org_id, o.customer_id)) AS v (org_id, customer_id)
       WHERE v.customer_id IS NOT NULL
         AND ((n.org_id, n.customer_id, n.created_at) IS DISTINCT FROM (o.org_id, o.customer_id, o.created_at)
              OR (n.deleted_at IS NULL AND n.status <> 'cancelled')
                 <> (o.deleted_at IS NULL AND o.status <> 'cancelled'))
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
           AND j.status <> 'cancelled'
      ) s
     WHERE c.org_id = d.org_id AND c.id = d.customer_id
       AND c.last_visit_at IS DISTINCT FROM s.opened_at;
  END LOOP;
  RETURN NULL;
END;
$fn$;
--> statement-breakpoint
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
       WHERE customer_id IS NOT NULL AND deleted_at IS NULL AND status <> 'cancelled'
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
SELECT customer_activity_rebuild();
