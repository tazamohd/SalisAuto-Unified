/** A technician's skills — the client half of
 *  `server/src/routes/technician-skills.ts`. They are read with the technician;
 *  only the write is here. No fixture fallback: a skill level is a judgement
 *  somebody at the workshop made. */
import type { TechnicianSkill, TechnicianSkills } from '@contract'
import { API_URL } from './active'
import { request } from './http'

export interface TechnicianSkillsApi {
  /** The whole list again. `expectedVersion` is the technician's version the
   *  change was made on. */
  save(technicianId: string, input: { skills: TechnicianSkill[]; expectedVersion: number }): Promise<TechnicianSkills>
}

export function createTechnicianSkillsApi(baseUrl: string): TechnicianSkillsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    save: (id, input) =>
      request(`${root}/technicians/${encodeURIComponent(id)}/skills`, { method: 'PUT', body: JSON.stringify(input) }),
  }
}

export const technicianSkillsApi: TechnicianSkillsApi | null = API_URL ? /* @__PURE__ */ createTechnicianSkillsApi(API_URL) : null
