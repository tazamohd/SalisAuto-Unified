-- The booked instant, on the job card, so the late-arrival rule cannot
-- evaporate for the one role it exists to stop.
--
-- `workshop.checkInLateArrivalApproval` (D-093) refuses `checkin -> inspection`
-- when a vehicle arrived after its booked slot and the person completing the
-- check-in may not approve job cards. `minutesPastBookedArrival` answered that
-- question by reading `appointments` through the caller's own transaction —
-- and `appointments` carries `r_own`, which admits a row to an `own`/`assigned`
-- scope principal only when they are the technician booked on it or the row's
-- creator.
--
-- So for a technician the lookup found nothing, returned NULL, and
-- `checkCheckInPolicy` read NULL as "no booking to be late for" and allowed the
-- transition. A technician holds `jobcards:e` and not `jobcards:a`, which makes
-- them exactly the principal `actorMayApprove: false` is about: the control was
-- switched off for the only role it was written to stop, while the screen went
-- on showing it. Both callers believed the policy had run.
--
-- The booked instant is copied onto the card instead, where the card's own
-- policy governs it: anyone who may see the job card may see when it was booked
-- for, which is exactly the audience the rule needs and no wider. The same
-- reasoning 0029 records for the document-sequence head — a read a rule depends
-- on has to come from somewhere that is org-wide by policy — with no
-- SECURITY DEFINER and no scope elevation anywhere on the request path.
--
-- Stored as an instant rather than recomputed from the local date each time, so
-- the comparison is a subtraction and needs no time zone at the point of use.
-- The zone is applied once, here and at the moment a card is opened: the slot
-- was promised as a wall-clock time in the organization's zone, and
-- `org_settings.timezone` is where that lives (NULL means unconfigured, and
-- Asia/Riyadh is the fallback `DEFAULT_ORG_TIMEZONE` already applies).
--
-- Nullable, and NULL keeps its existing meaning of "no booked time": a car that
-- arrived at the counter is not a late arrival, and neither is a card whose
-- booking was deleted before this backfill ran.

ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "booked_start_at" timestamp with time zone;--> statement-breakpoint

-- The backfill. Each card takes its own organization's zone; the subquery is a
-- scalar rather than a join so it can reference the row being updated.
UPDATE "job_cards" j
   SET "booked_start_at" =
         ("a"."scheduled_date"::timestamp + make_interval(mins => "a"."start_minute"))
         AT TIME ZONE coalesce(
           (SELECT s."timezone"
              FROM "org_settings" s
             WHERE s."org_id" = j."org_id"
               AND s."branch_id" IS NULL
               AND s."deleted_at" IS NULL
             LIMIT 1),
           'Asia/Riyadh')
  FROM "appointments" "a"
 WHERE "a"."id" = j."appointment_id"
   AND j."appointment_id" IS NOT NULL
   AND j."booked_start_at" IS NULL;
