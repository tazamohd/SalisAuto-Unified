/** Emerging Technologies and Next-Gen Technology pipelines.
 *
 *  These entities track technology adoption and innovation initiatives within
 *  the organization, including adoption metrics, impact assessments, phase
 *  timelines, and R&D budgets.
 */
import { z } from 'zod'
import { nonEmpty } from '../primitives'
// `entityMeta` is the shared ULID/version/timestamp shape from `./common`.
// It used to be redefined here, and because `entities/index.ts` re-exports
// both `./common` and `./emerging` with `export *`, the duplicate name made
// the package fail to compile (TS2308) — which broke every downstream build.
// One definition, imported like every other entity module imports it.
import { entityMeta } from './common'

/* ------------------------------------------------------ common fields */

/* ------------------------------------------- emerging technologies */

export const emergingTechStatus = z.enum(['Production', 'Beta', 'Pilot', 'Research'])
export type EmergingTechStatus = z.infer<typeof emergingTechStatus>

export const emergingTechImpact = z.enum(['High', 'Medium', 'Low'])
export type EmergingTechImpact = z.infer<typeof emergingTechImpact>

/** A single emerging technology entry — tracked at org level, not per-branch. */
export const emergingTechnologyCreate = z.object({
  code: z.string().max(20).optional(),
  name: nonEmpty.max(200),
  category: z.string().max(80),
  status: emergingTechStatus,
  adoptionPct: z.number().int().min(0).max(100).optional(),
  impact: emergingTechImpact.optional(),
  description: z.string().max(500).optional(),
})
export type EmergingTechnologyCreate = z.infer<typeof emergingTechnologyCreate>

export const emergingTechnologyUpdate = emergingTechnologyCreate.partial()
export type EmergingTechnologyUpdate = z.infer<typeof emergingTechnologyUpdate>

export const emergingTechnologyRow = entityMeta.extend({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  category: z.string(),
  status: emergingTechStatus,
  adoptionPct: z.number().int().min(0).max(100),
  impact: emergingTechImpact,
  description: z.string(),
})
export type EmergingTechnologyRow = z.infer<typeof emergingTechnologyRow>

/* ------------------------------------------ next-gen technologies */

export const nextGenStatus = z.enum(['In Progress', 'Planned', 'Research'])
export type NextGenStatus = z.infer<typeof nextGenStatus>

/** A next-generation technology initiative / roadmap entry. */
export const nextGenTechnologyCreate = z.object({
  code: z.string().max(20).optional(),
  name: nonEmpty.max(200),
  phase: z.string().max(40).optional(),
  timeline: z.string().max(40).optional(),
  status: nextGenStatus,
  team: z.string().max(80).optional(),
  budgetHalalas: z.number().int().min(0).optional(),
  completionPct: z.number().int().min(0).max(100).optional(),
})
export type NextGenTechnologyCreate = z.infer<typeof nextGenTechnologyCreate>

export const nextGenTechnologyUpdate = nextGenTechnologyCreate.partial()
export type NextGenTechnologyUpdate = z.infer<typeof nextGenTechnologyUpdate>

export const nextGenTechnologyRow = entityMeta.extend({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  phase: z.string(),
  timeline: z.string(),
  status: nextGenStatus,
  team: z.string(),
  /** "450,000 SAR" — formatted at the boundary. */
  budget: z.string(),
  budgetHalalas: z.number().int().min(0),
  completionPct: z.number().int().min(0).max(100),
})
export type NextGenTechnologyRow = z.infer<typeof nextGenTechnologyRow>
