/** The universal tenant columns spread into every tenant-owned table. Not
 *  re-exported from the index. */
import { integer, timestamp, varchar } from 'drizzle-orm/pg-core'
import { ULID_LENGTH } from './_columns'
import { organizations } from './organizations'

/** The universal columns, spread into every tenant-owned table. */
export const tenant = {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  orgId: varchar('org_id', { length: ULID_LENGTH })
    .notNull()
    .references(() => organizations.id, { onDelete: 'restrict' }),
  /** Null for rows owned by the organization rather than one branch. */
  branchId: varchar('branch_id', { length: ULID_LENGTH }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: varchar('created_by', { length: ULID_LENGTH }),
  updatedBy: varchar('updated_by', { length: ULID_LENGTH }),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  version: integer('version').notNull().default(1),
}
