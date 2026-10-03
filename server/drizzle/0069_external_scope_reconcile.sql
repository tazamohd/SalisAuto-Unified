-- Public lead intake under 0065's supplier scope.
--
-- 0065 (BLK-013 wave 2) made `external` the supplier scope and gave every RLS
-- table a RESTRICTIVE `r_external` policy, denying by default. Public lead
-- intake (`routes/public.ts`, S2-4 on main's line of history) runs as a
-- synthetic `external` principal, user id `public`, chosen there as the
-- narrowest scope that still writes. Under 0065 that scope is denied on
-- `public_leads`, so intake failed.
--
-- The principal may now INSERT a lead and still read none: the USING side
-- keeps 0065's deny. `public` is not a user id a request can carry — signed-in
-- ids are ULIDs and only the intake route constructs this principal — the same
-- reasoning 0068 applies to the approval-link principals.

--> statement-breakpoint
DROP POLICY IF EXISTS r_external ON "public_leads";
--> statement-breakpoint
CREATE POLICY r_external ON "public_leads" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external' OR app_user() = 'public');
