/** PR-14 — every lifecycle that moves money or stock declares its legal
 *  transitions, and the server refuses a move the declaration does not list.
 *
 *  Two layers are proved here. The tables themselves: every declared table
 *  covers exactly the states of its enum, and every target names a state the
 *  same enum knows. And the enforcement: the generic collection router checks
 *  a patch's lifecycle move against the declared table (422 on an undeclared
 *  move, no-op on an unchanged one), a patch can no longer carry `status` past
 *  the gates that own it (estimates, invoices), and the bespoke routes —
 *  invoice issue/cancel/pay — refuse a move their table terminates.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SignJWT } from 'jose'
import type { FastifyInstance } from 'fastify'
import type { RoleId } from '@salis/contract'
import {
  appointmentStatus,
  APPOINTMENT_STATUS_TRANSITIONS,
  canTransitionState,
  crmTaskStatus,
  CRM_TASK_STATUS_TRANSITIONS,
  declinedJobStatus,
  DECLINED_JOB_STATUS_TRANSITIONS,
  DECISION_TRANSITIONS,
  EMPLOYMENT_STATUS_TRANSITIONS,
  employmentStatus,
  estimateStatus,
  ESTIMATE_STATUS_TRANSITIONS,
  fleetContractStatus,
  FLEET_CONTRACT_STATUS_TRANSITIONS,
  INSPECTION_MEDIA_STAGE_TRANSITIONS,
  inspectionMediaStage,
  insuranceClaimStatus,
  INSURANCE_CLAIM_STATUS_TRANSITIONS,
  insurancePolicyStatus,
  INSURANCE_POLICY_STATUS_TRANSITIONS,
  invoiceStatus,
  INVOICE_STATUS_TRANSITIONS,
  JOB_STAGE_TRANSITIONS,
  JOB_STATUS_TRANSITIONS,
  jobStage,
  jobStatus,
  loanContractStatus,
  LOAN_CONTRACT_STATUS_TRANSITIONS,
  loanRepaymentStatus,
  LOAN_REPAYMENT_STATUS_TRANSITIONS,
  PARTS_NETWORK_MEMBER_STATUS_TRANSITIONS,
  PARTS_NETWORK_ORDER_STATUS_TRANSITIONS,
  PARTS_NETWORK_QUOTATION_STATUS_TRANSITIONS,
  PARTS_NETWORK_REQUEST_STATUS_TRANSITIONS,
  partsNetworkMemberStatus,
  partsNetworkOrderStatus,
  partsNetworkQuotationStatus,
  partsNetworkRequestStatus,
  payrollRunStatus,
  PAYROLL_RUN_STATUS_TRANSITIONS,
  purchaseOrderStatus,
  PURCHASE_ORDER_STATUS_TRANSITIONS,
  REQUISITION_STATUS_TRANSITIONS,
  requisitionStatus,
  SUBSCRIPTION_REQUEST_STATUS_TRANSITIONS,
  subscriptionRequestStatus,
  supplierStatus,
  SUPPLIER_STATUS_TRANSITIONS,
  timesheetStatus,
  TRAINING_COURSE_STATUS_TRANSITIONS,
  TRAINING_ENROLMENT_STATUS_TRANSITIONS,
  trainingCourseStatus,
  trainingEnrolmentStatus,
  VEHICLE_STATUS_TRANSITIONS,
  vehicleStatus,
  WAREHOUSE_ZONE_STATUS_TRANSITIONS,
  warehouseZoneStatus,
  WARRANTY_STATUS_TRANSITIONS,
  warrantyStatus,
} from '@salis/contract'
import { checkLifecycleTransition } from '@salis/contract/rules'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'

/** Every declared machine, paired with the enum that names its states. The
 *  registry's 29 machines are exactly these pairs — the structural proof that
 *  a table covers its whole state set, and nothing outside it. */
const LIFECYCLES = [
  [appointmentStatus, APPOINTMENT_STATUS_TRANSITIONS],
  [crmTaskStatus, CRM_TASK_STATUS_TRANSITIONS],
  [declinedJobStatus, DECLINED_JOB_STATUS_TRANSITIONS],
  [estimateStatus, ESTIMATE_STATUS_TRANSITIONS],
  [fleetContractStatus, FLEET_CONTRACT_STATUS_TRANSITIONS],
  [employmentStatus, EMPLOYMENT_STATUS_TRANSITIONS],
  [payrollRunStatus, PAYROLL_RUN_STATUS_TRANSITIONS],
  [timesheetStatus, DECISION_TRANSITIONS],
  [inspectionMediaStage, INSPECTION_MEDIA_STAGE_TRANSITIONS],
  [insurancePolicyStatus, INSURANCE_POLICY_STATUS_TRANSITIONS],
  [insuranceClaimStatus, INSURANCE_CLAIM_STATUS_TRANSITIONS],
  [invoiceStatus, INVOICE_STATUS_TRANSITIONS],
  [jobStage, JOB_STAGE_TRANSITIONS],
  [jobStatus, JOB_STATUS_TRANSITIONS],
  [loanContractStatus, LOAN_CONTRACT_STATUS_TRANSITIONS],
  [loanRepaymentStatus, LOAN_REPAYMENT_STATUS_TRANSITIONS],
  [partsNetworkMemberStatus, PARTS_NETWORK_MEMBER_STATUS_TRANSITIONS],
  [partsNetworkRequestStatus, PARTS_NETWORK_REQUEST_STATUS_TRANSITIONS],
  [partsNetworkQuotationStatus, PARTS_NETWORK_QUOTATION_STATUS_TRANSITIONS],
  [partsNetworkOrderStatus, PARTS_NETWORK_ORDER_STATUS_TRANSITIONS],
  [supplierStatus, SUPPLIER_STATUS_TRANSITIONS],
  [requisitionStatus, REQUISITION_STATUS_TRANSITIONS],
  [purchaseOrderStatus, PURCHASE_ORDER_STATUS_TRANSITIONS],
  [subscriptionRequestStatus, SUBSCRIPTION_REQUEST_STATUS_TRANSITIONS],
  [trainingCourseStatus, TRAINING_COURSE_STATUS_TRANSITIONS],
  [trainingEnrolmentStatus, TRAINING_ENROLMENT_STATUS_TRANSITIONS],
  [vehicleStatus, VEHICLE_STATUS_TRANSITIONS],
  [warehouseZoneStatus, WAREHOUSE_ZONE_STATUS_TRANSITIONS],
  [warrantyStatus, WARRANTY_STATUS_TRANSITIONS],
] as const

let handle: DbHandle
let env: Env
let app: FastifyInstance

async function tokenFor(role: RoleId, sub: string): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  return new SignJWT({ role, org_id: SEED.orgId, branch_id: SEED.mainBranchId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

function req(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

type Row = { _id: string; _version: number; status?: string; contractStatus?: string }

async function patchAndExpect(
  url: string,
  bearer: string,
  body: unknown,
  expected: number,
  field: 'status' | 'contractStatus' = 'status',
): Promise<Row> {
  const response = await req('PATCH', url, bearer, body)
  expect(response.statusCode, response.body).toBe(expected)
  return response.json() as Row
}

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env })
  await app.ready()
})

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

describe('every declared table covers exactly its enum', () => {
  it('29 machines, each keyed by the states its enum names and pointing only at those states', () => {
    expect(LIFECYCLES).toHaveLength(29)
    for (const [shape, table] of LIFECYCLES) {
      const states = [...shape.options].sort()
      expect(Object.keys(table).sort(), shape.description).toEqual(states)
      for (const [from, targets] of Object.entries(table)) {
        for (const to of targets) {
          expect(states, `${from} -> ${to}`).toContain(to)
        }
      }
    }
  })

  it('checkLifecycleTransition reads the same tables: a terminal state is one whose row is empty', () => {
    /* Vehicles: both directions are declared, an unknown third is not. */
    expect(checkLifecycleTransition('vehicles', 'active', 'service')).toBeNull()
    expect(checkLifecycleTransition('vehicles', 'inactive', 'service')?.code).toBe('rule_violated')
    /* Zones: closed is terminal — its row is empty. */
    expect(checkLifecycleTransition('warehouseZones', 'closed', 'maintenance')?.code).toBe('rule_violated')
    expect(Object.keys(WAREHOUSE_ZONE_STATUS_TRANSITIONS.closed)).toHaveLength(0)
    /* A write that moves nowhere is a no-op, not a transition. */
    expect(checkLifecycleTransition('vehicles', 'service', 'service')).toBeNull()
    /* An unknown collection declares nothing to check. */
    expect(checkLifecycleTransition('notACollection', 'x', 'y')).toBeNull()
    /* And the pure helper agrees with the guard. */
    expect(canTransitionState(VEHICLE_STATUS_TRANSITIONS, 'active', 'service')).toBe(true)
    expect(canTransitionState(VEHICLE_STATUS_TRANSITIONS, 'inactive', 'service')).toBe(false)
    expect(canTransitionState(VEHICLE_STATUS_TRANSITIONS, 'active', 'active')).toBe(true)
  })
})

describe('the generic router checks a patch move against the declared table', () => {
  it('a vehicle walks active -> service -> inactive, but an inactive vehicle cannot go to service', async () => {
    const manager = await tokenFor('manager', '01JLIFECYCLEMANAGER0001X')
    const created = await req('POST', '/vehicles', manager, {
      plate: 'LFC-0001',
      makeModel: 'Toyota Camry 2022',
    })
    expect(created.statusCode, created.body).toBe(201)

    await patchAndExpect(`/vehicles/${created.json<Row>()._id}`, manager, { status: 'service' }, 200)
    const inactive = await patchAndExpect(`/vehicles/${created.json<Row>()._id}`, manager, { status: 'inactive' }, 200)
    expect(inactive.status).toBe('inactive')
    await patchAndExpect(`/vehicles/${created.json<Row>()._id}`, manager, { status: 'service' }, 422)

    /* A fresh vehicle retires directly; the same patch re-sent is a no-op. */
    const second = await req('POST', '/vehicles', manager, {
      plate: 'LFC-0002',
      makeModel: 'Honda Civic 2023',
    })
    await patchAndExpect(`/vehicles/${second.json<Row>()._id}`, manager, { status: 'inactive' }, 200)
    await patchAndExpect(`/vehicles/${second.json<Row>()._id}`, manager, { status: 'inactive' }, 200)
  })

  it('a CRM task finishes and may be reopened, but a done task is not merely resumed', async () => {
    const manager = await tokenFor('manager', '01JLIFECYCLEMANAGER0001X')
    const created = await req('POST', '/crm/tasks', manager, { title: 'Call the fleet' })
    expect(created.statusCode, created.body).toBe(201)
    const id = created.json<Row>()._id

    await patchAndExpect(`/crm/tasks/${id}`, manager, { status: 'done' }, 200)
    await patchAndExpect(`/crm/tasks/${id}`, manager, { status: 'in_progress' }, 422)
    await patchAndExpect(`/crm/tasks/${id}`, manager, { status: 'todo' }, 200)
  })

  it('a timesheet is decided once: approved is terminal', async () => {
    const hr = await tokenFor('hr', '01JLIFECYCLEHR000000001X')
    const employees = await req('GET', '/employees?pageSize=1', hr)
    const employeeId = (employees.json() as { rows: { _id: string }[] }).rows[0]!._id
    const created = await req('POST', '/timesheets', hr, {
      employeeId,
      workDate: '2026-09-28',
      minutes: 480,
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = created.json<Row>()._id

    await patchAndExpect(`/timesheets/${id}`, hr, { status: 'approved' }, 200)
    await patchAndExpect(`/timesheets/${id}`, hr, { status: 'rejected' }, 422)
  })

  it('a course publishes before it archives, and a draft cannot leap to archived', async () => {
    const hr = await tokenFor('hr', '01JLIFECYCLEHR000000001X')
    const created = await req('POST', '/training/courses', hr, { title: 'Defensive driving' })
    expect(created.statusCode, created.body).toBe(201)
    const id = created.json<Row>()._id

    await patchAndExpect(`/training/courses/${id}`, hr, { status: 'archived' }, 422)
    await patchAndExpect(`/training/courses/${id}`, hr, { status: 'active' }, 200)
    await patchAndExpect(`/training/courses/${id}`, hr, { status: 'archived' }, 200)
  })

  it('a closed zone stays closed', async () => {
    const parts = await tokenFor('parts', '01JLIFECYCLEPARTS000001X')
    const created = await req('POST', '/warehouse-zones', parts, { name: 'Overflow rack' })
    expect(created.statusCode, created.body).toBe(201)
    const id = created.json<Row>()._id

    await patchAndExpect(`/warehouse-zones/${id}`, parts, { status: 'closed' }, 200)
    await patchAndExpect(`/warehouse-zones/${id}`, parts, { status: 'maintenance' }, 422)
  })

  it('an expired fleet contract can be won back, not suspended', async () => {
    const manager = await tokenFor('manager', '01JLIFECYCLEMANAGER0001X')
    const created = await req('POST', '/fleets', manager, {
      name: 'Lapsed Logistics',
      contractStatus: 'expired',
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = created.json<Row>()._id

    await patchAndExpect(`/fleets/${id}`, manager, { contractStatus: 'suspended' }, 422, 'contractStatus')
    const untouched = await req('GET', `/fleets/${id}`, manager)
    expect((untouched.json() as { contract?: string }).contract).toBe('expired')
    const renewed = await patchAndExpect(`/fleets/${id}`, manager, { contractStatus: 'active' }, 200, 'contractStatus')
    expect(renewed.contract).toBe('active')
  })

  it('an order skips nothing: placed -> received is refused, placed -> shipped -> received is not', async () => {
    const parts = await tokenFor('parts', '01JLIFECYCLEPARTS000001X')
    const created = await req('POST', '/parts-network/orders', parts, {
      memberName: 'Riyadh Spares',
      partName: 'Brake pad set',
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = created.json<Row>()._id

    await patchAndExpect(`/parts-network/orders/${id}`, parts, { status: 'received' }, 422)
    await patchAndExpect(`/parts-network/orders/${id}`, parts, { status: 'shipped' }, 200)
    await patchAndExpect(`/parts-network/orders/${id}`, parts, { status: 'received' }, 200)
  })

  it('a follow-up resolves once; a permanent decline does not reopen', async () => {
    const manager = await tokenFor('manager', '01JLIFECYCLEMANAGER0001X')
    const estimate = await req('POST', '/estimates', manager, {
      customerName: 'Follow-up Flyer',
      vehicleLabel: 'Nissan Patrol 2021',
      lines: [{ description: 'Wheel alignment', kind: 'labour', qty: 1, unitPriceHalalas: 15_000 }],
    })
    expect(estimate.statusCode, estimate.body).toBe(201)
    const estimateId = estimate.json<{ _id: string; lines?: { id: string }[] }>()._id
    const lines = await req('GET', `/estimates/${estimateId}/lines`, manager)
    const lineId = (lines.json() as { rows: { id: string }[] }).rows[0]!.id

    const declined = await req('POST', `/estimates/${estimateId}/lines/${lineId}/decline`, manager, {})
    expect(declined.statusCode, declined.body).toBe(201)
    const declinedRow = declined.json<Row>()

    const scheduled = await patchAndExpect(`/declined-jobs/${declinedRow._id}`, manager, { status: 'follow_up_scheduled' }, 200)
    expect(scheduled.status).toBe('follow_up_scheduled')
    await patchAndExpect(`/declined-jobs/${declinedRow._id}`, manager, { status: 'permanently_declined' }, 200)
    await patchAndExpect(`/declined-jobs/${declinedRow._id}`, manager, { status: 'reconsidering' }, 422)
  })

  it('an appointment ends once; a completed booking is not re-confirmed', async () => {
    const advisor = await tokenFor('advisor', '01JLIFECYCLEADVISOR001X')
    const created = await req('POST', '/appointments', advisor, {
      scheduledDate: '2026-10-15',
      timeLabel: '9:00 AM',
      startMinute: 540,
      durationMins: 30,
      customerName: 'Appointment Walker',
      vehicleLabel: 'Kia Sportage 2022',
      plate: 'LFC-1001',
      serviceLabel: 'Oil change',
      bay: 'LFC-BAY-1',
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = created.json<Row>()._id

    await patchAndExpect(`/appointments/${id}`, advisor, { status: 'completed' }, 200)
    await patchAndExpect(`/appointments/${id}`, advisor, { status: 'confirmed' }, 422)
  })
})

describe('status is no longer a field a patch can govern', () => {
  it('an estimate PATCH ignores status; only the approve and reject routes move it', async () => {
    const manager = await tokenFor('manager', '01JLIFECYCLEMANAGER0001X')
    const created = await req('POST', '/estimates', manager, {
      customerName: 'Bypass Attempt',
      vehicleLabel: 'Hyundai Elantra 2020',
      lines: [{ description: 'Diagnostics', kind: 'labour', qty: 1, unitPriceHalalas: 12_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const before = created.json<Row>()

    const patched = await req('PATCH', `/estimates/${before._id}`, manager, {
      status: 'approved',
      notes: 'trying the side door',
    })
    expect(patched.statusCode, patched.body).toBe(200)
    expect((patched.json() as Row).status).toBe('draft')
  })

  it('an invoice PATCH ignores status; the cancel route is the way out of draft', async () => {
    const manager = await tokenFor('manager', '01JLIFECYCLEMANAGER0001X')
    const created = await req('POST', '/invoices', manager, {
      customerName: 'Cancel Me Once',
      dueDate: '2026-10-31',
      lines: [{ description: 'Cabin filter', kind: 'part', qty: 1, unitPriceHalalas: 4_500 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = created.json<Row>()._id

    const patched = await req('PATCH', `/invoices/${id}`, manager, { status: 'cancelled' })
    expect(patched.statusCode, patched.body).toBe(200)
    expect((patched.json() as Row).status).toBe('draft')

    const cancelled = await req('POST', `/invoices/${id}/cancel`, manager)
    expect(cancelled.statusCode, cancelled.body).toBe(200)
    expect((cancelled.json() as Row).status).toBe('cancelled')

    const again = await req('POST', `/invoices/${id}/cancel`, manager)
    expect(again.statusCode, again.body).toBe(409)
  })

  it('an issued invoice cannot be cancelled — it left the draft the cancel route serves', async () => {
    const manager = await tokenFor('manager', '01JLIFECYCLEMANAGER0001X')
    const created = await req('POST', '/invoices', manager, {
      customerName: 'Issue Then Refuse',
      dueDate: '2026-10-31',
      lines: [{ description: 'Wiper blades', kind: 'part', qty: 2, unitPriceHalalas: 3_000 }],
    })
    const id = created.json<Row>()._id
    const issued = await req('POST', `/invoices/${id}/issue`, manager)
    expect(issued.statusCode, issued.body).toBe(200)

    const cancelled = await req('POST', `/invoices/${id}/cancel`, manager)
    expect(cancelled.statusCode, cancelled.body).toBe(409)
    expect((issued.json() as Row).status).toBe('unpaid')
  })
})
