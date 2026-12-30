/** The records a job card needs before it may leave a stage, made through the
 *  API the way a garage makes them.
 *
 *  A suite that only needs a card further along calls `recordBefore` with the
 *  stage it is moving to, and spreads the answer into the transition body. The
 *  gates stay on: this records a real intake and a real result for every
 *  inspection point, it does not switch anything off. */
import type { FastifyInstance } from 'fastify'
import { INSPECTION_CHECKLIST } from '@salis/contract'

export const COMPLAINT = 'Brakes squeal when stopping'

type Intake = { odometerKm: number; fuelLevel: 'half'; reportedIssues: string }

async function read(app: FastifyInstance, token: string, url: string): Promise<Record<string, unknown>> {
  const response = await app.inject({ method: 'GET', url: `/api/v1${url}`, headers: { authorization: `Bearer ${token}` } })
  return response.statusCode === 200 ? (response.json() as Record<string, unknown>) : {}
}

/** A complete intake for this card: its vehicle's own last reading, so the
 *  odometer never runs backwards. */
async function intakeFor(app: FastifyInstance, token: string, jobId: string): Promise<Intake> {
  const job = await read(app, token, `/jobs/${jobId}`)
  const vehicle = job.vehicleId ? await read(app, token, `/vehicles/${String(job.vehicleId)}`) : {}
  return { odometerKm: Number(vehicle.mileageKm ?? job.odometerKm ?? 54_000), fuelLevel: 'half', reportedIssues: COMPLAINT }
}

/** Records a passing result on every checklist point but those in `except`. */
export async function recordInspection(
  app: FastifyInstance,
  token: string,
  jobId: string,
  except: readonly string[] = [],
): Promise<void> {
  for (const category of INSPECTION_CHECKLIST) {
    for (const item of category.items) {
      if (except.includes(item)) continue
      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/job-cards/${jobId}/inspection-findings`,
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        payload: JSON.stringify({ category: category.label, item, severity: 'ok' }),
      })
      if (response.statusCode !== 201) throw new Error(`${item} was not recorded: ${response.statusCode} ${response.body}`)
    }
  }
}

/** What the move to `to` needs: the intake to send with it, or the inspection
 *  recorded beforehand. Any other stage needs nothing from here. */
export async function recordBefore(
  app: FastifyInstance,
  token: string,
  jobId: string,
  to: string,
): Promise<{ intake?: Intake }> {
  if (to === 'inspection') return { intake: await intakeFor(app, token, jobId) }
  if (to === 'estimate') await recordInspection(app, token, jobId)
  return {}
}
