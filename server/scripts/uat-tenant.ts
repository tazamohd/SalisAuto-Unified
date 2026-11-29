/** Generates one seeded, anonymised UAT tenant — synthetic data only.
 *
 *  Batch 12 pack RC2 (S14-T3). The pilot-workshop UAT scripts under
 *  `docs/27_TESTING_VALIDATION/UAT/` need a tenant a real workshop's staff can
 *  sign in to and work through all 23 golden paths, without a single row of
 *  real customer data in it and without touching any other tenant. This makes
 *  exactly that:
 *
 *    - ONE new organization (slug `uat-pilot` by default, `--slug` to change
 *      it) with one main branch;
 *    - one login per role the 23 scripts use, `<role>@uat.salisauto.test`
 *      (or `<role>@<slug>.uat.salisauto.test` for any other slug, so two UAT
 *      tenants on one host never share an address — the login screen sends no
 *      organization hint, and an address that exists in two tenants cannot
 *      sign in from it at all);
 *    - a synthetic dataset: customers whose names are built deterministically
 *      from fixed first-name and obviously-fictitious family-name lists
 *      ("Al-Tajribi", التجريبي — "the experimental"), phone numbers in the
 *      reserved fake range `+966 50 000 0NNN`, `UAT NNNN` plates, parts with
 *      stock, job cards at each workshop stage, draft and approved estimates,
 *      a supplier with an open purchase order, leads, a fleet, staff records
 *      and the core chart of accounts invoicing posts into.
 *
 *  Intended use: a **staging** host the pilot workshop can reach. Not a
 *  production database — see "Production" below.
 *
 *  WHY IT WRITES THE WAY IT DOES
 *
 *  The organization, its branch and its users are written on the
 *  authentication plane (`app.scope = platform`), exactly as
 *  `POST /auth/register` writes a new organization: there is no tenant to run
 *  in until the organization exists. Then, in the SAME transaction, the tenant
 *  context is switched to the new organization (`applyTenantContext`, the
 *  function every request goes through) and every data row is inserted under
 *  it. RLS is FORCE-d, so from that point PostgreSQL itself refuses any row
 *  whose `org_id` is not the new organization's — "every row carries the new
 *  org_id" is enforced by the policies, not just by this file remembering to
 *  set it. Document codes (EST-, PO-, REQ-) come from `nextDocumentCode`, the
 *  same org-scoped counter the routes use, so the next estimate a tester
 *  raises does not collide with a seeded one. One transaction: a failure
 *  anywhere leaves nothing behind.
 *
 *  DETERMINISM
 *
 *  `--seed <int>` (default 1) drives a small PRNG that picks names, phone
 *  offsets, plates and job-card codes. The same seed always yields the same
 *  names, the same plates and the same row counts; ids are ULIDs and
 *  timestamps are "now", so those differ run to run, by design.
 *
 *  IDEMPOTENCE — refuse, never delete
 *
 *  If the slug is already taken (by any organization, deleted or not), or any
 *  of the role addresses already exists anywhere, the generator refuses and
 *  says how to pick a new slug. It never deletes, replaces or soft-deletes
 *  anything: UAT evidence lives in that tenant, and a re-run that wiped it
 *  would destroy the record the exit report is signed against.
 *
 *  SECRETS
 *
 *  The password for every UAT login comes from `UAT_PASSWORD` and nowhere else.
 *  It is required (refused if unset), it must pass the app's own password
 *  policy, and it is never printed, logged or written anywhere but as an
 *  argon2id hash. Hand it to the pilot workshop out of band.
 *
 *  PRODUCTION
 *
 *  Refuses `NODE_ENV=production` unless BOTH `--allow-production` is passed
 *  AND `UAT_ALLOW_PRODUCTION=yes` is set — two independent switches, so neither
 *  a stray flag nor a stray environment variable alone can put a UAT tenant
 *  with a shared password on a production host.
 *
 *      UAT_PASSWORD='…' tsx scripts/uat-tenant.ts                  # slug uat-pilot, seed 1
 *      UAT_PASSWORD='…' tsx scripts/uat-tenant.ts --slug uat-pilot-2 --seed 7
 *      npm run uat:tenant -- --slug uat-pilot-3
 */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { monotonicFactory } from 'ulid'
import { defaultServicesFor } from '@salis/contract'
import { computeInvoiceTotals, purchaseOrderTotals, requisitionEstimatedTotalHalalas } from '@salis/contract/rules'
import * as T from '../../app/src/data/generated/tables'
import { loadAuthConfig, type AuthConfig } from '../src/auth/config'
import { checkPasswordPolicy, hashPassword } from '../src/auth/password'
import { createDb, type Database } from '../src/db/client'
import { nextDocumentCode } from '../src/db/document-sequences'
import * as s from '../src/db/schema'
import { seedAccountType } from './seed-chart'
import { applyTenantContext, type Principal, type Tx } from '../src/db/tenant'
import { loadDotEnvFile, loadEnv } from '../src/env'

const ulid = monotonicFactory()

/** The default slug, and the one whose logins use the bare UAT domain. */
export const DEFAULT_UAT_SLUG = 'uat-pilot'
const UAT_DOMAIN = 'uat.salisauto.test'

/** A refusal the operator can act on — printed as a message, not a stack. */
export class UatRefusal extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UatRefusal'
  }
}

/** One login per role the 23 UAT scripts sign in as.
 *
 *  Two roles from the demo seed are deliberately absent:
 *    - `superadmin` is a platform role that reads every tenant on the host. A
 *      UAT generator must not mint one; Golden Path 15's platform step is run
 *      by the UAT coordinator with the host's existing platform account.
 *    - `test`, the all-access QA account with role switching — the escalation
 *      surface S0-T4 closed. A pilot workshop signs in as real roles. */
export const UAT_ROLES = [
  { role: 'owner', name: 'UAT Owner', nameAr: 'مالك اختبار القبول' },
  { role: 'manager', name: 'UAT Branch Manager', nameAr: 'مدير فرع اختبار القبول' },
  { role: 'advisor', name: 'UAT Service Advisor', nameAr: 'مستشار خدمة اختبار القبول' },
  { role: 'technician', name: 'UAT Technician', nameAr: 'فني اختبار القبول' },
  { role: 'qc', name: 'UAT QC Inspector', nameAr: 'مفتش جودة اختبار القبول' },
  { role: 'parts', name: 'UAT Storekeeper', nameAr: 'أمين مستودع اختبار القبول' },
  { role: 'accountant', name: 'UAT Accountant', nameAr: 'محاسب اختبار القبول' },
  { role: 'hr', name: 'UAT HR Manager', nameAr: 'مدير موارد بشرية اختبار القبول' },
  { role: 'frontdesk', name: 'UAT Receptionist', nameAr: 'موظف استقبال اختبار القبول' },
  { role: 'callcenter', name: 'UAT Call Centre Agent', nameAr: 'موظف مركز اتصال اختبار القبول' },
  { role: 'procurement', name: 'UAT Procurement Agent', nameAr: 'موظف مشتريات اختبار القبول' },
  { role: 'supplier', name: 'UAT Supplier Login', nameAr: 'دخول مورد اختبار القبول' },
  { role: 'customer', name: 'UAT Portal Customer', nameAr: 'عميل بوابة اختبار القبول' },
] as const

export type UatRole = (typeof UAT_ROLES)[number]['role']

/** `owner@uat.salisauto.test`, or `owner@<slug>.uat.salisauto.test`. */
export function uatEmail(role: string, slug: string): string {
  return slug === DEFAULT_UAT_SLUG ? `${role}@${UAT_DOMAIN}` : `${role}@${slug}.${UAT_DOMAIN}`
}

/* ------------------------------------------------------------ synthetic names
 * Fixed lists, combined deterministically. The family names are not real
 * Saudi family names: each one *means* "test", "sample" or "fictitious", so a
 * screenshot from UAT can never be mistaken for a real customer record. */
const FIRST_NAMES = [
  { en: 'Faisal', ar: 'فيصل' },
  { en: 'Noura', ar: 'نورة' },
  { en: 'Khalid', ar: 'خالد' },
  { en: 'Reem', ar: 'ريم' },
  { en: 'Turki', ar: 'تركي' },
  { en: 'Hessa', ar: 'حصة' },
  { en: 'Bandar', ar: 'بندر' },
  { en: 'Lama', ar: 'لمى' },
  { en: 'Majed', ar: 'ماجد' },
  { en: 'Abeer', ar: 'عبير' },
  { en: 'Saud', ar: 'سعود' },
  { en: 'Dana', ar: 'دانة' },
] as const

const FAMILY_NAMES = [
  { en: 'Al-Tajribi', ar: 'التجريبي' },
  { en: 'Al-Ikhtibari', ar: 'الاختباري' },
  { en: 'Al-Namoothaji', ar: 'النموذجي' },
  { en: 'Al-Wahmi', ar: 'الوهمي' },
] as const

/** Real makes from the app's own catalogue (`app/src/data/vehicle-catalog.ts`),
 *  so the job-card form's brand picker recognises every seeded vehicle. */
const VEHICLE_MODELS = [
  { brand: 'toyota', make: 'Toyota', series: 'Camry' },
  { brand: 'hyundai', make: 'Hyundai', series: 'Elantra' },
  { brand: 'nissan', make: 'Nissan', series: 'Patrol' },
  { brand: 'kia', make: 'Kia', series: 'Sportage' },
  { brand: 'ford', make: 'Ford', series: 'Explorer' },
  { brand: 'lexus', make: 'Lexus', series: 'ES' },
] as const

/** Parts with stock. Names and SKUs are generic catalogue items, prices are
 *  integer halalas. One part sits below its reorder level on purpose, so the
 *  procurement scripts have a genuine reorder to raise. */
const PART_DEFS = [
  { sku: 'UAT-OF-001', name: 'Oil Filter (UAT)', priceHalalas: 4500, onHand: 40, reorderLevel: 10, zoneCode: 'A1' },
  { sku: 'UAT-BP-002', name: 'Brake Pads Front (UAT)', priceHalalas: 22000, onHand: 6, reorderLevel: 12, zoneCode: 'A1' },
  { sku: 'UAT-AF-003', name: 'Air Filter (UAT)', priceHalalas: 6000, onHand: 25, reorderLevel: 8, zoneCode: 'A2' },
  { sku: 'UAT-SP-004', name: 'Spark Plug Set (UAT)', priceHalalas: 18000, onHand: 15, reorderLevel: 5, zoneCode: 'A2' },
  { sku: 'UAT-EO-005', name: 'Engine Oil 5W-30 4L (UAT)', priceHalalas: 16500, onHand: 30, reorderLevel: 10, zoneCode: 'A1' },
  { sku: 'UAT-WB-006', name: 'Wiper Blades Pair (UAT)', priceHalalas: 7500, onHand: 20, reorderLevel: 6, zoneCode: null },
  { sku: 'UAT-BT-007', name: 'Battery 70Ah (UAT)', priceHalalas: 42000, onHand: 8, reorderLevel: 3, zoneCode: 'A5' },
  { sku: 'UAT-CL-008', name: 'Coolant 4L (UAT)', priceHalalas: 5500, onHand: 18, reorderLevel: 6, zoneCode: null },
] as const

/** The warehouse bays, as the demo seed and the app's own fixture name them —
 *  a property of a workshop floor, not of any person. Zone A5 is the
 *  "Receiving" bay Golden Path 7 receives stock into. */
const WAREHOUSE_ZONES = [
  { code: 'A1', name: 'Main Floor', nameAr: 'الصالة الرئيسية', kind: 'storage', capacityUnits: 500 },
  { code: 'A2', name: 'Mezzanine', nameAr: 'الميزانين', kind: 'storage', capacityUnits: 200 },
  { code: 'A3', name: 'Cold Storage', nameAr: 'التخزين المبرد', kind: 'cold', capacityUnits: 80 },
  { code: 'A4', name: 'Hazmat', nameAr: 'المواد الخطرة', kind: 'hazmat', capacityUnits: 50 },
  { code: 'A5', name: 'Receiving', nameAr: 'الاستلام', kind: 'receiving', capacityUnits: 150 },
  { code: 'A6', name: 'Shipping', nameAr: 'الشحن', kind: 'shipping', capacityUnits: 120 },
] as const

/** How many synthetic customers (each with one vehicle) the tenant gets. */
export const UAT_CUSTOMER_COUNT = 12

/** The job cards, one per workshop stage a script starts from. Index into the
 *  customer list; the technician-assigned ones are what the technician portal
 *  and the QC segregation-of-duties step need. */
const JOB_DEFS = [
  { customer: 0, stage: 'repair', status: 'in_progress', service: 'maintenance', assigned: true, complaint: 'Scheduled 40,000 km service.' },
  { customer: 1, stage: 'qc', status: 'in_progress', service: 'repair', assigned: true, complaint: 'Front brakes squeal when stopping.' },
  { customer: 2, stage: 'estimate', status: 'in_progress', service: 'repair', assigned: false, complaint: 'Battery warning light on start-up.' },
  { customer: 3, stage: 'checkin', status: 'pending', service: 'oil_change', assigned: false, complaint: 'Oil change and general check.' },
  { customer: 4, stage: 'inspection', status: 'in_progress', service: 'diagnostic', assigned: false, complaint: 'Engine light on, rough idle.' },
  /* Through QC (passed by the QC login, never by the technician who did the
   * work) and waiting at delivery: a completed service, which is what the
   * feedback form needs before it will take a rating. */
  { customer: 10, stage: 'delivery', status: 'completed', service: 'oil_change', assigned: true, complaint: 'Oil change.' },
] as const

/** Mulberry32 — a tiny, well-known 32-bit PRNG. Deterministic per seed, which
 *  is all this needs; nothing here is security-sensitive. */
function prng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffled<T>(items: readonly T[], rand: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

export interface UatCustomerPlan {
  name: string
  nameAr: string
  phone: string
  email: string
  plate: string
  vehicle: { brand: string; make: string; series: string; year: number; makeModel: string; mileageKm: number }
}

export interface UatPlan {
  seed: number
  customers: UatCustomerPlan[]
  jobCodes: string[]
}

/** Everything the seed decides, as plain data — a pure function of the seed,
 *  so determinism can be tested without a database. */
export function planUatDataset(seed: number): UatPlan {
  if (!Number.isSafeInteger(seed) || seed < 0) throw new UatRefusal(`--seed must be a non-negative integer, got ${seed}.`)
  const rand = prng(seed)
  const firsts = shuffled(FIRST_NAMES, rand)
  const families = shuffled(FAMILY_NAMES, rand)
  /* Offsets keep two seeds' phones and plates apart while staying inside the
   * fake ranges: phones +966 50 000 0000–0999, plates UAT 1000–9999. */
  const phoneBase = Math.floor(rand() * (1000 - UAT_CUSTOMER_COUNT))
  const plateBase = 1000 + Math.floor(rand() * (9000 - UAT_CUSTOMER_COUNT))
  const customers: UatCustomerPlan[] = []
  for (let i = 0; i < UAT_CUSTOMER_COUNT; i++) {
    const first = firsts[i % firsts.length]!
    const family = families[i % families.length]!
    const model = VEHICLE_MODELS[Math.floor(rand() * VEHICLE_MODELS.length)]!
    const year = 2016 + Math.floor(rand() * 9)
    const plateNumber = plateBase + i
    customers.push({
      name: `${first.en} ${family.en}`,
      nameAr: `${first.ar} ${family.ar}`,
      phone: `+966 50 000 ${String(phoneBase + i).padStart(4, '0')}`,
      email: `customer${String(i + 1).padStart(2, '0')}@example.test`,
      plate: `UAT ${plateNumber}`,
      vehicle: {
        brand: model.brand,
        make: model.make,
        series: model.series,
        year,
        makeModel: `${model.make} ${model.series} ${year}`,
        mileageKm: 10_000 + Math.floor(rand() * 140_000),
      },
    })
  }
  const jobCodes: string[] = []
  while (jobCodes.length < JOB_DEFS.length) {
    /* Eight hex characters — the legacy job-card code shape (cards opened
     * before the JC-0001 sequence, M6/B4), still valid on existing rows. */
    const code = Math.floor(rand() * 0xffffffff).toString(16).toUpperCase().padStart(8, '0')
    if (!jobCodes.includes(code)) jobCodes.push(code)
  }
  return { seed, customers, jobCodes }
}

export interface UatTenantOptions {
  slug?: string
  seed?: number
  /** The shared UAT password. Required; never logged. */
  password: string | undefined
  orgName?: string
  authConfig?: AuthConfig
  /** "Today", for appointment dates. Injectable so a test can pin it. */
  now?: Date
}

export interface UatTenantResult {
  orgId: string
  branchId: string
  slug: string
  seed: number
  users: { role: UatRole; email: string; id: string }[]
  /** Rows written per table — deterministic for a given seed. */
  counts: Record<string, number>
  /** Every id written, per table, so a test can prove where each one landed. */
  created: Record<string, string[]>
  /** The records the UAT scripts start from, by the codes a tester types —
   *  printed by the CLI so the coordinator can fill the scripts' data tables
   *  for a seed other than the default. All synthetic. */
  keyRecords: {
    jobs: { code: string; stage: string; customer: string; plate: string }[]
    estimates: { code: string; status: string; jobCode: string }[]
    purchaseOrder: string
    requisition: string
    portalCustomer: string
  }
}

const SLUG_SHAPE = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/

/** Refuses production unless both switches are on. Pure, so it is testable. */
export function assertUatEnvironmentAllowed(env: NodeJS.ProcessEnv, argv: readonly string[]): void {
  if (env.NODE_ENV !== 'production') return
  const flag = argv.includes('--allow-production')
  const envSwitch = env.UAT_ALLOW_PRODUCTION === 'yes'
  if (flag && envSwitch) return
  throw new UatRefusal(
    'uat-tenant refuses to run with NODE_ENV=production. It creates logins that share one ' +
      'password, for a pilot workshop to test with — intended for a staging host. If you really ' +
      'mean a production host, pass --allow-production AND set UAT_ALLOW_PRODUCTION=yes.',
  )
}

/** Refuses a missing or weak password. Never echoes the value. */
export function assertUatPassword(password: string | undefined): asserts password is string {
  if (!password) {
    throw new UatRefusal('UAT_PASSWORD is not set. Set it in the environment (never on the command line, where it lands in shell history).')
  }
  const failure = checkPasswordPolicy(password)
  if (failure) throw new UatRefusal(`UAT_PASSWORD fails the password policy: ${failure.message}`)
}

/** Creates the UAT tenant. See the file header for what, and why this way. */
export async function generateUatTenant(db: Database, options: UatTenantOptions): Promise<UatTenantResult> {
  const slug = (options.slug ?? DEFAULT_UAT_SLUG).trim().toLowerCase()
  if (!SLUG_SHAPE.test(slug)) {
    throw new UatRefusal(`"${slug}" is not a usable slug: lower-case letters, digits and dashes, at most 80 characters.`)
  }
  const seed = options.seed ?? 1
  assertUatPassword(options.password)
  const plan = planUatDataset(seed)
  const authConfig = options.authConfig ?? loadAuthConfig()
  const passwordHash = await hashPassword(options.password, authConfig)
  const now = options.now ?? new Date()

  const orgId = ulid()
  const branchId = ulid()
  const users = UAT_ROLES.map((u) => ({ ...u, id: ulid(), email: uatEmail(u.role, slug) }))
  const owner = users.find((u) => u.role === 'owner')!
  const created: Record<string, string[]> = {}
  const keyRecords: UatTenantResult['keyRecords'] = { jobs: [], estimates: [], purchaseOrder: '', requisition: '', portalCustomer: plan.customers[0]!.name }
  const track = (table: string, ids: string[]) => {
    created[table] = [...(created[table] ?? []), ...ids]
  }

  await db.transaction(async (raw) => {
    const tx = raw as Tx

    /* ---- Authentication plane: the checks and the three rows that have no
     *      tenant to run in yet, exactly like POST /auth/register. */
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)

    const [taken] = await tx
      .select({ id: s.organizations.id })
      .from(s.organizations)
      .where(eq(s.organizations.slug, slug))
      .limit(1)
    if (taken) {
      throw new UatRefusal(
        `An organization with slug "${slug}" already exists. The generator never deletes or replaces ` +
          `a tenant (UAT evidence lives in it). Pick a new slug, e.g. --slug ${slug}-2.`,
      )
    }
    const clashes = await tx
      .select({ email: s.users.email })
      .from(s.users)
      .where(and(inArray(s.users.email, users.map((u) => u.email)), isNull(s.users.deletedAt)))
    if (clashes.length > 0) {
      throw new UatRefusal(
        `${clashes.length} UAT login address(es) already exist on this host (${clashes.map((c) => c.email).join(', ')}). ` +
          `An address in two tenants cannot sign in from the login screen. Pick a new slug, e.g. --slug ${slug}-2.`,
      )
    }

    await tx.insert(s.organizations).values({
      id: orgId,
      name: options.orgName ?? 'UAT Pilot Workshop (synthetic data)',
      nameAr: 'ورشة تجريبية لاختبار القبول (بيانات وهمية)',
      slug,
      kind: 'garage',
      plan: 'starter',
      status: 'active',
      /* Issuing an invoice refuses an organization with no VAT number
       * (routes/invoices.ts). A ZATCA-shaped 15-digit number, starting and
       * ending with 3, from an obviously synthetic block — never a real
       * registration. */
      vatNumber: '399999999900003',
    })
    track('organizations', [orgId])
    await tx.insert(s.branches).values({
      id: branchId,
      orgId,
      branchId,
      name: 'UAT Main Branch',
      nameAr: 'الفرع الرئيسي لاختبار القبول',
      city: 'Riyadh',
      isMain: true,
      /* The public garage directory lists only branches carrying a pin, so the
       * pilot garage is findable by REG-03 ("find a garage") only with one. */
      latMicro: 24_713_600,
      lngMicro: 46_675_300,
      createdBy: owner.id,
      updatedBy: owner.id,
    })
    track('branches', [branchId])
    await tx.insert(s.users).values(
      users.map((u) => ({
        id: u.id,
        orgId,
        branchId,
        email: u.email,
        name: u.name,
        nameAr: u.nameAr,
        role: u.role,
        passwordHash,
        status: 'active',
        createdBy: owner.id,
        updatedBy: owner.id,
      })),
    )
    track('users', users.map((u) => u.id))

    /* ---- From here on: the new tenant's own context. RLS now refuses any
     *      row whose org_id is not `orgId`. */
    const principal: Principal = { userId: owner.id, orgId, branchId: null, role: 'owner', scope: 'all', name: 'uat-tenant' }
    await applyTenantContext(tx, principal)

    const stamp = { orgId, createdBy: owner.id, updatedBy: owner.id }
    const row = <V extends object>(values: V, branch: string | null = branchId) => ({ id: ulid(), ...stamp, branchId: branch, ...values })

    /* Services — the same eight a garage registered through the app opens with. */
    const serviceRows = defaultServicesFor('garage').map((svc) => row({ icon: svc.icon, label: svc.label }, null))
    await tx.insert(s.services).values(serviceRows)
    track('services', serviceRows.map((r) => r.id))

    /* The core chart of accounts — codes, names and types from the app's own
     * chart, every balance zero: a new set of books has no history, and only
     * postings move a balance. Without 1000/1100/2100/4000 the first invoice
     * a tester issues would fail to post. Org-level (branch NULL), per 0034. */
    const coaRows = T.ACCOUNTS_COA.map((a) =>
      row({ code: a.code, name: a.name, type: a.type, ...seedAccountType(a.code, a.type), balanceHalalas: 0, childrenCount: 0 }, null),
    )
    await tx.insert(s.chartOfAccounts).values(coaRows)
    track('chartOfAccounts', coaRows.map((r) => r.id))

    const zoneRows = WAREHOUSE_ZONES.map((z) => row({ ...z }))
    await tx.insert(s.warehouseZones).values(zoneRows)
    track('warehouseZones', zoneRows.map((r) => r.id))

    const partRows = PART_DEFS.map((p) =>
      row({ ...p, costHalalas: Math.round(p.priceHalalas * 0.65) }),
    )
    await tx.insert(s.parts).values(partRows)
    track('parts', partRows.map((r) => r.id))

    const customerRows = plan.customers.map((c) =>
      row({ name: c.name, phone: c.phone, email: c.email, type: 'individual', vehicleCount: 1, notes: 'Synthetic UAT customer.' }),
    )
    await tx.insert(s.customers).values(customerRows)
    track('customers', customerRows.map((r) => r.id))

    const vehicleRows = plan.customers.map((c, i) =>
      row({
        plate: c.plate,
        makeModel: c.vehicle.makeModel,
        vehicleBrand: c.vehicle.brand,
        vehicleSeries: c.vehicle.series,
        vehicleYear: c.vehicle.year,
        customerId: customerRows[i]!.id,
        ownerName: c.name,
        mileageKm: c.vehicle.mileageKm,
        status: 'active',
      }),
    )
    await tx.insert(s.vehicles).values(vehicleRows)
    track('vehicles', vehicleRows.map((r) => r.id))

    /* Technicians: the UAT technician login's own row (the mapping the `own`
     * scope resolves `assigned_tech_id` through, F-015) plus two colleagues. */
    const techUser = users.find((u) => u.role === 'technician')!
    const techRows = [
      row({ name: techUser.name, specialty: 'General Service', activeJobs: 3, userId: techUser.id }),
      row({ name: 'UAT Technician Two', specialty: 'Electrical', activeJobs: 0 }),
      row({ name: 'UAT Technician Three', specialty: 'Brakes & Suspension', activeJobs: 0 }),
    ]
    await tx.insert(s.technicians).values(techRows)
    track('technicians', techRows.map((r) => r.id))

    const qcUser = users.find((u) => u.role === 'qc')!
    const jobRows = JOB_DEFS.map((j, index) => {
      const c = plan.customers[j.customer]!
      return row({
        code: plan.jobCodes[index]!,
        customerId: customerRows[j.customer]!.id,
        customerName: c.name,
        vehicleId: vehicleRows[j.customer]!.id,
        vehicleLabel: c.vehicle.makeModel,
        vehicleBrand: c.vehicle.brand,
        vehicleSeries: c.vehicle.series,
        vehicleYear: c.vehicle.year,
        odometerKm: c.vehicle.mileageKm,
        service: j.service,
        status: j.status,
        stage: j.stage,
        priority: 'medium',
        assignedTechId: j.assigned ? techRows[0]!.id : null,
        complaint: j.complaint,
        qcPassedBy: j.stage === 'delivery' ? qcUser.id : null,
      })
    })
    await tx.insert(s.jobCards).values(jobRows)
    track('jobCards', jobRows.map((r) => r.id))
    keyRecords.jobs = JOB_DEFS.map((j, index) => ({
      code: jobRows[index]!.code,
      stage: j.stage,
      customer: plan.customers[j.customer]!.name,
      plate: plan.customers[j.customer]!.plate,
    }))

    /* Estimates: a draft on the estimate-stage card (Golden Paths 1 and 5
     * approve it) and the approved one the repair-stage card was released by.
     * Totals are the server's own arithmetic (`computeInvoiceTotals`), never a
     * client sum. */
    const estimateDefs = [
      {
        job: 2,
        status: 'draft',
        lines: [
          { description: 'Battery 70Ah (UAT)', descriptionAr: 'بطارية 70 أمبير (اختبار)', kind: 'part', qty: 1, unitPriceHalalas: 42000, partSku: 'UAT-BT-007' },
          { description: 'Battery and charging system test', descriptionAr: 'فحص البطارية ونظام الشحن', kind: 'labour', qty: 1, unitPriceHalalas: 15000, partSku: null },
        ],
      },
      {
        job: 0,
        status: 'approved',
        lines: [
          { description: 'Engine Oil 5W-30 4L (UAT)', descriptionAr: 'زيت محرك 5W-30 سعة 4 لتر (اختبار)', kind: 'part', qty: 1, unitPriceHalalas: 16500, partSku: 'UAT-EO-005' },
          { description: 'Oil Filter (UAT)', descriptionAr: 'فلتر زيت (اختبار)', kind: 'part', qty: 1, unitPriceHalalas: 4500, partSku: 'UAT-OF-001' },
          { description: '40,000 km service labour', descriptionAr: 'أجور صيانة 40,000 كم', kind: 'labour', qty: 2, unitPriceHalalas: 15000, partSku: null },
        ],
      },
    ] as const
    const advisor = users.find((u) => u.role === 'advisor')!
    const manager = users.find((u) => u.role === 'manager')!
    const estimateIds: string[] = []
    const estimateLineIds: string[] = []
    for (const def of estimateDefs) {
      const job = jobRows[def.job]!
      const totals = computeInvoiceTotals(def.lines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })))
      const estimate = row({
        code: await nextDocumentCode(tx, 'EST', { yearly: false }),
        jobCardId: job.id,
        customerId: job.customerId,
        customerName: job.customerName,
        vehicleId: job.vehicleId,
        vehicleLabel: job.vehicleLabel,
        ...totals,
        status: def.status,
        submittedBy: advisor.id,
        /* Approved by someone other than the raiser, as the SOD rule needs. */
        approvedBy: def.status === 'approved' ? manager.id : null,
        approvedAt: def.status === 'approved' ? now : null,
        validUntil: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000),
      })
      await tx.insert(s.estimates).values(estimate)
      estimateIds.push(estimate.id)
      keyRecords.estimates.push({ code: estimate.code, status: def.status, jobCode: job.code })
      const lineRows = def.lines.map((l, sort) => row({ estimateId: estimate.id, sort, ...l }))
      await tx.insert(s.estimateLines).values(lineRows)
      estimateLineIds.push(...lineRows.map((r) => r.id))
    }
    track('estimates', estimateIds)
    track('estimateLines', estimateLineIds)

    /* Two canned jobs, so the estimate screen's "Apply a Canned Job" has a
     * package to apply. Price is the sum of the lines, in halalas. */
    const cannedDefs = [
      {
        name: 'UAT Oil Service Package',
        nameAr: 'باقة تغيير الزيت (اختبار)',
        category: 'Maintenance',
        lines: [
          { description: 'Engine Oil 5W-30 4L (UAT)', kind: 'part', qty: 1, unitPriceHalalas: 16500, partSku: 'UAT-EO-005' },
          { description: 'Oil Filter (UAT)', kind: 'part', qty: 1, unitPriceHalalas: 4500, partSku: 'UAT-OF-001' },
          { description: 'Oil change labour', kind: 'labour', qty: 1, unitPriceHalalas: 10000, partSku: null },
        ],
      },
      {
        name: 'UAT Front Brake Package',
        nameAr: 'باقة الفرامل الأمامية (اختبار)',
        category: 'Brakes',
        lines: [
          { description: 'Brake Pads Front (UAT)', kind: 'part', qty: 1, unitPriceHalalas: 22000, partSku: 'UAT-BP-002' },
          { description: 'Brake pad replacement labour', kind: 'labour', qty: 1, unitPriceHalalas: 20000, partSku: null },
        ],
      },
    ] as const
    const cannedIds: string[] = []
    const cannedLineIds: string[] = []
    for (const def of cannedDefs) {
      const canned = row(
        {
          name: def.name,
          nameAr: def.nameAr,
          category: def.category,
          active: true,
          priceHalalas: def.lines.reduce((sum, l) => sum + l.qty * l.unitPriceHalalas, 0),
          lineCount: def.lines.length,
        },
        null,
      )
      await tx.insert(s.cannedJobs).values(canned)
      cannedIds.push(canned.id)
      const lineRows = def.lines.map((l, sort) => row({ cannedJobId: canned.id, sort, ...l }, null))
      await tx.insert(s.cannedJobLines).values(lineRows)
      cannedLineIds.push(...lineRows.map((r) => r.id))
    }
    track('cannedJobs', cannedIds)
    track('cannedJobLines', cannedLineIds)

    /* Two appointments tomorrow, so the booking and schedule screens have a
     * day with something on it and free slots around it. "Tomorrow" is the
     * workshop's tomorrow, in Riyadh (UTC+3, no DST), not UTC's: between 21:00
     * and 24:00 UTC the Riyadh calendar date is already the next day, so a
     * UTC-derived date lands these on Riyadh's *today* and UAT-20's "tomorrow"
     * schedule finds nothing. Add the +3h offset before taking the date. */
    const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000
    const tomorrow = new Date(now.getTime() + RIYADH_OFFSET_MS + 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const appointmentRows = [
      { customer: 5, time: '09:00', start: 9 * 60, bay: 'Bay 1', service: 'Oil Change' },
      { customer: 6, time: '11:00', start: 11 * 60, bay: 'Bay 2', service: 'AC Service' },
    ].map((a) => {
      const c = plan.customers[a.customer]!
      return row({
        scheduledDate: tomorrow,
        timeLabel: a.time,
        startMinute: a.start,
        durationMins: 60,
        customerId: customerRows[a.customer]!.id,
        customerName: c.name,
        vehicleId: vehicleRows[a.customer]!.id,
        vehicleLabel: c.vehicle.makeModel,
        vehicleBrand: c.vehicle.brand,
        vehicleSeries: c.vehicle.series,
        vehicleYear: c.vehicle.year,
        plate: c.plate,
        serviceLabel: a.service,
        bay: a.bay,
        technicianId: techRows[1]!.id,
        technicianName: techRows[1]!.name,
        status: 'awaiting',
      })
    })
    await tx.insert(s.appointments).values(appointmentRows)
    track('appointments', appointmentRows.map((r) => r.id))

    /* Procurement: two suppliers (the first is the supplier login's own
     * record), one submitted requisition for the low brake pads, and one
     * approved purchase order with nothing received yet (`approved` is what the
     * routes leave an order in before its first receipt; no route writes `sent`) — what Golden Path 7
     * receives against. Codes from the org's own counters. */
    const supplierRows = [
      row({
        code: 'SUP-0001',
        name: 'UAT Parts Trading (synthetic)',
        nameAr: 'تجارة قطع اختبار القبول (وهمية)',
        contactName: 'UAT Supplier Contact',
        contactPhone: '+966 50 000 0999',
        contactEmail: 'sales@supplier.example.test',
        status: 'active',
      }),
      row({
        code: 'SUP-0002',
        name: 'UAT Spares Co. (synthetic)',
        nameAr: 'شركة قطع اختبار القبول (وهمية)',
        contactName: 'UAT Spares Contact',
        contactPhone: '+966 50 000 0998',
        contactEmail: 'orders@spares.example.test',
        status: 'active',
      }),
    ]
    await tx.insert(s.suppliers).values(supplierRows)
    track('suppliers', supplierRows.map((r) => r.id))

    const procurementUser = users.find((u) => u.role === 'procurement')!
    const reqLines = [
      { partSku: 'UAT-BP-002', description: 'Brake Pads Front (UAT)', qty: 20, estUnitPriceHalalas: 14000 },
    ]
    const requisition = row({
      code: await nextDocumentCode(tx, 'REQ', { yearly: false }),
      requesterName: 'UAT Storekeeper',
      department: 'Workshop',
      priority: 'high',
      status: 'submitted',
      neededBy: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      estimatedTotalHalalas: requisitionEstimatedTotalHalalas(reqLines),
      notes: 'Front brake pads below reorder level (synthetic).',
      submittedBy: procurementUser.id,
    })
    await tx.insert(s.requisitions).values(requisition)
    keyRecords.requisition = requisition.code
    track('requisitions', [requisition.id])
    const reqLineRows = reqLines.map((l, sort) => row({ requisitionId: requisition.id, sort, ...l }))
    await tx.insert(s.requisitionLines).values(reqLineRows)
    track('requisitionLines', reqLineRows.map((r) => r.id))

    const poLines = [
      { partSku: 'UAT-OF-001', description: 'Oil Filter (UAT)', qty: 30, unitPriceHalalas: 2900, receivedQty: 0 },
      { partSku: 'UAT-AF-003', description: 'Air Filter (UAT)', qty: 10, unitPriceHalalas: 3900, receivedQty: 0 },
    ]
    const poTotals = purchaseOrderTotals(poLines)
    const purchaseOrder = row({
      code: await nextDocumentCode(tx, 'PO', { yearly: false }),
      supplierId: supplierRows[0]!.id,
      supplierName: supplierRows[0]!.name,
      status: 'approved',
      ...poTotals,
      notes: 'Synthetic UAT order — receive against this in Golden Path 7.',
      orderedAt: now,
      expectedAt: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
      submittedBy: procurementUser.id,
      approvedBy: owner.id,
      approvedAt: now,
    })
    await tx.insert(s.purchaseOrders).values(purchaseOrder)
    keyRecords.purchaseOrder = purchaseOrder.code
    track('purchaseOrders', [purchaseOrder.id])
    const poLineRows = poLines.map((l, sort) => row({ purchaseOrderId: purchaseOrder.id, sort, ...l }))
    await tx.insert(s.purchaseOrderLines).values(poLineRows)
    track('purchaseOrderLines', poLineRows.map((r) => r.id))

    /* CRM: three leads across the pipeline. */
    const leadRows = [
      { idx: 7, company: 'UAT Fleet Services (synthetic)', valueHalalas: 4_500_000, source: 'Website', stage: 'new', score: 72 },
      { idx: 8, company: 'UAT Logistics (synthetic)', valueHalalas: 9_000_000, source: 'Referral', stage: 'qualified', score: 85 },
      { idx: 9, company: null, valueHalalas: 350_000, source: 'Walk-in', stage: 'proposal', score: 60 },
    ].map((l) =>
      row({
        name: plan.customers[l.idx]!.name,
        company: l.company,
        valueHalalas: l.valueHalalas,
        source: l.source,
        stage: l.stage,
        leadDate: now.toISOString().slice(0, 10),
        score: l.score,
      }),
    )
    await tx.insert(s.leads).values(leadRows)
    track('leads', leadRows.map((r) => r.id))

    /* One fleet contract, value in halalas (SAR 5,000 per vehicle a year, the
     * demo seed's own rule). */
    const fleetRows = [
      row({
        name: 'UAT Fleet Services (synthetic)',
        vehicleCount: 4,
        activeCount: 3,
        contractStatus: 'active',
        contractType: 'standard',
        contractValueHalalas: 4 * 500_000,
        contractStartDate: `${now.getUTCFullYear()}-01-01`,
        contractEndDate: `${now.getUTCFullYear()}-12-31`,
        renewalDate: `${now.getUTCFullYear()}-12-01`,
        contactName: 'UAT Fleet Contact',
        contactPhone: '+966 50 000 0997',
        contactEmail: 'fleet@fleet.example.test',
      }),
    ]
    await tx.insert(s.fleets).values(fleetRows)
    track('fleets', fleetRows.map((r) => r.id))

    /* One synthetic comprehensive policy on the portal customer's vehicle, so
     * Golden Path 11 can file a claim against something (filing needs a
     * policy). The insurer name is obviously fictitious. */
    const policyRows = [
      row({
        policyNumber: 'UAT-POL-0001',
        insurer: 'UAT Insurance Co. (synthetic)',
        customerId: customerRows[0]!.id,
        holderName: plan.customers[0]!.name,
        vehicleId: vehicleRows[0]!.id,
        vehicleLabel: plan.customers[0]!.vehicle.makeModel,
        type: 'comprehensive',
        premiumHalalas: 250_000,
        coverageHalalas: 8_000_000,
        startDate: `${now.getUTCFullYear()}-01-01`,
        endDate: `${now.getUTCFullYear()}-12-31`,
        status: 'active',
      }),
    ]
    await tx.insert(s.insurancePolicies).values(policyRows)
    track('insurancePolicies', policyRows.map((r) => r.id))

    /* HR: three departments and four staff records; the technician login is
     * linked to its employee row, which is what its own time clock reads. */
    const deptRows = [
      { name: 'Workshop', costCenter: 'CC-100', icon: 'Wrench' },
      { name: 'Front Office', costCenter: 'CC-200', icon: 'Users' },
      { name: 'Finance', costCenter: 'CC-300', icon: 'Wallet' },
    ].map((d) => row({ ...d, headcount: 0, branchLabel: 'UAT Main Branch' }))
    await tx.insert(s.departments).values(deptRows)
    track('departments', deptRows.map((r) => r.id))
    const employeeRows = [
      { n: 'UAT-EMP-0001', name: techUser.name, nameAr: techUser.nameAr, title: 'Technician', dept: 0, salary: 600_000, userId: techUser.id },
      { n: 'UAT-EMP-0002', name: 'UAT Technician Two', nameAr: 'الفني الثاني لاختبار القبول', title: 'Technician', dept: 0, salary: 550_000, userId: null },
      { n: 'UAT-EMP-0003', name: 'UAT Service Advisor', nameAr: 'مستشار خدمة اختبار القبول', title: 'Service Advisor', dept: 1, salary: 700_000, userId: advisor.id },
      { n: 'UAT-EMP-0004', name: 'UAT Accountant', nameAr: 'محاسب اختبار القبول', title: 'Accountant', dept: 2, salary: 800_000, userId: users.find((u) => u.role === 'accountant')!.id },
    ].map((e) =>
      row({
        employeeNumber: e.n,
        name: e.name,
        nameAr: e.nameAr,
        title: e.title,
        departmentId: deptRows[e.dept]!.id,
        hireDate: `${now.getUTCFullYear() - 1}-03-01`,
        status: 'active',
        salaryHalalas: e.salary,
        userId: e.userId,
      }),
    )
    await tx.insert(s.employees).values(employeeRows)
    track('employees', employeeRows.map((r) => r.id))

    /* A small training catalogue — course titles, not people — so the
     * training screen in Golden Path 14 has something to enrol staff on. */
    const courseRows = [
      { code: 'TRN-0001', title: 'Workplace Safety Essentials', titleAr: 'أساسيات السلامة في مكان العمل', category: 'safety', durationMinutes: 240 },
      { code: 'TRN-0002', title: 'Customer Communication Skills', titleAr: 'مهارات التواصل مع العملاء', category: 'customer_service', durationMinutes: 180 },
      { code: 'TRN-0003', title: 'Electrical Systems Overview', titleAr: 'نظرة عامة على الأنظمة الكهربائية', category: 'technical', durationMinutes: 360 },
    ].map((c) => row({ ...c, status: 'active', publishedAt: now }))
    await tx.insert(s.trainingCourses).values(courseRows)
    track('trainingCourses', courseRows.map((r) => r.id))

    /* ---- Portal links, written after the rows they point at exist. Still
     *      under the tenant context: `users` carries p_tenant, so an update
     *      here cannot reach another organization's user either. */
    const portalCustomer = users.find((u) => u.role === 'customer')!
    await tx.update(s.users).set({ customerId: customerRows[0]!.id }).where(eq(s.users.id, portalCustomer.id))
    const supplierUser = users.find((u) => u.role === 'supplier')!
    await tx.update(s.users).set({ supplierId: supplierRows[0]!.id }).where(eq(s.users.id, supplierUser.id))

    const auditId = ulid()
    await tx.insert(s.auditLog).values({
      id: auditId,
      orgId,
      branchId,
      actorId: owner.id,
      actorRole: 'owner',
      action: 'seed',
      entity: 'organization',
      entityId: orgId,
      after: { source: 'server/scripts/uat-tenant.ts', seed, synthetic: true },
      source: 'seed',
    })
    track('auditLog', [auditId])
  })

  const counts = Object.fromEntries(Object.entries(created).map(([table, ids]) => [table, ids.length]))
  return {
    orgId,
    branchId,
    slug,
    seed,
    users: users.map((u) => ({ role: u.role, email: u.email, id: u.id })),
    counts,
    created,
    keyRecords,
  }
}

/** `--slug x --seed 3` → `{ slug: 'x', seed: 3 }`. Unknown flags are refused,
 *  so a typo cannot silently fall back to the default slug. */
export function parseUatArgs(argv: readonly string[]): { slug: string; seed: number } {
  let slug = DEFAULT_UAT_SLUG
  let seed = 1
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!
    if (arg === '--slug') slug = argv[++i] ?? ''
    else if (arg.startsWith('--slug=')) slug = arg.slice('--slug='.length)
    else if (arg === '--seed') seed = Number(argv[++i])
    else if (arg.startsWith('--seed=')) seed = Number(arg.slice('--seed='.length))
    else if (arg === '--allow-production') continue
    else if (arg === '--replace') {
      throw new UatRefusal('--replace is not supported: the generator never deletes or replaces a tenant. Pick a new --slug instead.')
    } else throw new UatRefusal(`Unknown argument "${arg}". Usage: uat-tenant [--slug <slug>] [--seed <int>] [--allow-production]`)
  }
  return { slug, seed }
}

async function main(): Promise<void> {
  loadDotEnvFile()
  const argv = process.argv.slice(2)
  assertUatEnvironmentAllowed(process.env, argv)
  const { slug, seed } = parseUatArgs(argv)
  assertUatPassword(process.env.UAT_PASSWORD)
  const config = loadEnv()
  const handle = createDb(config.DATABASE_ADMIN_URL ?? config.DATABASE_URL, 1)
  try {
    const result = await generateUatTenant(handle.db, { slug, seed, password: process.env.UAT_PASSWORD })
    const lines = [
      `UAT tenant created: slug "${result.slug}", seed ${result.seed}, organization ${result.orgId}`,
      '',
      'Logins (password: the UAT_PASSWORD you set — not printed):',
      ...result.users.map((u) => `  ${u.role.padEnd(12)} ${u.email}`),
      '',
      'Records the UAT scripts start from (synthetic):',
      ...result.keyRecords.jobs.map((j) => `  job card ${j.code}  stage ${j.stage.padEnd(10)} ${j.customer} (${j.plate})`),
      ...result.keyRecords.estimates.map((e) => `  estimate ${e.code}  ${e.status.padEnd(8)} on job card ${e.jobCode}`),
      `  purchase order ${result.keyRecords.purchaseOrder} (approved, nothing received)`,
      `  requisition ${result.keyRecords.requisition} (submitted)`,
      `  portal customer: ${result.keyRecords.portalCustomer}`,
      '',
      'Rows written:',
      ...Object.entries(result.counts).map(([table, n]) => `  ${table.padEnd(20)} ${n}`),
      '',
      'Next: hand the addresses and the password to the UAT coordinator, then follow',
      'docs/27_TESTING_VALIDATION/UAT/README.md.',
    ]
    process.stdout.write(`${lines.join('\n')}\n`)
  } finally {
    await handle.close()
  }
}

const isEntry = process.argv[1]?.endsWith('uat-tenant.ts')
if (isEntry) {
  main().catch((error: unknown) => {
    if (error instanceof UatRefusal) {
      process.stderr.write(`uat-tenant: ${error.message}\n`)
    } else {
      process.stderr.write(`${(error as Error).stack ?? String(error)}\n`)
    }
    process.exit(1)
  })
}
