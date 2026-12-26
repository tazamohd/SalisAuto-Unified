/** Seeds the dedicated end-to-end test organization (8.1.1).
 *
 *  `scripts/seed.ts` builds the *demo* tenant from the design bundle — 35
 *  fixture tables whose contents the seed-fidelity suite pins row by row.
 *  The live Playwright lane needs something else: one small, made-up
 *  organization whose contents no other suite asserts against, so a spec can
 *  sign in as each role and see exactly the data this file writes plus
 *  whatever the spec itself creates.
 *
 *  What it seeds — nothing more:
 *
 *  - one test organization with one branch;
 *  - one user per role: owner, front desk, service advisor, technician,
 *    storekeeper (`parts`), accountant (`finance`) and HR — the seven roles
 *    the MVP scenarios exercise;
 *  - three made-up customers with vehicles, three parts, three service bays
 *    and the services the booking form lists;
 *  - one technician row mapped to the technician login (the own-scope RLS
 *    policies key off `technicians.user_id`, F-015) and two employees, one of
 *    them mapped to that same login so HR leave requests have a subject;
 *  - one open job card, assigned to the technician, for the job-timer spec.
 *
 *  All names, plates, phones, SKUs and codes are invented for this file. No
 *  design-fixture data, no real people, no real registrations.
 *
 *  It can be run again safely: every row carries a fixed id and is written
 *  with `on conflict (id) do update`, so a second run converges on the same
 *  state instead of duplicating (the per-org unique indexes on email, phone,
 *  plate, SKU and bay code would refuse the duplicate anyway). It never runs
 *  against production: it refuses `NODE_ENV=production` outright, the same
 *  guard `seed.ts` and `set-demo-passwords.ts` carry, and it only ever runs
 *  against the database `DATABASE_ADMIN_URL`/`DATABASE_URL` name — a local
 *  or CI database you pointed at it yourself.
 *
 *  Unlike `seed.ts`, this file *does* set a password hash — the shared demo
 *  password from `@salis/contract` (`demo.ts`: "a fixture, not a credential",
 *  defined once so the login screen, the seed scripts and the e2e lane cannot
 *  drift). The demo seed keeps hashes out because it writes a tenant that
 *  survives into hand-held demos; this one exists only so a browser can sign
 *  in, and cannot be constructed without it.
 *
 *      tsx scripts/seed-e2e.ts          # after migrate + seed, before the live lane
 */
import { DEMO_PASSWORD } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { loadAuthConfig } from '../src/auth/config'
import { hashPassword } from '../src/auth/password'
import { createDb } from '../src/db/client'
import * as s from '../src/db/schema'
import { loadDotEnvFile, loadEnv } from '../src/env'
import type { Tx } from '../src/db/tenant'

/** Fixed ids so re-seeding is idempotent and specs can address the tenant.
 *
 *  26 characters exactly — the width every id column in the schema carries —
 *  and inside the Crockford base32 alphabet the contract's `ulid` schema
 *  accepts (no I, L, O or U). Built by one helper rather than typed by hand
 *  so none of them can be a character long or short: the first ids this file
 *  used failed on `value too long for type character varying(26)` for exactly
 *  that reason. The `01TEST…` prefix keeps them visibly apart from the demo
 *  seed's `01J…` ids in any log or dump. */
const e2eId = (tag: string, ordinal: number): string => {
  const head = `01TESTE2E${tag}`
  if (head.length > 25 || ordinal < 0 || ordinal > 9) {
    throw new Error(`e2e id tag "${tag}" with ordinal ${ordinal} does not fit a 26-char id`)
  }
  return head.padEnd(25, '0') + String(ordinal)
}

export const E2E = {
  orgId: e2eId('RG', 1),
  branchId: e2eId('BR', 1),
  /** The seven role users, keyed by role for the spec helpers. */
  userIds: {
    owner: e2eId('SR', 1),
    frontdesk: e2eId('SR', 2),
    advisor: e2eId('SR', 3),
    technician: e2eId('SR', 4),
    parts: e2eId('SR', 5),
    accountant: e2eId('SR', 6),
    hr: e2eId('SR', 7),
  } as const,
  technicianRowId: e2eId('TC', 1),
  employeeIds: {
    technician: e2eId('EM', 1),
    advisor: e2eId('EM', 2),
  } as const,
  /** The one open job card, for the job-timer spec. */
  jobCardId: e2eId('JB', 1),
  jobCardCode: 'E2E0A001',
} as const

/** The seven logins, one per role the MVP scenarios exercise. Emails are
 *  unique across the whole database (the demo tenant never uses the
 *  `e2e-` prefix), so `POST /auth/login` resolves them unambiguously. */
export const E2E_USERS: readonly { role: string; email: string; name: string; nameAr: string }[] = [
  { role: 'owner', email: 'e2e-owner@salisauto.sa', name: 'E2E Garage Owner', nameAr: 'مالك ورشة الاختبار' },
  { role: 'frontdesk', email: 'e2e-frontdesk@salisauto.sa', name: 'E2E Receptionist', nameAr: 'موظف استقبال الاختبار' },
  { role: 'advisor', email: 'e2e-advisor@salisauto.sa', name: 'E2E Service Advisor', nameAr: 'مستخدم اختبار' },
  { role: 'technician', email: 'e2e-tech@salisauto.sa', name: 'E2E Technician', nameAr: 'فني الاختبار' },
  { role: 'parts', email: 'e2e-parts@salisauto.sa', name: 'E2E Storekeeper', nameAr: 'أمين مستودع الاختبار' },
  { role: 'accountant', email: 'e2e-finance@salisauto.sa', name: 'E2E Accountant', nameAr: 'محاسب الاختبار' },
  { role: 'hr', email: 'e2e-hr@salisauto.sa', name: 'E2E HR Manager', nameAr: 'مدير موارد بشرية الاختبار' },
]

/** The made-up customer, vehicle, part, bay and service rows. Phones and
 *  plates obey the Saudi shapes the forms validate, and are unique inside
 *  this organization so the per-org unique indexes never fire. */
const E2E_CUSTOMERS = [
  { id: e2eId('CS', 1), name: 'E2E Customer Salim', nameAr: 'سليم عميل الاختبار', phone: '+966 55 111 0001' },
  { id: e2eId('CS', 2), name: 'E2E Customer Hoda', nameAr: 'هدى عميلة الاختبار', phone: '+966 55 111 0002' },
  { id: e2eId('CS', 3), name: 'E2E Fleet Rental Co.', nameAr: 'شركة اختبار لتأجير السيارات', phone: '+966 55 111 0003' },
] as const

const E2E_VEHICLES = [
  {
    id: e2eId('VH', 1),
    plate: 'RNG 1001',
    makeModel: 'Toyota Camry 2023',
    ownerId: e2eId('CS', 1),
    mileageKm: 48000,
  },
  {
    id: e2eId('VH', 2),
    plate: 'RNG 1002',
    makeModel: 'Hyundai Elantra 2022',
    ownerId: e2eId('CS', 2),
    mileageKm: 30500,
  },
  {
    id: e2eId('VH', 3),
    plate: 'RNG 1003',
    makeModel: 'Ford Transit 2021',
    ownerId: e2eId('CS', 3),
    mileageKm: 122000,
  },
] as const

const E2E_PARTS = [
  { id: e2eId('PT', 1), sku: 'E2E-OIL-001', name: 'E2E synthetic oil 5W-30 (4L)', priceHalalas: 18000, costHalalas: 11000, onHand: 24, reorderLevel: 6 },
  { id: e2eId('PT', 2), sku: 'E2E-PAD-002', name: 'E2E front brake pads', priceHalalas: 26000, costHalalas: 17000, onHand: 12, reorderLevel: 4 },
  { id: e2eId('PT', 3), sku: 'E2E-FLT-003', name: 'E2E cabin air filter', priceHalalas: 9000, costHalalas: 5200, onHand: 30, reorderLevel: 8 },
] as const

const E2E_BAYS = [
  { id: e2eId('BA', 1), code: 'E2E-B1', name: 'Bay 1', nameAr: 'مسار 1', kind: 'general' },
  { id: e2eId('BA', 2), code: 'E2E-B2', name: 'Bay 2', nameAr: 'مسار 2', kind: 'general' },
  { id: e2eId('BA', 3), code: 'E2E-B3', name: 'Bay 3', nameAr: 'مسار 3', kind: 'wash' },
] as const

/** Two with a time and a price, and one nobody has set either for. */
const E2E_SERVICES = [
  { id: e2eId('SV', 1), icon: 'Wrench', label: 'E2E Maintenance', labelAr: 'صيانة تجريبية', durationMins: 60, priceHalalas: 45000 },
  { id: e2eId('SV', 2), icon: 'SearchCheck', label: 'E2E Diagnostics', labelAr: 'تشخيص تجريبي', durationMins: 30, priceHalalas: 18050 },
  { id: e2eId('SV', 3), icon: 'CircleDot', label: 'E2E Tire Service', labelAr: null, durationMins: null, priceHalalas: null },
] as const

/** Seeds (or re-seeds) the e2e organization inside one platform-scoped
 *  transaction. Exported so the server test suite can run it against its own
 *  rebuilt database without shelling out. */
export async function seedE2e(tx: Tx, passwordHash: string | null): Promise<void> {
  const base = { orgId: E2E.orgId, branchId: E2E.branchId, createdBy: E2E.userIds.owner, updatedBy: E2E.userIds.owner }

  await tx
    .insert(s.organizations)
    .values({
      id: E2E.orgId,
      /* A ZATCA-shaped registration (15 digits, starting and ending with 3),
       * so issuing an invoice in the day-close spec is not refused for a
       * missing VAT number the way a bare test org would be. */
      name: 'SALIS E2E Garage',
      nameAr: 'ورشة سالس للاختبار',
      slug: 'salis-e2e',
      kind: 'garage',
      plan: 'starter',
      vatNumber: '300987654300003',
    })
    .onConflictDoUpdate({ target: s.organizations.id, set: { name: 'SALIS E2E Garage', vatNumber: '300987654300003' } })

  await tx
    .insert(s.branches)
    .values({ id: E2E.branchId, ...base, name: 'E2E Riyadh Main', nameAr: 'فرع الرياض للاختبار', city: 'Riyadh', isMain: true })
    .onConflictDoUpdate({ target: s.branches.id, set: { name: 'E2E Riyadh Main', city: 'Riyadh' } })

  for (const user of E2E_USERS) {
    await tx
      .insert(s.users)
      .values({
        id: E2E.userIds[user.role as keyof typeof E2E.userIds],
        orgId: E2E.orgId,
        branchId: E2E.branchId,
        email: user.email,
        name: user.name,
        nameAr: user.nameAr,
        role: user.role,
        ...(passwordHash ? { passwordHash } : {}),
      })
      .onConflictDoUpdate({
        target: s.users.id,
        set: { email: user.email, name: user.name, role: user.role, ...(passwordHash ? { passwordHash } : {}) },
      })
  }

  for (const service of E2E_SERVICES) {
    const { id, ...offered } = service
    await tx
      .insert(s.services)
      .values({ id, ...base, ...offered })
      .onConflictDoUpdate({ target: s.services.id, set: offered })
  }

  for (const customer of E2E_CUSTOMERS) {
    await tx
      .insert(s.customers)
      .values({
        id: customer.id,
        ...base,
        name: customer.name,
        phone: customer.phone,
        type: 'individual',
      })
      .onConflictDoUpdate({ target: s.customers.id, set: { name: customer.name, phone: customer.phone } })
  }

  const customerNameById = new Map(E2E_CUSTOMERS.map((c) => [c.id, c.name]))
  for (const vehicle of E2E_VEHICLES) {
    await tx
      .insert(s.vehicles)
      .values({
        id: vehicle.id,
        ...base,
        plate: vehicle.plate,
        makeModel: vehicle.makeModel,
        ownerName: customerNameById.get(vehicle.ownerId) ?? null,
        customerId: vehicle.ownerId,
        mileageKm: vehicle.mileageKm,
      })
      .onConflictDoUpdate({ target: s.vehicles.id, set: { plate: vehicle.plate, makeModel: vehicle.makeModel, mileageKm: vehicle.mileageKm } })
  }

  for (const part of E2E_PARTS) {
    await tx
      .insert(s.parts)
      .values({ id: part.id, ...base, sku: part.sku, name: part.name, priceHalalas: part.priceHalalas, costHalalas: part.costHalalas, onHand: part.onHand, reorderLevel: part.reorderLevel })
      .onConflictDoUpdate({ target: s.parts.id, set: { sku: part.sku, name: part.name, onHand: part.onHand } })
  }

  for (const bay of E2E_BAYS) {
    await tx
      .insert(s.serviceBays)
      .values({ id: bay.id, ...base, code: bay.code, name: bay.name, nameAr: bay.nameAr, kind: bay.kind, status: 'active' })
      .onConflictDoUpdate({ target: s.serviceBays.id, set: { code: bay.code, name: bay.name, nameAr: bay.nameAr, status: 'active' } })
  }

  /* The technician login's own row (F-015): without the `userId` link the
   * own-scope RLS policies show the technician nothing — no job list, no
   * timer, no timesheet. */
  await tx
    .insert(s.technicians)
    .values({
      id: E2E.technicianRowId,
      ...base,
      name: 'E2E Technician',
      specialty: 'General Service',
      activeJobs: 1,
      userId: E2E.userIds.technician,
    })
    .onConflictDoUpdate({ target: s.technicians.id, set: { name: 'E2E Technician', userId: E2E.userIds.technician, activeJobs: 1 } })

  /* Employees, for the HR leave spec. One is the technician login's own
   * record (leave requests name an employee, and the scenario wants a real
   * person behind the login); the other belongs to the advisor login so the
   * second leave request has a different subject. */
  for (const employee of [
    { id: E2E.employeeIds.technician, employeeNumber: 'E2E-0001', name: 'E2E Technician', title: 'Technician', userId: E2E.userIds.technician, hireDate: '2024-02-01', salaryHalalas: 600000 },
    { id: E2E.employeeIds.advisor, employeeNumber: 'E2E-0002', name: 'E2E Service Advisor', title: 'Service Advisor', userId: E2E.userIds.advisor, hireDate: '2024-06-15', salaryHalalas: 750000 },
  ]) {
    await tx
      .insert(s.employees)
      .values({ ...employee, ...base, status: 'active' })
      .onConflictDoUpdate({
        target: s.employees.id,
        set: { employeeNumber: employee.employeeNumber, name: employee.name, userId: employee.userId, status: 'active' },
      })
  }

  /* The one open job card: at the repair stage, assigned to the technician,
   * so the job-timer screen lists it the moment the spec signs in. */
  await tx
    .insert(s.jobCards)
    .values({
      id: E2E.jobCardId,
      ...base,
      code: E2E.jobCardCode,
      customerName: E2E_CUSTOMERS[0].name,
      customerId: E2E_CUSTOMERS[0].id,
      vehicleLabel: E2E_VEHICLES[0].makeModel,
      service: 'maintenance',
      status: 'in_progress',
      stage: 'repair',
      priority: 'medium',
      assignedTechId: E2E.technicianRowId,
    })
    .onConflictDoUpdate({
      target: s.jobCards.id,
      set: { code: E2E.jobCardCode, status: 'in_progress', stage: 'repair', assignedTechId: E2E.technicianRowId },
    })
}

/** Refuses to seed anything that looks like production, for the same reason
 *  `assertSeedAllowed` in seed.ts does: this writes known passwords on seven
 *  known accounts — a fixture for a local or CI e2e database, never a real
 *  deployment. */
export function assertSeedE2eAllowed(nodeEnv: string | undefined): void {
  if (nodeEnv === 'production') {
    throw new Error(
      'seed-e2e refuses to run with NODE_ENV=production. It writes a test organization whose accounts all ' +
        'sign in with the shared demo password — a fixture for a local or CI end-to-end database, never for a ' +
        'real deployment.',
    )
  }
}

async function main(): Promise<void> {
  loadDotEnvFile()
  assertSeedE2eAllowed(process.env.NODE_ENV)
  const config = loadEnv()
  const passwordHash = await hashPassword(DEMO_PASSWORD, loadAuthConfig())
  const handle = createDb(config.DATABASE_ADMIN_URL ?? config.DATABASE_URL, 1)
  try {
    /* One transaction with platform scope, exactly like seed.ts's main(): the
     * rows belong to a tenant no principal represents yet, and the admin role
     * the script connects as is deliberately not a superuser in CI, so RLS
     * applies to it too. */
    await withAuthPlane(handle.db, async (tx) => {
      await seedE2e(tx as Tx, passwordHash)
    })
    process.stdout.write('seeded the e2e test organization\n')
  } finally {
    await handle.close()
  }
}

const isEntry = process.argv[1]?.endsWith('seed-e2e.ts')
if (isEntry) {
  main().catch((error: unknown) => {
    process.stderr.write(`${(error as Error).stack ?? String(error)}\n`)
    process.exit(1)
  })
}
