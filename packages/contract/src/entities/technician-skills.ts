/** What a technician can do, as the workshop records it (0215).
 *
 *    PUT /technicians/:id/skills   technicians:e   the whole list again
 *
 *  Read with the technician (`GET /technicians`). A level is the workshop's own
 *  judgement, 1 to 3 with 3 the highest, and may be left out. */
import { z } from 'zod'

export const TECHNICIAN_MAX_SKILLS = 20
export const TECHNICIAN_SKILL_LEVELS = [1, 2, 3] as const

const skillLevel = z.union([z.literal(1), z.literal(2), z.literal(3)])

export const technicianSkill = z
  .object({
    name: z.string().trim().min(1, 'Name every skill.').max(80),
    nameAr: z
      .string()
      .trim()
      .max(80)
      .nullish()
      .transform((value) => value || null),
    level: skillLevel.nullish().transform((value) => value ?? null),
  })
  .strict()
export type TechnicianSkill = z.output<typeof technicianSkill>

export const technicianSkillsWrite = z
  .object({
    skills: z
      .array(technicianSkill)
      .max(TECHNICIAN_MAX_SKILLS)
      .superRefine((skills, ctx) => {
        const seen = new Set<string>()
        skills.forEach(({ name }, index) => {
          const key = name.toLowerCase()
          if (seen.has(key)) ctx.addIssue({ code: 'custom', message: 'This skill is already on the list.', path: [index, 'name'] })
          seen.add(key)
        })
      }),
    /** The technician's version the change was made on. */
    expectedVersion: z.number().int().min(1),
  })
  .strict()
export type TechnicianSkillsWrite = z.output<typeof technicianSkillsWrite>

export interface TechnicianSkills {
  technicianId: string
  version: number
  skills: TechnicianSkill[]
}
