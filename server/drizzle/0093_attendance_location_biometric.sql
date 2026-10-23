-- CC-05: technician attendance at punch — location, device biometric, approval.
--
-- The attendance rule is "signed in to the portal, inside the workshop, device
-- unlocked with its own biometric". Two existing tables gain the columns that
-- hold that evidence; no new tracking table, because a coordinate is recorded
-- only on a punch row and never continuously.
--
-- `branches` gains the per-garage geofence (centre + radius), the two switches
-- that turn the location and biometric checks on for that garage, and the PDPL
-- notice the punch screen shows. `time_clock_entries` gains the punch-time
-- evidence for both boundaries of a shift — clock-in and clock-out each carry
-- their own coordinate fix, accuracy, inside/outside verdict, outside reason,
-- and verified biometric yes/no plus credential id (never any biometric data) —
-- and the supervisor's approval of an outside punch.
--
-- The CHECKs keep the geofence whole (centre and radius together), keep a
-- coordinate on the globe, tie an outside reason to an outside punch, and tie
-- any non-`none` approval to an outside punch. `branches` RLS already carries
-- only `p_tenant` (0003), and `time_clock_entries` already has its full policy
-- set (0039), so no RLS change is needed.

ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "geofence_lat_micro" integer;
--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "geofence_lng_micro" integer;
--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "geofence_radius_m" integer;
--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "require_location" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "require_biometric" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "pdpl_notice_ar" text;
--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "pdpl_notice_en" text;
--> statement-breakpoint
ALTER TABLE "branches" DROP CONSTRAINT IF EXISTS "branches_geofence_range_check";
--> statement-breakpoint
ALTER TABLE "branches" ADD CONSTRAINT "branches_geofence_range_check" CHECK (
  ("geofence_lat_micro" IS NULL OR ("geofence_lat_micro" BETWEEN -90000000 AND 90000000))
  AND ("geofence_lng_micro" IS NULL OR ("geofence_lng_micro" BETWEEN -180000000 AND 180000000))
  AND ("geofence_radius_m" IS NULL OR "geofence_radius_m" > 0)
);
--> statement-breakpoint
ALTER TABLE "branches" DROP CONSTRAINT IF EXISTS "branches_geofence_whole_check";
--> statement-breakpoint
ALTER TABLE "branches" ADD CONSTRAINT "branches_geofence_whole_check" CHECK (
  ("geofence_lat_micro" IS NULL) = ("geofence_lng_micro" IS NULL)
  AND ("geofence_lat_micro" IS NULL) = ("geofence_radius_m" IS NULL)
);
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "lat_micro" integer;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "lng_micro" integer;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "accuracy_m" integer;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "location_status" varchar(16);
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "outside_reason" text;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "biometric_verified" boolean;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "biometric_credential_id" text;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "clock_out_lat_micro" integer;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "clock_out_lng_micro" integer;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "clock_out_accuracy_m" integer;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "clock_out_location_status" varchar(16);
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "clock_out_outside_reason" text;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "clock_out_biometric_verified" boolean;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "clock_out_biometric_credential_id" text;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "approval_status" varchar(16) DEFAULT 'none' NOT NULL;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "approved_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "approved_by" varchar(26);
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD COLUMN IF NOT EXISTS "approval_reason" text;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" DROP CONSTRAINT IF EXISTS "time_clock_entries_location_status_chk";
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD CONSTRAINT "time_clock_entries_location_status_chk" CHECK (
  ("location_status" IS NULL OR "location_status" IN ('inside','outside'))
  AND ("clock_out_location_status" IS NULL OR "clock_out_location_status" IN ('inside','outside'))
);
--> statement-breakpoint
ALTER TABLE "time_clock_entries" DROP CONSTRAINT IF EXISTS "time_clock_entries_approval_status_chk";
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD CONSTRAINT "time_clock_entries_approval_status_chk" CHECK (
  "approval_status" IN ('none','pending','approved','rejected')
);
--> statement-breakpoint
ALTER TABLE "time_clock_entries" DROP CONSTRAINT IF EXISTS "time_clock_entries_location_range_check";
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD CONSTRAINT "time_clock_entries_location_range_check" CHECK (
  ("lat_micro" IS NULL OR ("lat_micro" BETWEEN -90000000 AND 90000000))
  AND ("lng_micro" IS NULL OR ("lng_micro" BETWEEN -180000000 AND 180000000))
  AND ("clock_out_lat_micro" IS NULL OR ("clock_out_lat_micro" BETWEEN -90000000 AND 90000000))
  AND ("clock_out_lng_micro" IS NULL OR ("clock_out_lng_micro" BETWEEN -180000000 AND 180000000))
  AND ("accuracy_m" IS NULL OR "accuracy_m" >= 0)
  AND ("clock_out_accuracy_m" IS NULL OR "clock_out_accuracy_m" >= 0)
);
--> statement-breakpoint
ALTER TABLE "time_clock_entries" DROP CONSTRAINT IF EXISTS "time_clock_entries_location_whole_check";
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD CONSTRAINT "time_clock_entries_location_whole_check" CHECK (
  ("lat_micro" IS NULL) = ("lng_micro" IS NULL)
  AND ("clock_out_lat_micro" IS NULL) = ("clock_out_lng_micro" IS NULL)
);
--> statement-breakpoint
ALTER TABLE "time_clock_entries" DROP CONSTRAINT IF EXISTS "time_clock_entries_outside_reason_chk";
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD CONSTRAINT "time_clock_entries_outside_reason_chk" CHECK (
  ("location_status" = 'outside')
  = ("outside_reason" IS NOT NULL AND length(btrim("outside_reason")) > 0)
  AND ("clock_out_location_status" = 'outside')
  = ("clock_out_outside_reason" IS NOT NULL AND length(btrim("clock_out_outside_reason")) > 0)
);
--> statement-breakpoint
ALTER TABLE "time_clock_entries" DROP CONSTRAINT IF EXISTS "time_clock_entries_approval_requires_outside_chk";
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD CONSTRAINT "time_clock_entries_approval_requires_outside_chk" CHECK (
  "approval_status" = 'none'
  OR "location_status" = 'outside'
  OR "clock_out_location_status" = 'outside'
);
--> statement-breakpoint
ALTER TABLE "time_clock_entries" DROP CONSTRAINT IF EXISTS "time_clock_entries_biometric_chk";
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ADD CONSTRAINT "time_clock_entries_biometric_chk" CHECK (
  ("biometric_verified" IS NULL OR "biometric_verified" = true)
  AND (("biometric_verified" = true) = ("biometric_credential_id" IS NOT NULL))
  AND ("clock_out_biometric_verified" IS NULL OR "clock_out_biometric_verified" = true)
  AND (("clock_out_biometric_verified" = true) = ("clock_out_biometric_credential_id" IS NOT NULL))
);
