-- Emerging Technologies and Next-Gen Technology pipelines.
-- Org-level innovation and R&D tracking tables.

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS emerging_technologies (
  id varchar(26) NOT NULL,
  org_id varchar(26) NOT NULL,
  branch_id varchar(26),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by varchar(26),
  updated_by varchar(26),
  deleted_at timestamp with time zone,
  version integer NOT NULL DEFAULT 0,
  code varchar(20),
  name varchar(200) NOT NULL,
  category varchar(80) NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'Research',
  adoption_pct integer NOT NULL DEFAULT 0,
  impact varchar(16) NOT NULL DEFAULT 'Medium',
  description text,
  CONSTRAINT emerging_technologies_pkey PRIMARY KEY (id)
);

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS next_gen_technologies (
  id varchar(26) NOT NULL,
  org_id varchar(26) NOT NULL,
  branch_id varchar(26),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by varchar(26),
  updated_by varchar(26),
  deleted_at timestamp with time zone,
  version integer NOT NULL DEFAULT 0,
  code varchar(20),
  name varchar(200) NOT NULL,
  phase varchar(40),
  timeline varchar(40),
  status varchar(20) NOT NULL DEFAULT 'Research',
  team varchar(80),
  budget_halalas bigint,
  completion_pct integer NOT NULL DEFAULT 0,
  CONSTRAINT next_gen_technologies_pkey PRIMARY KEY (id)
);

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS emerging_technologies_org_idx
  ON emerging_technologies (org_id, status)
  WHERE deleted_at IS NULL;

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS next_gen_technologies_org_idx
  ON next_gen_technologies (org_id, status)
  WHERE deleted_at IS NULL;

--> statement-breakpoint
ALTER TABLE emerging_technologies ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE emerging_technologies FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON emerging_technologies AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON emerging_technologies AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE TRIGGER emerging_technologies_bump_version
  BEFORE UPDATE ON emerging_technologies
  FOR EACH ROW EXECUTE FUNCTION bump_version();

--> statement-breakpoint
ALTER TABLE next_gen_technologies ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE next_gen_technologies FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON next_gen_technologies AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON next_gen_technologies AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE TRIGGER next_gen_technologies_bump_version
  BEFORE UPDATE ON next_gen_technologies
  FOR EACH ROW EXECUTE FUNCTION bump_version();
