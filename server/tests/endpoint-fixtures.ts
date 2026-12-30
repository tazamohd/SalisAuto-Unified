/** Rows and uploads the endpoint specs share: what a route needs to exist
 *  before it can be called, written the way the domain suites write it. */
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { SEED, type Harness } from './harness'
import { fill } from './route-client'

/** The same role in the other tenant: what is refused is the tenant, not the grant. */
export const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

type Tx = Parameters<Parameters<Harness['handle']['db']['transaction']>[0]>[0]

/** Runs `fn` with the seed organization's row-level-security context. */
export async function asSeedOrg<T>(harness: Harness, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

export async function insertVehicle(harness: Harness): Promise<{ id: string; plate: string }> {
  const id = ulid()
  const plate = `EP${id.slice(-7)}`
  await asSeedOrg(harness, (tx) =>
    tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model, owner_name, mileage_km)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${plate}, 'Toyota Hilux 2023', 'Endpoint Fixture', 1000)
    `),
  )
  return { id, plate }
}

export async function insertJob(harness: Harness, vehicleId: string): Promise<string> {
  const id = ulid()
  await asSeedOrg(harness, (tx) =>
    tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_id, vehicle_label, service, status, stage)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`EP${id.slice(-8)}`}, 'Endpoint Fixture', ${vehicleId}, 'Toyota Hilux 2023', 'general', 'in_progress', 'repair')
    `),
  )
  return id
}

const BOUNDARY = '----endpointSpecBoundary'
/** The start of a JPEG: enough for a route that checks the type, not the picture. */
export const JPEG = Buffer.from('ffd8ffe000104a464946000101', 'hex')

/** One file, posted as a browser posts it, to a route named by its pattern. */
export async function uploadJpeg(
  harness: Harness,
  role: RoleId,
  pattern: string,
  params: Record<string, string>,
  options: { query?: string; token?: Parameters<Harness['token']>[1] } = {},
) {
  const payload = Buffer.concat([
    Buffer.from(
      `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="photo.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`,
    ),
    JPEG,
    Buffer.from(`\r\n--${BOUNDARY}--\r\n`),
  ])
  const response = await harness.app.inject({
    method: 'POST',
    url: `${fill(pattern, params)}${options.query ?? ''}`,
    headers: {
      authorization: `Bearer ${await harness.token(role, options.token)}`,
      'content-type': `multipart/form-data; boundary=${BOUNDARY}`,
    },
    payload,
  })
  return { status: response.statusCode, text: response.body, body: response.json(), headers: response.headers }
}
