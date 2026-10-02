-- S2-5 option 2: let a customer read their own portal feeds.
--
-- 0054 created `r_self` on the NS5 client tables as a blanket denial
-- (`app_scope() <> 'self'`): correct while the screens were staff-only, but it
-- locks a real customer out of rows that are about them. These three tables
-- carry `customer_id NOT NULL`, so they take the same own-rows predicate
-- 0014 gave estimates and invoices. The collections move to the
-- `portalcustomer` module in the same change (server/src/registry.ts), which
-- grants the customer role `v` — this policy is what keeps that `v` meaning
-- "my rows", never "the branch's rows".
--
-- `portal_activities` and `portal_communications` are NOT touched: they have
-- no customer linkage column, and the in-session decision (2026-10-02) keeps
-- them staff-only until a customer_id linkage is designed.

DROP POLICY r_self ON "client_profiles";
--> statement-breakpoint
CREATE POLICY r_self ON "client_profiles" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (customer_id = app_customer()))
  WITH CHECK (app_scope() <> 'self' OR (customer_id = app_customer()));
--> statement-breakpoint

DROP POLICY r_self ON "client_reminders";
--> statement-breakpoint
CREATE POLICY r_self ON "client_reminders" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (customer_id = app_customer()))
  WITH CHECK (app_scope() <> 'self' OR (customer_id = app_customer()));
--> statement-breakpoint

DROP POLICY r_self ON "client_review_chat";
--> statement-breakpoint
CREATE POLICY r_self ON "client_review_chat" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (customer_id = app_customer()))
  WITH CHECK (app_scope() <> 'self' OR (customer_id = app_customer()));
