-- CC-09 (N24) — the booked instant, on the job card that was opened from it.
--
-- `workshop.checkInLateArrivalApproval` asks a question at the
-- `checkin -> inspection` transition: did this vehicle arrive after the slot it
-- was booked into? The card already names its appointment
-- (`job_cards.appointment_id`, DF-007), so the obvious implementation reads
-- `appointments` at the gate — and that is precisely the implementation that
-- does not hold.
--
-- `appointments` carries `r_own`: under `own`/`assigned` scope a row is visible
-- only to the technician booked on it or to whoever created it. A technician
-- completing the check-in of a car assigned to them can therefore see the job
-- card and *not* the booking behind it, so the lookup returns nothing and the
-- rule quietly decides the arrival was not late. A gate that evaporates for one
-- reader while the screen shows it to another is worse than no gate: both
-- callers believe the policy ran.
--
-- The booked instant is copied onto the card instead, where the card's own
-- policy governs it: anyone who may see the job card may see when it was booked
-- for, which is exactly the audience the rule needs and no wider. The same
-- reasoning 0029 records for the document-sequence head — the read has to come
-- from somewhere that is org-wide by policy — with no SECURITY DEFINER and no
-- scope elevation anywhere on the request path.
--
-- Nullable, and null means "no booked time": a car that arrived at the counter
-- is not a late arrival, and neither is a card whose booking predates this
-- column and was deleted before the backfill ran.
--
-- Not a generated column and not a foreign-key cascade: rescheduling a booking
-- that has already become a job card is not a thing the join route permits (it
-- marks the appointment `completed`), so there is no second writer for this
-- value to drift from.

ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "booked_start_at" timestamp with time zone;--> statement-breakpoint

-- The backfill. `start_minute` is minutes past midnight in the workshop's own
-- wall clock and `scheduled_date` carries no zone, so the instant is the date
-- at UTC plus the minute less the workshop's offset — the same arithmetic
-- `appointmentStartsAt` does in the contract (every deployment of this product
-- is in Saudi Arabia, UTC+3 all year, no daylight saving). Kept as literal
-- arithmetic rather than a time-zone conversion so the stored value cannot
-- disagree with the contract helper the gate and the tests both use.
UPDATE "job_cards" j
   SET "booked_start_at" = (a."scheduled_date"::timestamp
                              + make_interval(mins => a."start_minute" - 180))
                           AT TIME ZONE 'UTC'
  FROM "appointments" a
 WHERE a."id" = j."appointment_id"
   AND j."appointment_id" IS NOT NULL
   AND j."booked_start_at" IS NULL;
