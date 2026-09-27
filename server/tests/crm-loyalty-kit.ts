/** Shared fixtures for the CRM / loyalty suites (BLK-013 wave 2, pack AG):
 *  `loyalty.test.ts`, `referrals.test.ts`, `marketing-automation.test.ts`,
 *  `appointment-reminders.test.ts` and `chat.test.ts`.
 *
 *  Rows these suites need that no route creates — a customer in a given
 *  branch, a paid invoice, an appointment in the future — are inserted
 *  directly as the platform, the way `support-queue-summary.test.ts` inserts
 *  tickets. Everything the feature itself writes goes through its routes.
 */
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { mockMessagingTransport } from '../src/integrations/messaging'
import { startHarness, SEED, type Harness, type TokenOverrides } from './harness'

export { SEED }

export interface Kit {
  harness: Harness
  /** The default app: messaging unconfigured, so every dispatch refuses. */
  app: FastifyInstance
  /** The same database behind an app wired to the mock transport. */
  mockApp: FastifyInstance
  admin: DbHandle
  token(role: RoleId, overrides?: Partial<TokenOverrides>): Promise<string>
  close(): Promise<void>
}

export async function startKit(): Promise<Kit> {
  const harness = await startHarness()
  const mockApp = await buildApp({ db: harness.handle.db, env: harness.env, messagingTransport: mockMessagingTransport })
  await mockApp.ready()
  const admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  return {
    harness,
    app: harness.app,
    mockApp,
    admin,
    token: (role, overrides) => harness.token(role, overrides),
    async close() {
      await mockApp.close()
      await admin.close()
      await harness.close()
    },
  }
}

export interface Reply {
  status: number
  body: any
  raw: string
}

export async function call(
  app: FastifyInstance,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  bearer: string,
  body?: unknown,
): Promise<Reply> {
  const response = await app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  let parsed: unknown = null
  try {
    parsed = response.json()
  } catch {
    parsed = null
  }
  return { status: response.statusCode, body: parsed, raw: response.body }
}

/** Runs raw SQL as the platform (RLS is FORCE'd, so even the owner needs a
 *  context). Fixture setup only — never used to exercise the feature. */
export async function asPlatform<T = Record<string, unknown>>(kit: Kit, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await withAuthPlane(kit.admin.db, (tx) => tx.execute(query))) as unknown as T[]
}

let phoneCounter = 0

export async function insertCustomer(
  kit: Kit,
  options: { name?: string; orgId?: string; branchId?: string | null; lastVisitDaysAgo?: number | null } = {},
): Promise<string> {
  const id = ulid()
  phoneCounter += 1
  const phone = `+96650${String(Date.now() % 1_000_000).padStart(6, '0')}${String(phoneCounter).padStart(2, '0')}`
  const lastVisit =
    options.lastVisitDaysAgo == null ? null : new Date(Date.now() - options.lastVisitDaysAgo * 86_400_000).toISOString()
  await asPlatform(
    kit,
    sql`insert into customers (id, org_id, branch_id, name, phone, last_visit_at)
        values (${id}, ${options.orgId ?? SEED.orgId},
                ${options.branchId === undefined ? SEED.mainBranchId : options.branchId},
                ${options.name ?? `Test Customer ${id.slice(-6)}`}, ${phone}, ${lastVisit})`,
  )
  return id
}

export async function insertInvoice(
  kit: Kit,
  customerId: string,
  options: { paidHalalas: number; status?: string; orgId?: string },
): Promise<string> {
  const id = ulid()
  await asPlatform(
    kit,
    sql`insert into invoices (id, org_id, branch_id, code, customer_id, customer_name, due_date, status,
                              subtotal_halalas, total_halalas, paid_halalas)
        values (${id}, ${options.orgId ?? SEED.orgId}, ${SEED.mainBranchId}, ${`INV-T-${id.slice(-8)}`},
                ${customerId}, ${'Test Customer'}, ${'2026-12-31'}, ${options.status ?? 'paid'},
                ${options.paidHalalas}, ${options.paidHalalas}, ${options.paidHalalas})`,
  )
  return id
}

/** An appointment `daysAhead` days from today at 10:00 workshop time. */
export async function insertAppointment(
  kit: Kit,
  options: {
    customerId: string | null
    daysAhead: number
    orgId?: string
    branchId?: string
    technicianId?: string | null
    status?: string
  },
): Promise<string> {
  const id = ulid()
  const date = new Date(Date.now() + options.daysAhead * 86_400_000 + 3 * 3_600_000).toISOString().slice(0, 10)
  await asPlatform(
    kit,
    sql`insert into appointments (id, org_id, branch_id, scheduled_date, time_label, start_minute, duration_mins,
                                  customer_id, customer_name, vehicle_label, plate, service_label, bay,
                                  technician_id, status)
        values (${id}, ${options.orgId ?? SEED.orgId}, ${options.branchId ?? SEED.mainBranchId}, ${date},
                ${'10:00 AM'}, ${600}, ${60}, ${options.customerId}, ${'Test Customer'}, ${'Toyota Camry'},
                ${'RUH 1234'}, ${'Oil Change'}, ${'Bay 1'}, ${options.technicianId ?? null},
                ${options.status ?? 'confirmed'})`,
  )
  return id
}

/** The database's own message for a failed statement. Drizzle wraps the
 *  driver error, so the text the trigger raised is on `cause`; this joins the
 *  chain so an assertion can match what PostgreSQL actually said. */
export async function dbFailure(work: Promise<unknown>): Promise<string> {
  try {
    await work
  } catch (error) {
    const messages: string[] = []
    let current: unknown = error
    for (let depth = 0; depth < 6 && current; depth += 1) {
      messages.push(String((current as { message?: unknown }).message ?? current))
      current = (current as { cause?: unknown }).cause
    }
    return messages.join(' | ')
  }
  throw new Error('expected the statement to fail, and it succeeded')
}
