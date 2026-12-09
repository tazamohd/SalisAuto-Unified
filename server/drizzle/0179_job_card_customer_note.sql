-- GP-MVP-01 (REG-04): the customer's booking note, kept on the job card in a
-- column of its own.
--
-- 0178 kept the note on the booking and the hand-off
-- (`POST /appointments/:id/job-card`) spliced it under the service label into
-- the card's free-text `complaint`. Retention could then only find that copy by
-- matching text, and text matching cannot be made safe in both directions: a
-- loose match let a short note cut the workshop's own words, and an exact one
-- missed the copy once anyone edited the booking's service label. So the copy
-- lives here instead, written once by the hand-off and cleared by column, never
-- searched for. `complaint` goes back to holding only the service booked or
-- what the counter typed.
--
-- Existing cards: a card opened after 0178 and before this migration carries
-- the note inside its complaint, in exactly the shape the hand-off wrote, under
-- the label the booking had at that moment. Where the booking still holds the
-- same note and label and the complaint is exactly that copy, the note moves
-- here and the complaint keeps the label. A card whose complaint was edited, or
-- whose booking was relabelled, is left as it is rather than guessed at.
--
-- Nullable, 500 characters, the bound of the booking's own column. No policy
-- change: `job_cards` row policies already decide who reads and writes the row.
ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "customer_note" varchar(500);
--> statement-breakpoint
UPDATE "job_cards" AS j
   SET "customer_note" = a."customer_note",
       "complaint" = a."service_label"
  FROM "appointments" AS a
 WHERE a."org_id" = j."org_id"
   AND a."id" = j."appointment_id"
   AND a."customer_note" IS NOT NULL
   AND a."customer_note" <> ''
   AND j."customer_note" IS NULL
   AND j."complaint" = a."service_label" || chr(10) || a."customer_note";
