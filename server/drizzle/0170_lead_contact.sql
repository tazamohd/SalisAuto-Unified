-- Audit H8 (Sprint 2, CRM): the lead form captured no phone and no email, so a
-- lead could not be contacted at all. Both columns are nullable — existing
-- rows predate them, and the server keeps accepting a lead without contact
-- details (an imported or legacy row) — while the Lead form itself requires
-- the phone and offers the email, validated by `packages/contract`
-- (`leadCreate`: the shared `phone` and `email` primitives).
--
-- Plaintext varchar like `customers.phone`/`customers.email`: a lead's contact
-- details are customer contact data, not a permanent government identifier, so
-- OC-02 sealing does not apply. No index: leads are listed by stage and
-- searched by name/company/phone through the generic collection search.
-- No policy, grant or trigger changes: `leads` carries its RLS already and the
-- grants are table-level.

ALTER TABLE "leads" ADD COLUMN "phone" varchar(32);
--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "email" varchar(254);
