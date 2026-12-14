/** The tenant itself and the SaaS plan catalogue it subscribes to. Kept
 *  free of `tenant` so the shared column builders can reference it. */
import { sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { money, ULID_LENGTH } from './_columns'

/** Organizations sit above tenancy — a row *is* the tenant. */
export const organizations = pgTable('organizations', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  name: varchar('name', { length: 200 }).notNull(),
  nameAr: varchar('name_ar', { length: 200 }),
  slug: varchar('slug', { length: 80 }).notNull(),
  crNumber: varchar('cr_number', { length: 20 }),
  vatNumber: varchar('vat_number', { length: 20 }),
  /** `garage` · `fleet` · `insurer` · `parts_store` · `supplier` — chosen on
   *  the registration form (`ORGANIZATION_KINDS` in the contract; 0054's
   *  CHECK). Presentation, not authority: every kind runs the same matrix. */
  kind: varchar('kind', { length: 16 }).notNull().default('garage'),
  plan: varchar('plan', { length: 40 }).notNull().default('starter'),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  version: integer('version').notNull().default(1),
  /* ── BLK-013 pack Q: platform admin ── */
  /* `status` above is `active | suspended` only (0036's CHECK) and moves by
   * `LIFECYCLES.organization`; 0036's trigger refuses any change to it or to
   * these three outside the platform scope, so a tenant cannot un-suspend
   * itself through `p_self`. */
  statusReason: text('status_reason'),
  statusChangedAt: timestamp('status_changed_at', { withTimezone: true }),
  statusChangedBy: varchar('status_changed_by', { length: ULID_LENGTH }),
  /* ── end pack Q ── */
  /** The catalogue row `plan` names, where one exists (0088).
   *
   *  `plan` is the label and stays authoritative; this is the link. It is
   *  nullable because 0088 backfills it only where the codes already match —
   *  nothing in the server writes `plan`, so an organization carrying a label
   *  the catalogue does not list has no code path that could repair it before
   *  a constraint landed. See `saasPlans`. */
  saasPlanId: varchar('saas_plan_id', { length: ULID_LENGTH }).references(
    (): AnyPgColumn => saasPlans.id,
    { onDelete: 'restrict' },
  ),
})

export const saasPlans = pgTable(
    'saas_plans',
    {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    code: varchar('code', { length: 40 }).notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    nameAr: varchar('name_ar', { length: 120 }),
    description: text('description'),
    descriptionAr: text('description_ar'),
    /** Seats included. NULL = not stated; 0088's CHECK refuses a zero. */
    maxUsers: integer('max_users'),
    maxBranches: integer('max_branches'),
    /** Minor units, like every other money column here. NULL = unpriced. */
    monthlyPriceHalalas: money('monthly_price_halalas'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    version: integer('version').notNull().default(1),
  },
  (t) => ({
    /* Active plan codes are unique; a retired plan's code can be reissued. */
    codeActive: uniqueIndex('saas_plans_code_key')
      .on(t.code)
      .where(sql`${t.deletedAt} is null`),
  }),
)
