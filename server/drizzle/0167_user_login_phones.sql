ALTER TABLE "users" ADD COLUMN "phone" varchar(32);

CREATE UNIQUE INDEX "users_org_phone_idx" ON "users" ("org_id", "phone")
WHERE "phone" IS NOT NULL AND "deleted_at" IS NULL;
