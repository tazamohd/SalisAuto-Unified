-- F-226 User Settings: language and theme that follow the account.
--
-- Until now the only persisted preference was local to the device
-- (`localStorage` through `PreferencesProvider`), so a user who set Arabic at
-- the reception desk got English again on the workshop tablet. This table is
-- the server-side half: one row per login, written by `PATCH /user-preferences`
-- and read back by `GET /user-preferences`, with the screen still applying the
-- choice immediately through `PreferencesProvider` — the server value is a
-- refinement of the local one, never a gate on rendering.
--
-- Why not `portal_contact_prefs.preferred_language` (0032)? That row is the
-- portal persona's *contact* preferences — how the workshop may reach them —
-- and its `r_self` / `r_own` / `r_external` policies narrow by portal scope,
-- so a staff login (scope `all` or `branch`) has no row of its own there. It
-- also has no theme, and the app's theme is light/dark only. Duplicating the
-- language into a table that already owns it would have created a second
-- answer to "which language does this person prefer"; instead the two stay
-- distinct facts: the portal row is what the workshop may use to contact the
-- person, this row is what the person sees.
--
-- The row is its user's own under every scope, staff included: a manager may
-- not read a colleague's preferences, and no `r_branch`/`r_self` loophole
-- applies, because the only predicate is `user_id = app_user()`. Tenancy is
-- still `p_tenant`, and the composite `(org_id, user_id)` index is the
-- upsert target.
--
-- Both columns are nullable: null is "not stated on the server", the state
-- every account starts in. Null means the client keeps its local resolution —
-- stored preference, else the app default — so an account that never opens
-- User Settings behaves exactly as it did before this table existed.

CREATE TABLE IF NOT EXISTS "user_prefs" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"user_id" varchar(26) NOT NULL,
	"language" varchar(2),
	"theme" varchar(8),
	CONSTRAINT "user_prefs_language_ck" CHECK ("language" IS NULL OR "language" IN ('ar','en')),
	CONSTRAINT "user_prefs_theme_ck" CHECK ("theme" IS NULL OR "theme" IN ('light','dark'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "user_prefs" ADD CONSTRAINT "user_prefs_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "user_prefs" ADD CONSTRAINT "user_prefs_user_id_users_id_fk"
    FOREIGN KEY ("org_id","user_id") REFERENCES "public"."users"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "user_prefs_org_user_idx" ON "user_prefs" ("org_id","user_id");

--> statement-breakpoint
-- RLS, written out literally (the shape 0025 / 0069 use).
--
-- p_tenant is the usual permissive tenant fence. The three restrictive
-- policies below are unconditional: whatever scope the principal carries —
-- all, branch, own, self, external — the row they reach is the one bearing
-- their own id, nothing wider. The names are the deny-by-default contract's
-- own (`customer-self-scope.test.ts` requires an r_self policy and
-- `portal-supplier.test.ts` an r_external one on every RLS-enabled table
-- outside the plumbing), and here they are also the honest semantics: like
-- `user_sessions` (0014), the row genuinely is the login's own, so every
-- scope is narrowed, not denied.
ALTER TABLE "user_prefs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "user_prefs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "user_prefs" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_self ON "user_prefs" AS RESTRICTIVE FOR ALL
  USING (user_id = (SELECT app_user()))
  WITH CHECK (user_id = (SELECT app_user()));
--> statement-breakpoint
-- `r_own` and `r_external` complete the standard four-policy set 0069 writes:
-- the deny-by-default contract (`portal-supplier.test.ts`, with `r_self` in
-- `customer-self-scope.test.ts`) requires every portal scope to be narrowed by
-- name, and here every scope narrows the same way — to the principal's own
-- row. A supplier login's preferences are as much that login's own as a
-- manager's are.
CREATE POLICY r_own ON "user_prefs" AS RESTRICTIVE FOR ALL
  USING (user_id = (SELECT app_user()))
  WITH CHECK (user_id = (SELECT app_user()));
--> statement-breakpoint
CREATE POLICY r_external ON "user_prefs" AS RESTRICTIVE FOR ALL
  USING (user_id = (SELECT app_user()))
  WITH CHECK (user_id = (SELECT app_user()));
