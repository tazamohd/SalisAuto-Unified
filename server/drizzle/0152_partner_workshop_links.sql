-- Partner Portals · foundation — the link between a partner and a workshop, and
-- the policies that make a link the ONLY way a partner reaches a workshop's rows.
--
-- One row per (workshop, partner) pair. `org_id` is the WORKSHOP tenant - the
-- ordinary tenant column - so the workshop's side is the unchanged `p_tenant`
-- shape and a workshop sees exactly its own links. The partner's side is
-- `p_partner`: `partner_org_id = app_partner_org()` under scope `partner`
-- (0149). `app_partner_tenants()` below is what every portal table's
-- `p_partner` policy calls, and it returns ACTIVE links only: an invited,
-- declined or revoked link opens nothing, and revoking one closes the
-- partner's access on the very next statement - there is no cache to expire.
--
-- Who invited whom. Either side can start a link (`initiated_by`), and only
-- the OTHER side can accept it: `pending_partner` (a workshop invited the
-- partner) is accepted by the partner, `pending_workshop` by the workshop.
-- That is held by the trigger `partner_links_guard`, not only by the route -
-- the same two-fence arrangement 0103 uses for verification states - so a
-- partner cannot activate a link it invited itself by any path, and a workshop
-- cannot accept on a partner's behalf. A platform operator (scope `platform`)
-- may set any state; the audit log records it.
--
-- `invited_by_name` is copied at insert because the inviter is a user of the
-- OTHER organization, whom RLS correctly will not let this side read.
--
-- Directory. To invite, each side must find the other. Two narrow SELECT
-- policies open exactly what the public garage directory already shows:
--   * a workshop scope may read ACTIVE `partner_organizations` (name, kind,
--     city - the route returns nothing else);
--   * the partner scope may read ACTIVE garage `organizations` (id, name,
--     slug - the route returns nothing else).
-- Neither lets a caller write, and neither reaches any workshop data.

CREATE TABLE IF NOT EXISTS "partner_workshop_links" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"partner_org_id" varchar(26) NOT NULL,
	"status" varchar(20) NOT NULL,
	"initiated_by" varchar(10) NOT NULL,
	"invited_by_name" varchar(200),
	"responded_by" varchar(26),
	"responded_at" timestamp with time zone,
	CONSTRAINT "partner_workshop_links_status_check" CHECK ("status" IN ('pending_partner', 'pending_workshop', 'active', 'declined', 'revoked')),
	CONSTRAINT "partner_workshop_links_initiator_check" CHECK ("initiated_by" IN ('partner', 'workshop')),
	CONSTRAINT "partner_workshop_links_responded_check" CHECK ("status" NOT IN ('active', 'declined') OR "responded_at" IS NOT NULL)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partner_workshop_links" ADD CONSTRAINT "partner_workshop_links_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partner_workshop_links" ADD CONSTRAINT "partner_workshop_links_partner_org_id_fk"
    FOREIGN KEY ("partner_org_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "partner_workshop_links_pair_idx" ON "partner_workshop_links" USING btree ("org_id","partner_org_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "partner_workshop_links_partner_idx" ON "partner_workshop_links" USING btree ("partner_org_id","status");
--> statement-breakpoint

-- The workshops linked to the partner this request acts for. SECURITY INVOKER
-- on purpose: it reads `partner_workshop_links` under the CALLER's policies, so
-- it can only ever return what `p_partner` lets this partner see, and the
-- `status = 'active'` filter and the scope test are the second fence.
CREATE OR REPLACE FUNCTION app_partner_tenants() RETURNS SETOF text
  LANGUAGE sql STABLE AS
$$ SELECT l.org_id
     FROM partner_workshop_links l
    WHERE app_scope() = 'partner'
      AND l.partner_org_id = app_partner_org()
      AND l.status = 'active'
      AND l.deleted_at IS NULL $$;
--> statement-breakpoint

ALTER TABLE "partner_workshop_links" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "partner_workshop_links" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "partner_workshop_links" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY p_partner ON "partner_workshop_links" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'partner' AND partner_org_id = (SELECT app_partner_org()))
  WITH CHECK ((SELECT app_scope()) = 'partner' AND partner_org_id = (SELECT app_partner_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "partner_workshop_links" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "partner_workshop_links" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "partner_workshop_links" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "partner_workshop_links" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

-- The directory policies (see the header).
CREATE POLICY p_directory ON "partner_organizations" AS PERMISSIVE FOR SELECT
  USING ((SELECT app_scope()) IN ('all','org','branch') AND status = 'active' AND deleted_at IS NULL);
--> statement-breakpoint
CREATE POLICY p_partner_directory ON "organizations" AS PERMISSIVE FOR SELECT
  USING ((SELECT app_scope()) = 'partner' AND kind = 'garage' AND status = 'active' AND deleted_at IS NULL);
--> statement-breakpoint

-- (Every CASE inside an IF condition is parenthesised: PL/pgSQL ends the
-- condition at the first THEN it sees, including the CASE's own.)
CREATE OR REPLACE FUNCTION partner_links_guard() RETURNS trigger
  LANGUAGE plpgsql AS
$$
DECLARE
  s text := app_scope();
  side text := CASE WHEN s = 'partner' THEN 'partner' ELSE 'workshop' END;
  invited text;
BEGIN
  IF s = 'platform' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.initiated_by <> side
       OR NEW.status <> (CASE WHEN side = 'partner' THEN 'pending_workshop' ELSE 'pending_partner' END) THEN
      RAISE EXCEPTION 'a % can only start a link as a pending invitation to the other side', side
        USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.org_id <> OLD.org_id OR NEW.partner_org_id <> OLD.partner_org_id THEN
    RAISE EXCEPTION 'a link''s workshop and partner cannot change' USING ERRCODE = '23514';
  END IF;
  IF NEW.status = OLD.status THEN
    IF NEW.initiated_by <> OLD.initiated_by THEN
      RAISE EXCEPTION 'who invited whom cannot change' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  -- accept / decline: only the side that was invited
  IF OLD.status IN ('pending_partner', 'pending_workshop') AND NEW.status IN ('active', 'declined') THEN
    invited := CASE WHEN OLD.status = 'pending_partner' THEN 'partner' ELSE 'workshop' END;
    IF side <> invited OR NEW.initiated_by <> OLD.initiated_by THEN
      RAISE EXCEPTION 'only the invited side can accept or decline a link' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  -- revoke / withdraw: either side
  IF NEW.status = 'revoked' AND OLD.status IN ('active', 'pending_partner', 'pending_workshop') THEN
    IF NEW.initiated_by <> OLD.initiated_by THEN
      RAISE EXCEPTION 'who invited whom cannot change' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  -- invite again after a decline or a revoke: the inviting side is whoever asks now
  IF OLD.status IN ('declined', 'revoked')
     AND NEW.initiated_by = side
     AND NEW.status = (CASE WHEN side = 'partner' THEN 'pending_workshop' ELSE 'pending_partner' END) THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'a link cannot move from % to %', OLD.status, NEW.status USING ERRCODE = '23514';
END
$$;
--> statement-breakpoint

CREATE TRIGGER partner_links_guard BEFORE INSERT OR UPDATE ON "partner_workshop_links"
  FOR EACH ROW EXECUTE FUNCTION partner_links_guard();
--> statement-breakpoint
CREATE TRIGGER partner_workshop_links_bump_version BEFORE UPDATE ON "partner_workshop_links"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
