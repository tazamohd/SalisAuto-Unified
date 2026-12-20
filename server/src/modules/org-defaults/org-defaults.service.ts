/** Seeding an organization's default service bays and message templates
 *  (audit tasks 6.2.1 and 6.2.2).
 *
 *  - `seedOrganizationDefaults` runs inside the sign-up transaction of
 *    `register()` in `auth/service.ts`, once per new organization, and is
 *    idempotent: a second call inserts nothing.
 *  - `planOrganizationDefaults` is the read-only half the backfill's dry run
 *    prints from.
 *  - `seedMissingOrganizationDefaults` seeds each category only when the
 *    organization has none of it, and skips a category that already has rows.
 *
 *  No drizzle import here: every query lives in the repository file. */
import type { Tx } from '../../db/tenant'
import {
  DEFAULT_MESSAGE_TEMPLATES,
  DEFAULT_SERVICE_BAYS,
} from './org-defaults'
import * as repo from './org-defaults.repository'

export interface OrgDefaultsInput {
  orgId: string
  /** The organization's main branch, or null when it has no branch row. */
  branchId: string | null
  /** The user credited as creator of the seeded rows; null for system runs. */
  actorId: string | null
}

export interface OrgDefaultsResult {
  baysCreated: number
  templatesCreated: number
}

/** Inserts the defaults that are not already present (idempotent). Used by
 *  sign-up inside its own transaction. */
export async function seedOrganizationDefaults(tx: Tx, input: OrgDefaultsInput): Promise<OrgDefaultsResult> {
  const baysCreated = await repo.insertDefaultBays(tx, input, DEFAULT_SERVICE_BAYS)
  const templatesCreated = await repo.insertDefaultMessageTemplates(tx, input, DEFAULT_MESSAGE_TEMPLATES)
  return { baysCreated, templatesCreated }
}

export interface OrgDefaultsPlan {
  existingBays: number
  existingMessageTemplates: number
  wouldCreateBays: number
  wouldCreateMessageTemplates: number
}

/** What the backfill would do for one organization, without writing. */
export async function planOrganizationDefaults(tx: Tx, orgId: string): Promise<OrgDefaultsPlan> {
  const existingBays = await repo.countLiveBays(tx, orgId)
  const existingMessageTemplates = await repo.countLiveMessageTemplates(tx, orgId)
  return {
    existingBays,
    existingMessageTemplates,
    wouldCreateBays: existingBays === 0 ? DEFAULT_SERVICE_BAYS.length : 0,
    wouldCreateMessageTemplates: existingMessageTemplates === 0 ? DEFAULT_MESSAGE_TEMPLATES.length : 0,
  }
}

export interface OrgDefaultsBackfillResult extends OrgDefaultsResult {
  /** Live rows of each category before the run. */
  existingBays: number
  existingMessageTemplates: number
  baysSkipped: boolean
  templatesSkipped: boolean
}

/** Seeds only the categories the organization has none of. A category that
 *  already has at least one live row is skipped and reported as skipped. */
export async function seedMissingOrganizationDefaults(
  tx: Tx,
  input: OrgDefaultsInput,
): Promise<OrgDefaultsBackfillResult> {
  const existingBays = await repo.countLiveBays(tx, input.orgId)
  const existingTemplates = await repo.countLiveMessageTemplates(tx, input.orgId)
  const baysCreated = existingBays === 0 ? await repo.insertDefaultBays(tx, input, DEFAULT_SERVICE_BAYS) : 0
  const templatesCreated =
    existingTemplates === 0 ? await repo.insertDefaultMessageTemplates(tx, input, DEFAULT_MESSAGE_TEMPLATES) : 0
  return {
    existingBays,
    existingMessageTemplates: existingTemplates,
    baysCreated,
    templatesCreated,
    baysSkipped: existingBays > 0,
    templatesSkipped: existingTemplates > 0,
  }
}
