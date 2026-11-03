-- The plan catalogue, filled.
--
-- 0088 built `saas_plans` and left it empty on purpose: "what a plan costs and
-- how many seats it carries are product facts nobody in this repository has
-- stated, and a migration is the wrong place to make them up." That has not
-- changed — a migration is still the wrong place to invent a price. What has
-- changed is that the fact now exists outside the migration:
-- `docs/24_COMMERCIAL_FINANCIAL/PLAN_CATALOGUE.md` states the four tiers, every
-- figure, the benchmark set each figure came from and the method applied to it.
-- This migration loads that document and adds nothing the document does not say.
--
-- ## Three columns and one table
--
--   annual_price_halalas  the full twelve-month amount when a year is prepaid.
--                         0088 gave the catalogue one price column, so an annual
--                         plan could only be described by dividing in the reader.
--                         Nullable, non-negative, same minor units as everything
--                         else. The doc's §3 "annual (billed)" row is this column.
--   is_quote_only         the Custom tier has no price and never will: it is
--                         quoted. 0088 defined NULL as *unknown*, so without a
--                         flag a quoted plan is indistinguishable from a plan
--                         nobody has priced yet — which is exactly the empty
--                         catalogue this replaces. A CHECK keeps the two honest:
--                         a quote-only plan carries no price at all.
--   limit_basis           what a NULL ceiling means on this row. 0088 defined a
--                         NULL `max_users`/`max_branches` as *unknown*, which
--                         cannot express the Enterprise tier both public pages
--                         already publish ("Unlimited branches and users") or the
--                         Custom tier's negotiated ones. Four values:
--                         `included` (the two integers are the ceiling),
--                         `unlimited` (there is no ceiling), `negotiated` (set in
--                         the contract) and `unstated` (0088's original meaning,
--                         and the default, so no existing row changes meaning).
--                         A CHECK ties it to the columns: the ceilings are
--                         present exactly when the basis is `included`.
--   saas_plan_modules     which modules each tier includes. One row per
--                         (plan, module), composite primary key — the same shape
--                         `part_branch_stock` (0137) and `document_sequences`
--                         (0029) use, and there is nothing else to say about a
--                         membership row that an id and a version would say.
--
-- **The entitlements are descriptive, not enforced.** Nothing reads them before
-- serving a route; access is still decided solely by `requirePermission(...)`
-- against the RBAC matrix. Making the catalogue load-bearing would refuse
-- modules to tenants using them today, which is a behavioural change with a
-- migration path of its own and is deliberately not in here (PLAN_CATALOGUE.md
-- §8.4). What these rows do is describe the commercial offer in one place, so
-- the pricing screen, the website and the plan-change request cannot disagree.
--
-- ## Why `starter` survives
--
-- 0088 put `ON DELETE RESTRICT` on `organizations.saas_plan_id` so a catalogue
-- row cannot vanish from under an organization, and built its backfill on the
-- `plan`-string join, so renaming a code would break it. `starter` is therefore
-- kept, flagged `is_active = false`, and documented as the legacy code
-- `essential` replaces: its organizations keep working, and nobody new is
-- offered it. `enterprise` is updated in place rather than re-inserted, because
-- the code already names this tier.

ALTER TABLE "saas_plans" ADD COLUMN IF NOT EXISTS "annual_price_halalas" bigint;
--> statement-breakpoint
ALTER TABLE "saas_plans" ADD COLUMN IF NOT EXISTS "is_quote_only" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "saas_plans" ADD COLUMN IF NOT EXISTS "limit_basis" varchar(16) DEFAULT 'unstated' NOT NULL;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "saas_plans" ADD CONSTRAINT "saas_plans_limit_basis_check"
    CHECK ("limit_basis" IN ('included','unlimited','negotiated','unstated'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The ceilings are there exactly when the basis says they are. Without this the
-- column would be a label that could disagree with the numbers beside it.
DO $$ BEGIN
  ALTER TABLE "saas_plans" ADD CONSTRAINT "saas_plans_limit_basis_agrees"
    CHECK (("limit_basis" = 'included')
           = ("max_users" IS NOT NULL AND "max_branches" IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Same rule as 0088's monthly price: free (0) or unpriced (NULL) are both real,
-- worth less than nothing is not.
DO $$ BEGIN
  ALTER TABLE "saas_plans" ADD CONSTRAINT "saas_plans_annual_price_nonneg"
    CHECK ("annual_price_halalas" IS NULL OR "annual_price_halalas" >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A quoted plan has no list price. If it had one it would be a list plan.
DO $$ BEGIN
  ALTER TABLE "saas_plans" ADD CONSTRAINT "saas_plans_quote_only_unpriced"
    CHECK (NOT "is_quote_only"
           OR ("monthly_price_halalas" IS NULL AND "annual_price_halalas" IS NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Prepaying a year is a discount, never a penalty: twelve months up front may
-- not cost more than twelve monthly payments.
DO $$ BEGIN
  ALTER TABLE "saas_plans" ADD CONSTRAINT "saas_plans_annual_not_dearer"
    CHECK ("annual_price_halalas" IS NULL
           OR "monthly_price_halalas" IS NULL
           OR "annual_price_halalas" <= "monthly_price_halalas" * 12);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "saas_plan_modules" (
	"plan_id" varchar(26) NOT NULL,
	"module" varchar(32) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saas_plan_modules_pk" PRIMARY KEY ("plan_id","module")
);
--> statement-breakpoint
-- CASCADE, unlike the RESTRICT on `organizations.saas_plan_id`: an organization
-- pointing at a plan is a fact about that organization and must not be broken by
-- a catalogue edit, while a membership row has no meaning once its plan is gone.
DO $$ BEGIN
  ALTER TABLE "saas_plan_modules" ADD CONSTRAINT "saas_plan_modules_plan_id_saas_plans_id_fk"
    FOREIGN KEY ("plan_id") REFERENCES "public"."saas_plans"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- `superadmin` and `impersonation` are platform-operator modules. They are not
-- expensive, they are not for sale: no tenant plan may carry either at any
-- price. The rest of the enum lives in `packages/contract/src/rbac.ts` and is
-- deliberately not duplicated here — a CHECK listing all 38 would go stale the
-- next time a module is added, and this one will not.
DO $$ BEGIN
  ALTER TABLE "saas_plan_modules" ADD CONSTRAINT "saas_plan_modules_not_platform"
    CHECK ("module" NOT IN ('superadmin','impersonation'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "saas_plan_modules" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "saas_plan_modules" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
-- 0088's policy set exactly: the catalogue is a platform product every internal
-- principal must be able to read (the pricing screen has to name what the org is
-- on and what it could move to) and only the platform scope may write. Every
-- `app_*()` call is a scalar subquery so the planner evaluates it once as an
-- InitPlan, which is what 0086 rewrote the older policies to do and what
-- `rls-initplan.test.ts` pins. `r_external` is not optional:
-- `tests/portal-supplier.test.ts` asserts every RLS table carries one.
CREATE POLICY p_read ON "saas_plan_modules" AS PERMISSIVE FOR SELECT
  USING (true);
--> statement-breakpoint
CREATE POLICY p_platform ON "saas_plan_modules" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform')
  WITH CHECK ((SELECT app_scope()) = 'platform');
--> statement-breakpoint
CREATE POLICY r_self ON "saas_plan_modules" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "saas_plan_modules" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
-- ── The four tiers ──────────────────────────────────────────────────────────
-- SAR per organization per month, excluding 15% VAT, stored in halalas:
--   essential      549/mo,  5,508/yr   1 branch,   5 users
--   professional 1,249/mo, 12,468/yr   3 branches, 20 users
--   enterprise   2,299/mo, 22,788/yr   unlimited branches and users
--   custom         quoted              negotiated
-- The ladder steps 2.28x then 1.84x. The annual figure is roughly two months
-- free (16-17%), held to the ending-9 convention Saudi SaaS prices use rather
-- than to an exact percentage.
-- The branch and user figures are not a new claim: `app/src/screens/public/
-- Pricing.tsx` and `ComparePlans.tsx` already publish single-branch Essential,
-- multi-branch Professional and "unlimited branches and users" on Enterprise.
-- This records what those pages promise; it does not decide it.
-- Every figure, and the market study behind it, is PLAN_CATALOGUE.md §1-§3.
-- `ON CONFLICT (code)` matches 0088's partial unique index, so a deployment
-- whose catalogue already holds a code is updated in place and keeps its id.
INSERT INTO "saas_plans"
  ("id","code","name","name_ar","description","description_ar",
   "max_users","max_branches","limit_basis",
   "monthly_price_halalas","annual_price_halalas",
   "is_quote_only","sort_order","is_active")
VALUES
  ('01KBPLAN000000000000000001','essential','Essential','الأساسية',
   'For a small workshop coming off paper: customers, vehicles, bookings, job cards, estimates, invoices and payments.',
   'للورشة الصغيرة التي تنتقل من الورق: العملاء والمركبات والمواعيد وبطاقات العمل وعروض الأسعار والفواتير والمدفوعات.',
   5, 1, 'included', 54900, 550800, false, 1, true),
  ('01KBPLAN000000000000000002','professional','Professional','الاحترافية',
   'For a growing workshop or small group that needs stock, money and people under control across up to three branches: everything in Essential plus inventory, procurement, accounting, reports, approvals, HR, the time clock, CRM, the kiosk and the customer and technician portals.',
   'للورشة النامية أو المجموعة الصغيرة التي تحتاج إلى التحكم في المخزون والمال والموظفين في ثلاثة فروع كحد أقصى: كل ما في الأساسية بالإضافة إلى المخزون والمشتريات والمحاسبة والتقارير والموافقات والموارد البشرية وساعة الدوام وإدارة العلاقات والكشك وبوابتي العميل والفني.',
   20, 3, 'included', 124900, 1246800, false, 2, true),
  ('01KBPLAN000000000000000003','enterprise','Enterprise','المؤسسات',
   'For a network, fleet operator or multi-branch group, with no ceiling on branches or users: everything in Professional plus cross-branch operations, executive reporting, the call centre, the supplier and procurement portals, the compliance, quality and safety registers, performance reviews, the audit trail and AI assistance.',
   'للشبكات ومشغلي الأساطيل والمجموعات متعددة الفروع، بلا حد لعدد الفروع أو المستخدمين: كل ما في الاحترافية بالإضافة إلى العمليات بين الفروع وتقارير الإدارة ومركز الاتصال وبوابتي المورد والمشتريات وسجلات الالتزام والجودة والسلامة وتقييم الأداء وسجل التدقيق والمساعدة بالذكاء الاصطناعي.',
   NULL, NULL, 'unlimited', 229900, 2278800, false, 3, true),
  ('01KBPLAN000000000000000004','custom','Custom','المخصصة',
   'Quoted, not listed: negotiated branches and users, the insurance vertical, tenant AI administration, bespoke integrations and an agreed support level. Contact sales.',
   'بالتسعير المتفق عليه لا بقائمة الأسعار: عدد الفروع والمستخدمين بالاتفاق، ومنتج التأمين، وإدارة الذكاء الاصطناعي للمنشأة، والتكامل المخصص، ومستوى دعم متفق عليه. تواصل مع فريق المبيعات.',
   NULL, NULL, 'negotiated', NULL, NULL, true, 4, true)
ON CONFLICT ("code") WHERE "deleted_at" IS NULL DO UPDATE SET
  "name" = EXCLUDED."name",
  "name_ar" = EXCLUDED."name_ar",
  "description" = EXCLUDED."description",
  "description_ar" = EXCLUDED."description_ar",
  "max_users" = EXCLUDED."max_users",
  "max_branches" = EXCLUDED."max_branches",
  "limit_basis" = EXCLUDED."limit_basis",
  "monthly_price_halalas" = EXCLUDED."monthly_price_halalas",
  "annual_price_halalas" = EXCLUDED."annual_price_halalas",
  "is_quote_only" = EXCLUDED."is_quote_only",
  "sort_order" = EXCLUDED."sort_order",
  "is_active" = EXCLUDED."is_active",
  "updated_at" = now();
--> statement-breakpoint
-- The legacy code. Kept for the organizations still on it, offered to nobody.
UPDATE "saas_plans"
   SET "is_active" = false,
       "description" = 'Legacy plan, replaced by Essential. Kept for the organizations still on it; not offered.',
       "description_ar" = 'خطة سابقة استبدلت بالخطة الأساسية. محفوظة للمنشآت التي لا تزال عليها، وغير معروضة.',
       "updated_at" = now()
 WHERE "code" = 'starter' AND "deleted_at" IS NULL;
--> statement-breakpoint
-- ── The entitlements ────────────────────────────────────────────────────────
-- Each tier's list in full rather than "the one below plus these", so the row
-- set can be read against PLAN_CATALOGUE.md §4 without composing three arrays
-- in your head. Totals: 11, 23, 34, 36 of the 36 sellable modules.
INSERT INTO "saas_plan_modules" ("plan_id","module")
SELECT p."id", m."module"
  FROM (VALUES
    ('essential', ARRAY[
      'dashboard','customers','vehicles','appointments','jobcards','estimates',
      'invoices','payments','technicians','settings','admin']),
    ('professional', ARRAY[
      'dashboard','customers','vehicles','appointments','jobcards','estimates',
      'invoices','payments','technicians','settings','admin',
      'inventory','procurement','accounting','reports','approvals','hr',
      'departments','timeclock','crm','kiosk','portalcustomer','portaltech']),
    ('enterprise', ARRAY[
      'dashboard','customers','vehicles','appointments','jobcards','estimates',
      'invoices','payments','technicians','settings','admin',
      'inventory','procurement','accounting','reports','approvals','hr',
      'departments','timeclock','crm','kiosk','portalcustomer','portaltech',
      'execreports','network','callcenter','portalsupplier','portalprocure',
      'compliance','quality','safety','performance','audit','ai']),
    ('custom', ARRAY[
      'dashboard','customers','vehicles','appointments','jobcards','estimates',
      'invoices','payments','technicians','settings','admin',
      'inventory','procurement','accounting','reports','approvals','hr',
      'departments','timeclock','crm','kiosk','portalcustomer','portaltech',
      'execreports','network','callcenter','portalsupplier','portalprocure',
      'compliance','quality','safety','performance','audit','ai',
      'aiadmin','insurance'])
  ) AS src("code","modules")
  JOIN "saas_plans" p ON p."code" = src."code" AND p."deleted_at" IS NULL
  CROSS JOIN LATERAL unnest(src."modules") AS m("module")
ON CONFLICT DO NOTHING;
