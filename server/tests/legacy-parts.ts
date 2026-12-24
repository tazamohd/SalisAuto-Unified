/** A part with no recorded cost: the state of a catalogue that predates the
 *  required cost. Migration 0196 makes the column NOT NULL and refuses to run
 *  while such a part exists, so a suite that exercises that state lifts the
 *  constraint for its own database first. Every test file gets a database of
 *  its own from the harness, so nothing else sees the change.
 *
 *  The tables belong to the role that migrated them, so only the admin
 *  connection may change a constraint. */
import postgres from 'postgres'
import type { Harness } from './harness'

export async function allowUnpricedParts(harness: Harness): Promise<void> {
  const admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1 })
  try {
    await admin.unsafe('alter table parts alter column cost_halalas drop not null')
  } finally {
    await admin.end({ timeout: 5 })
  }
}
