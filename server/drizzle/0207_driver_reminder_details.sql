-- Driver licence and iqama reminders in the shared inbox carry no details.
--
-- The expiry sweep files these reminders without the driver's name or the date
-- (`driverDocumentExpiring`). This gives the rows filed before that the same
-- title and message. A row is a driver's when an alert about a driver in the
-- same organization holds exactly the name and date the message was built from.
-- Vehicle reminders are not touched.
--
-- `notifications` and `expiry_alerts` are under FORCE'd row-level security, so
-- the update runs under the platform scope and resets it straight after.
SELECT set_config('app.scope', 'platform', true);--> statement-breakpoint

-- Without fresh statistics the planner may compare every pair of rows.
ANALYZE "notifications";--> statement-breakpoint
ANALYZE "expiry_alerts";--> statement-breakpoint

UPDATE "notifications" n
   SET "title" = 'A driver document is close to its expiry date',
       "message" = '—'
 WHERE n."title" = 'A document is close to its expiry date'
   AND EXISTS (
         SELECT 1
           FROM "expiry_alerts" a
          WHERE a."org_id" = n."org_id"
            AND a."subject_kind" = 'driver'
            AND n."message" = a."subject_label" || ' — ' || to_char(a."expiry_date", 'YYYY-MM-DD')
       );--> statement-breakpoint

SELECT set_config('app.scope', '', true);
