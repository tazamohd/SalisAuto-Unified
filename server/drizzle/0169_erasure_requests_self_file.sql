-- Let a data subject FILE their own erasure request from the customer app —
-- and nothing more.
--
-- Until now `erasure_requests.r_self` refused the `self` scope outright: a
-- staff member logged the request on the person's behalf (the contract's
-- `erasureRequestChannel` calls `portal` "a channel, not a route" for exactly
-- that reason), and 0105 left the subject-facing questions open — see
-- `docs/gov-access/identity-verification.md` §2 and the REGISTER's G-01/G-07
-- rows.
--
-- The customer-app profile screen now offers "Delete account" through this
-- flow rather than hard-deleting rows from the client, so a request must be
-- fileable by the person themselves. This migration rewrites `r_self` from
-- one FOR ALL policy into per-operation policies, widening exactly one:
--
--   SELECT  unchanged — `app_scope() <> 'self'`. Who may read a request
--           mid-flight (and follow it to an answer) is the access question
--           0105 recorded and nobody has answered; the app stays at "request
--           submitted" and the staff queue owns everything after.
--   INSERT  widened — the subject may file a request naming THEMSELVES
--           (`customer_id = app_customer()`). The subject is never in the
--           request body; the route stamps it from the principal, and this
--           WITH CHECK is the database's second refusal behind that.
--   UPDATE  unchanged — refused for `self`. A filed request is the staff
--           queue's to move; the lifecycle's `identity_pending` start means
--           nothing is erased on an unverified word, and the CHECKs from 0105
--           still refuse a `completed` request with no verified identity.
--   DELETE  unchanged — refused for `self`.
--
-- No legal deadline or retention decision is made here: filing is the act the
-- module already models (`channel: 'portal'`), the request lands in the state
-- a staff-logged request with a known customer starts in, and the
-- `IdentityVerifier` port still stands between it and any erasure. The open
-- questions stay in the docs and in the REGISTER row.

DROP POLICY r_self ON "erasure_requests";
--> statement-breakpoint
CREATE POLICY r_self ON "erasure_requests" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_self_file ON "erasure_requests" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer()));
--> statement-breakpoint
CREATE POLICY r_self_update ON "erasure_requests" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_self_delete ON "erasure_requests" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) <> 'self');
