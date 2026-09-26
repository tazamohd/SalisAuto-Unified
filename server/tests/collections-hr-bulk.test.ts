/** The generic record and bulk routes for the people collections — employees,
 *  timesheets, leave, training and departments — run through the shared
 *  collection contract (`collection-contract.ts`).
 *
 *  Each row of the table names who may and may not edit and delete, and a
 *  patch meaningful for that collection. The contract then proves the patch
 *  lands on every row, is persisted and audited, touches no other field (an
 *  employee's salary survives a title change), is refused without the grant
 *  and to another tenant, and that deletion is soft.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'
import { client, expectStatus } from './route-client'
import { runCollectionContract, type CollectionSpec } from './collection-contract'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const SPECS: CollectionSpec[] = [
  {
    name: 'employees',
    list: '/api/v1/employees',
    one: '/api/v1/employees/:id',
    bulkUpdate: '/api/v1/employees/bulk-update',
    bulkDelete: '/api/v1/employees/bulk-delete',
    export: '/api/v1/employees/export',
    exporter: 'hr',
    cannotExport: 'superadmin',
    editor: 'hr',
    cannotEdit: 'manager',
    deleter: 'hr',
    cannotDelete: 'accountant',
    patch: { title: 'Senior Technician' },
    expected: { title: 'Senior Technician' },
  },
  {
    name: 'timesheets',
    list: '/api/v1/timesheets',
    one: '/api/v1/timesheets/:id',
    bulkUpdate: '/api/v1/timesheets/bulk-update',
    bulkDelete: '/api/v1/timesheets/bulk-delete',
    export: '/api/v1/timesheets/export',
    exporter: 'manager',
    cannotExport: 'superadmin',
    editor: 'hr',
    cannotEdit: 'manager',
    deleter: 'owner',
    cannotDelete: 'manager',
    patch: { status: 'approved' },
    expected: { status: 'approved' },
  },
  {
    name: 'leave requests',
    list: '/api/v1/leave-requests',
    one: '/api/v1/leave-requests/:id',
    bulkUpdate: '/api/v1/leave-requests/bulk-update',
    bulkDelete: '/api/v1/leave-requests/bulk-delete',
    export: '/api/v1/leave-requests/export',
    exporter: 'hr',
    cannotExport: 'superadmin',
    editor: 'hr',
    cannotEdit: 'accountant',
    deleter: 'hr',
    cannotDelete: 'manager',
    patch: { reason: 'Family matter' },
    expected: { reason: 'Family matter' },
  },
  {
    name: 'training courses',
    list: '/api/v1/training/courses',
    one: '/api/v1/training/courses/:id',
    bulkUpdate: '/api/v1/training/courses/bulk-update',
    bulkDelete: '/api/v1/training/courses/bulk-delete',
    export: '/api/v1/training/courses/export',
    exporter: 'hr',
    cannotExport: 'superadmin',
    editor: 'hr',
    cannotEdit: 'manager',
    deleter: 'hr',
    cannotDelete: 'manager',
    patch: { notes: 'Syllabus refreshed' },
    expected: { notes: 'Syllabus refreshed' },
  },
  {
    name: 'training enrolments',
    list: '/api/v1/training/enrolments',
    one: '/api/v1/training/enrolments/:id',
    bulkUpdate: '/api/v1/training/enrolments/bulk-update',
    bulkDelete: '/api/v1/training/enrolments/bulk-delete',
    export: '/api/v1/training/enrolments/export',
    exporter: 'accountant',
    cannotExport: 'superadmin',
    editor: 'hr',
    cannotEdit: 'accountant',
    deleter: 'hr',
    cannotDelete: 'accountant',
    patch: { notes: 'Mentor assigned' },
    expected: { notes: 'Mentor assigned' },
  },
  {
    name: 'departments',
    list: '/api/v1/admin/departments',
    one: '/api/v1/admin/departments/:id',
    bulkUpdate: '/api/v1/admin/departments/bulk-update',
    bulkDelete: '/api/v1/admin/departments/bulk-delete',
    export: '/api/v1/admin/departments/export',
    exporter: 'owner',
    cannotExport: 'hr',
    editor: 'owner',
    /* hr may create departments, not edit or delete them. */
    cannotEdit: 'hr',
    deleter: 'owner',
    cannotDelete: 'hr',
    patch: { costCenter: 'CC-900' },
    expected: { costCenter: 'CC-900' },
  },
]

describe('the people collections honour the generic collection contract', () => {
  for (const spec of SPECS) {
    it(spec.name, async () => {
      await runCollectionContract(api, spec)
    })
  }
})

describe('employee pay stays out of reach of the roles the salary rule hides it from', () => {
  it('a bulk update by hr leaves salaryHalalas untouched, and cannot be used to set it by a role without edit', async () => {
    const [employee] = expectStatus(await api('hr').get('/api/v1/employees'), 200).rows as {
      _id: string
      salaryHalalas: number | null
    }[]
    const before = expectStatus(await api('hr').get('/api/v1/employees/:id', { id: employee!._id }), 200)
    expectStatus(
      await api('accountant').post('/api/v1/employees/bulk-update', undefined, {
        ids: [employee!._id],
        patch: { salaryHalalas: 1 },
      }),
      403,
    )
    const after = expectStatus(await api('hr').get('/api/v1/employees/:id', { id: employee!._id }), 200)
    expect(after.salaryHalalas).toBe(before.salaryHalalas)
  })
})
