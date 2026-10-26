/** The named-responder roster (MVP-26 · C050) — the operator's half of "a
 *  controlled failure reaches the actual named responder".
 *
 *  `docs/29_OPERATIONS_DEVOPS/ON_CALL.md` §4 defines *rungs* (L1 on-call
 *  engineer, L2 incident commander, L3 the repository owner) and says the
 *  rota and the phone numbers are **[H]** for the operating organisation,
 *  never this repository. This module honours that split: the roster is a
 *  file the operator owns on the monitoring host
 *  (`deploy/monitoring/oncall-roster.json`, template beside it), and this
 *  code only loads, validates and resolves it. Nothing here can invent a
 *  responder: a missing file, a malformed file, a placeholder left in the
 *  template and a class with no entry are all explicit refusals.
 *
 *  Why a file and not a table: the roster must be readable by the alerting
 *  stack and by the drill CLI on the monitoring host, including while the
 *  database is the thing that is broken — the same reason the backup status
 *  record (`server/src/ops/backup/status.ts`) is a file.
 */
import { readFile } from 'node:fs/promises'
import { z } from 'zod'
import { observabilityClass, type ObservabilityClass } from '@salis/contract'
import { ALERT_CATALOGUE, REQUIRED_CLASSES } from './catalogue'

/** A named human, as the operator wrote them. The email is where the page
 *  goes; the name is what the drill record and the alert annotation show. */
export const responder = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'not an email address'),
})
export type Responder = z.infer<typeof responder>

const rosterClasses = z.record(observabilityClass, z.object({ primary: responder, secondary: responder }))

export const oncallRoster = z.object({
  schemaVersion: z.literal(1),
  /** Who maintains this file, for the drill record. Free text, a role or a
   *  name, as the operator writes it. */
  maintainedBy: z.string().trim().min(1).max(120),
  classes: rosterClasses,
})
export type OncallRoster = z.infer<typeof oncallRoster>

/** Domains and names that mark a template, not a person. Anything matching
 *  refuses to load, so the shipped example can never page anyone or be
 *  mistaken for a working roster by a test or a drill. */
const PLACEHOLDER_DOMAINS = new Set(['example.com', 'example.org', 'example.net', 'invalid', 'test'])
const PLACEHOLDER_NAME = /^(set[- ]by[- ]operator|placeholder|your[_ -]?name)/i

export class RosterError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RosterError'
  }
}

/** Accepts a parsed roster only when every one of the seven classes has a
 *  primary and a secondary, neither a placeholder. Escalation without a
 *  second name is a page that stops at an unanswered phone. */
export function validateRoster(input: unknown): OncallRoster {
  const parsed = oncallRoster.safeParse(input)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw new RosterError(
      issue ? `The roster is not valid: ${issue.path.join('.')} — ${issue.message}` : 'The roster is not valid.',
    )
  }
  const roster = parsed.data
  const problems: string[] = []
  for (const cls of REQUIRED_CLASSES) {
    const entry = roster.classes[cls]
    if (!entry) {
      problems.push(`${cls}: missing (primary and secondary both required)`)
      continue
    }
    for (const [rung, person] of [['primary', entry.primary], ['secondary', entry.secondary]] as const) {
      if (PLACEHOLDER_NAME.test(person.name)) problems.push(`${cls}.${rung}.name is a placeholder`)
      const domain = person.email.split('@')[1] ?? ''
      if (PLACEHOLDER_DOMAINS.has(domain)) problems.push(`${cls}.${rung}.email uses a placeholder domain`)
    }
  }
  if (problems.length > 0) {
    throw new RosterError(
      `The roster is a template, not a roster: ${problems.join('; ')}. ` +
        'Fill every class with the named primary and secondary responders (deploy/monitoring/README.md).',
    )
  }
  return roster
}

export async function loadRoster(file: string): Promise<OncallRoster> {
  let raw: string
  try {
    raw = await readFile(file, 'utf8')
  } catch (error) {
    throw new RosterError(
      `could not read the roster at ${file}: ${(error as Error).message}. ` +
        'Copy deploy/monitoring/oncall-roster.example.json, fill in the named responders, and pass --roster.',
    )
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new RosterError(`${file} is not valid JSON.`)
  }
  return validateRoster(parsed)
}

export type Rung = 'primary' | 'secondary'

/** Resolves the named responder for an alert class. Secondary only on
 *  escalation — the drill and the routing table agree on who is first. */
export function resolveResponder(roster: OncallRoster, cls: ObservabilityClass, rung: Rung = 'primary'): Responder {
  const entry = roster.classes[cls]
  if (!entry) {
    throw new RosterError(`The roster has no ${cls} entry. Every one of ${REQUIRED_CLASSES.join(', ')} is required.`)
  }
  return entry[rung]
}

/** Static routing proof, no send: every class in the catalogue resolves to a
 *  named person, and every catalogue alert id exists. The drill runs this
 *  before paging so a broken roster is found before a real incident needs it. */
export function checkRouting(roster: OncallRoster): {
  ok: boolean
  routes: { cls: ObservabilityClass; primary: string; secondary: string; alerts: string[] }[]
} {
  let ok = true
  const routes = REQUIRED_CLASSES.map((cls) => {
    const entry = roster.classes[cls]
    /* validateRoster refuses a roster that gets here, but this function's
     * answer is only worth anything if it checks rather than assumes. */
    if (!entry) {
      ok = false
      return { cls, primary: '', secondary: '', alerts: ALERT_CATALOGUE.filter((a) => a.class === cls).map((a) => a.id) }
    }
    return {
      cls,
      primary: entry.primary.name,
      secondary: entry.secondary.name,
      alerts: ALERT_CATALOGUE.filter((a) => a.class === cls).map((a) => a.id),
    }
  })
  return { ok, routes }
}
