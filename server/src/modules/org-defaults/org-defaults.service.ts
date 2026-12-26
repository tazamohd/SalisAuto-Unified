/** Seeding an organization's default service bays and message templates
 *  (audit tasks 6.2.1 and 6.2.2), and its part-request approvers (D-096).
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
  type DefaultServiceBay,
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
  /** 1 when the default part-request approvers were recorded, else 0. */
  partApproversCreated: number
}

/** Inserts the defaults that are not already present (idempotent). Used by
 *  sign-up inside its own transaction. */
export async function seedOrganizationDefaults(tx: Tx, input: OrgDefaultsInput): Promise<OrgDefaultsResult> {
  const baysCreated = await repo.insertDefaultBays(tx, input, DEFAULT_SERVICE_BAYS)
  const templatesCreated = await repo.insertDefaultMessageTemplates(tx, input, DEFAULT_MESSAGE_TEMPLATES)
  const partApproversCreated = await repo.insertDefaultPartApproverRoles(tx, input)
  return { baysCreated, templatesCreated, partApproversCreated }
}

export interface OrgDefaultsPlan {
  existingBays: number
  existingMessageTemplates: number
  wouldCreateBays: number
  wouldCreateMessageTemplates: number
  hasPartApprovers: boolean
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
    hasPartApprovers: await repo.hasPartApproverRoles(tx, orgId),
  }
}

export interface OrgDefaultsBackfillResult extends OrgDefaultsResult {
  /** Live rows of each category before the run. */
  existingBays: number
  existingMessageTemplates: number
  baysSkipped: boolean
  templatesSkipped: boolean
}

/** The default bays under codes the organization has never used. A deleted bay
 *  keeps its code, so an organization with no live bay can still hold
 *  `BAY-01`; its default takes the next free number instead of being dropped. */
export function baysWithFreeCodes(
  bays: readonly DefaultServiceBay[],
  usedCodes: readonly string[],
): DefaultServiceBay[] {
  const taken = new Set(usedCodes)
  let next = 1
  const nextFree = () => {
    let code: string
    do code = `BAY-${String(next++).padStart(2, '0')}`
    while (taken.has(code))
    return code
  }
  /* The defaults whose own code is free keep it, so reserve those first. */
  const own = new Set(bays.filter((bay) => !taken.has(bay.code)).map((bay) => bay.code))
  for (const code of own) taken.add(code)
  return bays.map((bay) => (own.has(bay.code) ? bay : { ...bay, code: nextFree() }))
}

/** Seeds only the categories the organization has none of. A category that
 *  already has at least one live row is skipped and reported as skipped. */
export async function seedMissingOrganizationDefaults(
  tx: Tx,
  input: OrgDefaultsInput,
): Promise<OrgDefaultsBackfillResult> {
  const existingBays = await repo.countLiveBays(tx, input.orgId)
  const existingTemplates = await repo.countLiveMessageTemplates(tx, input.orgId)
  const baysCreated =
    existingBays === 0
      ? await repo.insertDefaultBays(
          tx,
          input,
          baysWithFreeCodes(DEFAULT_SERVICE_BAYS, await repo.listBayCodes(tx, input.orgId)),
        )
      : 0
  const templatesCreated =
    existingTemplates === 0 ? await repo.insertDefaultMessageTemplates(tx, input, DEFAULT_MESSAGE_TEMPLATES) : 0
  const partApproversCreated = await repo.insertDefaultPartApproverRoles(tx, input)
  return {
    existingBays,
    existingMessageTemplates: existingTemplates,
    baysCreated,
    templatesCreated,
    partApproversCreated,
    baysSkipped: existingBays > 0,
    templatesSkipped: existingTemplates > 0,
  }
}
