/** The proof that swapping the mock repository for the API is non-destructive.
 *
 *  Every collection is fetched from the running API and compared, field by
 *  field and row by row, with the fixture the app renders today. Money makes a
 *  full round trip on the way: `"SAR 1,840"` → 184000 halalas in a bigint
 *  column → `"SAR 1,840"`. If a single formatting decision drifts, a screen
 *  would render differently after the swap, and this fails instead.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import * as T from '../../app/src/data/generated/tables'
import { TECHNICIAN_FIXTURE, TRAINING_COURSE_FIXTURE, WAREHOUSE_ZONE_FIXTURE } from '../../app/src/data/repository/mock'
import { SEED_COHERENCE_EXTRAS } from '../scripts/seed'
import { COLLECTIONS } from '../src/registry'
import { WORKSHOP_OPS_COLLECTIONS } from '../src/registry/domains/workshop-ops'
import { startHarness, type Harness } from './harness'

/** Repository key → the fixture that key serves today. */
const FIXTURES: Record<string, readonly unknown[]> = {
  /** No branches fixture exists — the design bundle never listed them. The
   *  collection serves the seeded branch directory (SEED_COHERENCE_EXTRAS). */
  branches: [],
  vehicles: T.VEHICLES,
  /** No design fixture — the driver master record is new (MM-01). The roster
   *  is written by the workshop, one driver at a time, so the collection
   *  serves an empty set until one is added through `POST /drivers`. */
  drivers: [],
  /** No design fixture — the gate pass is new (MM-05). A pass is minted by its
   *  own bespoke route against a job card and spent once at the gate, so the
   *  collection serves an empty set until a car is released. */
  gatePasses: [],
  /** No design fixture — a signature on arrival is new (0199) and is written
   *  only with the check-in it belongs to. */
  arrivalSignoffs: [],
  /** No design fixture — the fuel log is new (MM-04) and a fill is a receipt:
   *  rows are born from the bespoke import/create writer the schema reserves
   *  for `routes/fuel-logs.ts`, never seeded, so the collection serves an
   *  empty set until a fill is recorded. */
  fuelLogs: [],
  invoices: T.INVOICES,
  invoiceLines: T.INVOICE_LINES,
  invoicePayments: T.INVOICE_PAYMENTS,
  jobs: T.JOBS,
  appointments: T.APPOINTMENTS,
  /** No design fixture — a recurring booking is new (MM-10), and nothing is
   *  seeded into it: a series is born from `POST /appointment-series`, and the
   *  bookings it makes are ordinary appointment rows, so the collection serves
   *  an empty set until a counter books one that repeats. */
  appointmentSeries: [],
  estimates: T.ESTIMATES,
  /** Without `last`, the design's words ("2 weeks ago"): the API sends the date
   *  of the last job card instead (0221), pinned in tests/customer-activity.test.ts.
   *  `vehicles` is likewise the cars the seed holds, not the design's figure. */
  customers: T.CUSTOMERS.map(({ last: _words, ...customer }) => ({
    ...customer,
    vehicles: T.VEHICLES.filter((vehicle) => vehicle.owner === customer.name).length,
  })),
  fleets: T.FLEETS,
  parts: T.PARTS,
  /** Warehouse zones (BLK-004) are the one new table with a real app-side
   *  fixture rather than an empty one: Golden Path 7 asserts a numeric
   *  per-zone utilisation in a build with no API, so the app ships the same six
   *  zones the seed inserts. Comparing against that fixture here is what keeps
   *  the two copies from drifting. */
  warehouseZones: WAREHOUSE_ZONE_FIXTURE,
  /** Training courses (BLK-004), the other table with a real app-side fixture:
   *  Golden Path 14 asserts a course title in a build with no API, so the app
   *  ships the same eight courses the seed inserts. Comparing against that
   *  fixture here is what keeps the two copies from drifting. */
  trainingCourses: TRAINING_COURSE_FIXTURE,
  /** No design fixture — the Workflow Builder's canvas documents (D-26) are
   *  new, and no screen reads the collection in a fixture build. The seed's
   *  two demo definitions are declared coherence extras, like `branches`. */
  workflowDefinitions: [],
  /** No enrolment fixture: an enrolment names an employee, and the app's
   *  `employees` fixture is empty by design, so every seeded enrolment is a
   *  declared coherence extra. */
  trainingEnrolments: [],
  /* The design's four, the people its appointment board also names, and a
   * workload counted from the job cards rather than typed (LIVE-D07). */
  technicians: TECHNICIAN_FIXTURE,
  services: T.SERVICES,
  /** The same eight whole (0204). The design gives them no time or price, and
   *  the seed makes none up. */
  serviceCatalog: T.SERVICES.map(([icon, label]) => ({ icon, label, labelAr: null, durationMins: null, priceHalalas: null })),
  leads: T.LEADS,
  opportunities: T.OPPORTUNITIES,
  campaigns: T.CAMPAIGNS,
  segments: T.SEGMENTS,
  crmTasks: T.CRM_TASKS,
  /** No feedback fixture exists — the capture form was write-only in the
   *  prototype. The collection serves the seeded feedback rows
   *  (SEED_COHERENCE_EXTRAS). */
  feedback: [],
  chartOfAccounts: T.ACCOUNTS_COA,
  /** Finance F1-01: no design fixture; groups are created by the accountant. */
  accountGroups: [],
  /** Finance F1-03: no design fixture; the seed opens the template journals
   *  (SEED_COHERENCE_EXTRAS). */
  accountJournals: [],
  /** Finance F1-05: no design fixture; the seed opens the template's payment
   *  terms, and every customer and supplier gets its partner from the sync
   *  triggers (SEED_COHERENCE_EXTRAS). */
  paymentTerms: [],
  /** Finance F1-06: no design fixture; the seed opens the template's taxes and
   *  VAT-return grids (SEED_COHERENCE_EXTRAS). */
  accountTaxes: [],
  taxGrids: [],
  partners: [],
  /** Finance F1-07: no design fixture; the seed opens the template's payment
   *  method lines (SEED_COHERENCE_EXTRAS). Payments start empty: each one is
   *  born from the Register Payment wizard or a counter route. */
  paymentMethodLines: [],
  accountPayments: [],
  journalEntries: T.JOURNAL_ENTRIES,
  expenses: T.EXPENSES_DATA,
  /** No design fixture for either — both report-source tables are new (F-028).
   *  The collections serve the seeded coherence rows (SEED_COHERENCE_EXTRAS). */
  bankStatements: [],
  savedReports: [],
  /** No design fixture for any financial-products table (vertical A). The
   *  collections serve the seeded coherence rows (SEED_COHERENCE_EXTRAS). */
  insurancePolicies: [],
  insuranceClaims: [],
  loanContracts: [],
  loanRepayments: [],
  /** ── NS7 insurance cases ── no design fixture; every row is a seed
   *  coherence extra or born from a bespoke route in
   *  `routes/insurance-incidents.ts`. The provider register is seeded with
   *  UNVERIFIED/BLOCKED entries only — no live integration is claimed. */
  insuranceIncidents: [],
  insuranceIncidentParties: [],
  insuranceCaseEvents: [],
  insuranceRepairAuthorizations: [],
  insuranceClaimSupplements: [],
  insuranceProviders: [],
  /* ── end NS7 ── */
  /** ── repair authorization workspace ── no design fixture; a case is opened
   *  at intake through `POST /repair-cases` and nothing is seeded, so all four
   *  collections serve an empty set until a workshop opens one. */
  repairCases: [],
  repairCaseLines: [],
  repairCasePhotos: [],
  repairCaseDecisions: [],
  /* ── end repair authorization ── */
  /** No design fixture for any HR table (vertical B). The collections serve the
   *  seeded coherence rows (SEED_COHERENCE_EXTRAS). */
  employees: [],
  payrollRuns: [],
  payrollLines: [],
  timesheets: [],
  leaveRequests: [],
  /** No design fixture for any procurement table (F-022) — the procurement
   *  server did not exist in the prototype. The collections serve the seeded
   *  coherence rows (SEED_COHERENCE_EXTRAS). */
  suppliers: [],
  requisitions: [],
  purchaseOrders: [],
  receipts: T.RECEIPTS,
  departments: T.DEPARTMENTS,
  aiAgents: T.AI_AGENTS,
  conversations: T.CONVERSATIONS,
  obdDevices: T.OBD_DEVICES,
  /** No design fixture — the device↔dtc readings link is new (F-029). Nothing
   *  is seeded into it, so the collection serves an empty set. */
  obdReadings: [],
  dtcCodes: T.DTC_CODES,
  oemTools: T.OEM_TOOLS,
  integrations: T.SYS_INTEGRATIONS,
  kbProcedures: T.KB_PROCEDURES,
  approvalLines: T.APPROVAL_LINES,
  diagStages: T.DIAG_STAGES,
  diagFindings: T.DIAG_FINDINGS,
  diagParts: T.DIAG_PARTS,
  diagLabour: T.DIAG_LABOUR,
  diagCopies: T.DIAG_COPIES,
  /** No design fixture — declined job tracking is new (Sprint 1, P0). Nothing
   *  is seeded into it; every row is born from `POST /estimates/:id/lines/
   *  :lineId/decline` or a whole-estimate `/reject`, so the collection serves
   *  an empty set until a test or a user declines something. */
  declinedJobs: [],
  /** No design fixture — DVHC inspection findings/media are new (Sprint 2,
   *  P0). Nothing is seeded into either; every row is born from
   *  `POST /job-cards/:id/inspection-findings` or the multipart upload route,
   *  so both collections serve an empty set until a test or a technician
   *  records one. */
  inspectionFindings: [],
  inspectionMedia: [],
  /** No design fixture — delivery sign-offs are new (Sprint 2, P0). Nothing
   *  is seeded; every row is born from the multipart
   *  `POST /job-cards/:id/delivery-signoff`, so the collection serves an
   *  empty set until a test or an advisor captures one. */
  deliverySignoffs: [],
  /** No design fixture — canned jobs are new (build-order item 5). Nothing is
   *  seeded; every row is born from `POST /canned-jobs`, so the collection
   *  serves an empty set until a test or an advisor creates a package. */
  cannedJobs: [],
  /** No design fixture — equipment warranties are new (BLK-004). The
   *  collection serves the seeded coherence rows (SEED_COHERENCE_EXTRAS). */
  equipmentWarranties: [],
  /** No design fixture — notifications are new (BLK-004). The collection
   *  serves the seeded coherence rows (SEED_COHERENCE_EXTRAS). */
  notifications: [],
  /** No design fixture — the parts network is new (BLK-004). Each collection
   *  serves the seeded coherence rows (SEED_COHERENCE_EXTRAS). */
  partsNetworkMembers: [],
  partsNetworkRequests: [],
  partsNetworkQuotations: [],
  partsNetworkOrders: [],
  /** No design fixture — dashboard widget preferences are new (BLK-004) and
   *  not seeded: every row is born from `PUT /dashboard-widgets/:widgetKey`,
   *  so the collection serves an empty set until an org customizes a
   *  widget. */
  dashboardWidgets: [],
  /** No design fixture, and — unlike every other entry above — no writer of any
   *  kind yet. `support_tickets` is a real tenant table under the same FORCE'd
   *  RLS policy as the rest, and BLK-013 gave it its first reader; nothing in
   *  this system opens a ticket, so the collection serves an empty set in every
   *  environment until a support flow exists. That is a gap in the product, not
   *  a property of this collection, and it is recorded here rather than papered
   *  over with a seeded row that no code path could have produced. Exercised
   *  with real rows, inserted directly, in tests/support-queue-summary.test.ts. */
  supportTickets: [],
  /** No design fixture — auto-reorder rules are new (BLK-013 wave 2, pack AB)
   *  and not seeded: a reorder point is a figure a person records against a
   *  part, so the collection serves an empty set until someone sets one.
   *  Exercised with real rows in tests/reorder-procurement.test.ts. */
  reorderRules: [],
  /** No design fixture — the compliance registers are new (BLK-013 wave 2,
   *  pack AF) and nothing is seeded into any of them: every row is a record a
   *  person makes (an obligation, a nonconformity, a waste consignment, an
   *  incident, a tool and its calibrations, a contract), and a seeded one would
   *  be an invented compliance history. Each collection serves an empty set
   *  until a test or a user records something. */
  complianceObligations: [],
  qualityNonconformities: [],
  wasteDisposals: [],
  safetyIncidents: [],
  calibrationEquipment: [],
  calibrationRecords: [],
  contracts: [],
  // ── BLK-013 wave 2 · pack AD ──
  /** No design fixture, and none seeded. Every row is born from a real write
   *  path: a VIN decode from `POST /vin/decode`, a tow operator/truck/request
   *  from the generic router (the request through `WRITERS.towRequests`, which
   *  stamps its code and clocks), a video from the multipart
   *  `POST /estimates/:id/videos`. A seeded row would be one no code path
   *  produced. Exercised end to end in tests/vin-decoder.test.ts,
   *  tests/towing.test.ts and tests/video-estimates.test.ts. */
  vinDecodes: [],
  towProviders: [],
  towTrucks: [],
  towRequests: [],
  estimateVideos: [],
  // ── BLK-013 wave 2 · pack AH2 ──
  /** No design fixture and nothing seeded, for any of the six: every row is
   *  born from a real write path — the generic create for templates, franchise
   *  units, tools and playbook entries; the multipart `POST /documents/upload`
   *  for documents; `POST /workshop-tools/:id/checkout|return` for the
   *  append-only checkout log. A seeded row would be a template nobody wrote or
   *  a checkout nobody made. Exercised with real rows in
   *  tests/admin-remainder.test.ts. */
  documentTemplates: [],
  documents: [],
  franchiseUnits: [],
  workshopTools: [],
  workshopToolCheckouts: [],
  /** No design fixture — a tool request is new (GL-10) and is born only from
   *  `POST /workshop-tool-requests`, so the collection serves an empty set
   *  until a technician asks for a tool. */
  workshopToolRequests: [],
  salesPlaybookEntries: [],
  // ── BLK-013 wave 2 · pack AC ──
  /** Workshop operations A. No design fixture for any of these, and no seeded
   *  rows: every one is born from a real write path — the generic router for
   *  bays, checklist templates, tyre sets, tyres, storage slots and loaner
   *  cars; the bespoke routes in `src/routes/workshop-ops/*` for photos,
   *  checklists, walkarounds, measurements, stays and loans. Seeding a bay or a
   *  loan here would be a row no workshop recorded. Exercised with real rows in
   *  tests/workshop-ops.test.ts. */
  serviceBays: [],
  workshopPhotos: [],
  checklistTemplates: [],
  vehicleChecklists: [],
  vehicleWalkarounds: [],
  tyreSets: [],
  tyres: [],
  tyreMeasurements: [],
  storageSlots: [],
  storedItems: [],
  loanerVehicles: [],
  loanerAgreements: [],
  /** GL-07: customer part warranties and supplier/OEM claims. No design
   *  fixture and nothing seeded: a part line is born from
   *  `POST /job-cards/:id/part-warranties` and a claim from
   *  `POST /part-warranties/:id/claims`, so both collections serve an empty
   *  set until a workshop fits a part. Exercised in
   *  tests/part-warranties.test.ts. */
  partWarranties: [],
  partWarrantyClaims: [],
  /** No design fixture — the odometer history is new (CC-04). Nothing is
   *  seeded: every row is born from a real capture — the job card's check-in,
   *  a digital walkaround, the delivery sign-off — so the collection serves
   *  an empty set until a reading is taken. Exercised with real rows in
   *  tests/odometer.test.ts. */
  odometerReadings: [],
  /* ── BLK-013 pack R: call center ── No design fixture and no seeded row:
   * every call log is born from an agent logging a call through the Agent
   * Console, so the collection is empty until someone does. A seeded call would
   * be exactly the invented caller the console used to show. Exercised with
   * real rows, written through the API, in tests/call-logs.test.ts. */
  callLogs: [],
  /* ── end pack R ── */
  /* ── BLK-013 pack S: accounts payable & refunds ──
   *  No design fixture and no seeded row: a supplier bill is born only from
   *  `POST /accounting/supplier-bills` (routes/payables.ts), so the collection
   *  starts empty. Exercised end to end in tests/supplier-bills.test.ts. */
  supplierBills: [],
  /* ── end pack S ── */
  /* Vehicle party roles (V5-05): no design fixture and no seeded row. The
   * owner backfill in 0090 fills the table from pre-existing vehicles, but the
   * test database is migrated before it is seeded, so the backfill sees no
   * vehicles and the collection starts empty; roles are added through the
   * Vehicle screen. Exercised with real rows in tests/vehicle-parties.test.ts. */
  vehicleParties: [],
  /* ── BLK-013 pack T: time & attendance ── */
  /** No design fixture, and deliberately not seeded: attendance nobody punched
   *  would be fabrication. Every row is born from `POST /time-clock/clock-in`
   *  (server clock only), so the collection serves an empty set until someone
   *  clocks in. Exercised end to end in tests/time-clock.test.ts. */
  timeClockEntries: [],
  /* ── end pack T ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  /** No app fixture for any of the three — a shift and a review name
   *  employees, and the app's `employees` fixture is empty by design; the
   *  criteria are per-tenant configuration. Every row is a declared coherence
   *  extra (SEED_COHERENCE_EXTRAS). */
  staffSchedules: [],
  performanceCriteria: [],
  performanceReviews: [],
  /* ── end pack U ── */
  // ── BLK-013 wave 2 · pack AH1 (Sprint 3, PR-04): the registers that closed
  // BLK-013. No design fixture and nothing seeded for any of the four: a
  // technology entry, an inspection and a workflow definition are each a
  // record a person curates, and a seeded one would be an invented module, an
  // invented inspection, or an invented workflow. Each collection serves an
  // empty set until a test or a future administration flow records something.
  // Exercised with real rows, inserted directly, in
  // tests/registers-ah1.test.ts.
  emergingTechnologies: [],
  nextGenTechnologies: [],
  qualityControl: [],
  workflowBuilder: [],
  /* ── RBAC matrix (BLK-013 pack Q): bespoke shape ──
   * No design fixture and nothing seeded: the matrix is static `PERMS` until
   * an owner overrides a cell, and a seeded override would change
   * authorization for every test after it. `GET /admin/rbac-matrix` serves
   * the merged matrix object, not a row list, so the per-collection shape
   * test below skips it; behavior is exercised in
   * tests/rbac-matrix-enforcement.test.ts. The empty entry keeps the
   * coverage test (every app collection has a fixture entry) honest. */
  rbacMatrix: [],
  /* ── end pack Q ── */
}

/** The compliance registers (pack AF): new, unseeded, and filled only by
 *  people recording things. */
const COMPLIANCE_REGISTERS = new Set([
  'complianceObligations',
  'qualityNonconformities',
  'wasteDisposals',
  'safetyIncidents',
  'calibrationEquipment',
  'calibrationRecords',
  'contracts',
])

/** Keeps only the keys the fixture carries: the API adds `_id`, `_version` and
 *  the halalas values a screen may want, and extra keys are additive by
 *  design. What must not change is any key a screen already reads. */
function pickLike(expected: unknown, actual: unknown): unknown {
  if (Array.isArray(expected)) return actual
  if (expected && typeof expected === 'object') {
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(expected as Record<string, unknown>)) {
      out[key] = (actual as Record<string, unknown>)[key]
    }
    return out
  }
  return actual
}

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('the seeded API serves exactly what the fixtures serve', () => {
  it('covers every collection the app repository exposes', () => {
    expect(COLLECTIONS.map((c) => c.key).sort()).toEqual(Object.keys(FIXTURES).sort())
  })

  for (const def of COLLECTIONS) {
    /* The bespoke matrix read serves the merged matrix object, not a row
     * list — there is no `rows` to compare. Covered by the entry above and
     * exercised in tests/rbac-matrix-enforcement.test.ts. */
    if (def.key === 'rbacMatrix') continue
    it(`${def.key} matches app/src/data/generated/tables.ts`, async () => {
      const token = await harness.token('owner')
      const response = await harness.app.inject({
        method: 'GET',
        url: `/api/v1/${def.path}?pageSize=200`,
        headers: { authorization: `Bearer ${token}` },
      })
      expect(response.statusCode, response.body).toBe(200)
      const body = response.json() as { rows: unknown[]; page: { total: number } }
      const fixture = FIXTURES[def.key]

      /* The fixtures come first and unchanged; the seed may then add exactly
       * the declared coherence rows (F-015, F-016) — a linked technician, the
       * historical invoices the receipts settle — and nothing else. */
      const extras = SEED_COHERENCE_EXTRAS[def.key] ?? 0
      expect(body.rows.length, `${def.key} row count`).toBe(fixture.length + extras)
      expect(body.page.total).toBe(fixture.length + extras)

      fixture.forEach((expectedRow, index) => {
        expect(pickLike(expectedRow, body.rows[index]), `${def.key}[${index}]`).toEqual(expectedRow)
      })
    })
  }

  it('carries an addressable id and version on every object row', async () => {
    const token = await harness.token('owner')
    for (const def of COLLECTIONS) {
      if (def.key === 'services') continue
      /* declinedJobs starts genuinely empty: unlike every other no-fixture
       * collection, it gets no seeded coherence rows, because a coherent one
       * would need a real estimate line to decline and the seed carries no
       * estimateLines fixture to decline from (Sprint 1, P0). It is exercised
       * end to end, with a row present, in tests/declined-jobs.test.ts. */
      if (def.key === 'declinedJobs') continue
      /* Same reasoning: inspectionFindings/inspectionMedia start genuinely
       * empty, and every row is born from the bespoke DVHC routes, never the
       * seed. Exercised end to end in tests/inspection-findings.test.ts. */
      if (def.key === 'inspectionFindings' || def.key === 'inspectionMedia') continue
      /* Same reasoning: deliverySignoffs starts genuinely empty, and every
       * row is born from the bespoke multipart route, never the seed.
       * Exercised end to end in tests/delivery-signoff.test.ts. */
      if (def.key === 'deliverySignoffs') continue
      /* Same reasoning: cannedJobs starts genuinely empty, and every row is
       * born from the bespoke create route, never the seed. Exercised end to
       * end in tests/canned-jobs.test.ts. */
      if (def.key === 'cannedJobs') continue
      /* Same reasoning: accountGroups (finance F1-01) starts genuinely empty;
       * every group is created by an accountant. Exercised end to end in
       * tests/coa-odoo-model.test.ts. */
      if (def.key === 'accountGroups') continue
      /* Same reasoning: dashboardWidgets starts genuinely empty, and every
       * row is born from the bespoke upsert route, never the seed.
       * Exercised end to end in tests/dashboard-widgets.test.ts. */
      if (def.key === 'dashboardWidgets') continue
      /* Same reasoning: accountPayments (finance F1-07) starts genuinely
       * empty; every payment is born from the Register Payment wizard or a
       * counter route, never the seed. `_id`/`_version` are exercised on real
       * rows in tests/account-payments.test.ts. */
      if (def.key === 'accountPayments') continue
      /* supportTickets starts empty for a weaker reason than the five above,
       * and the difference is worth stating: they are empty because a bespoke
       * route is the only thing that fills them, whereas nothing fills this one
       * at all yet. A ticket's `_id` and `_version` are exercised against real
       * inserted rows in tests/support-queue-summary.test.ts; when a support
       * flow lands, this skip should go. */
      if (def.key === 'supportTickets') continue
      /* reorderRules starts genuinely empty: every rule is a person's record
       * against a part. `_id`/`_version` are exercised on real rows in
       * tests/reorder-procurement.test.ts. */
      if (def.key === 'reorderRules') continue
      /* The compliance registers (BLK-013 wave 2, pack AF) start genuinely
       * empty: every row is a record a person makes, and a seeded one would be
       * an invented compliance history. `_id` and `_version` are exercised on
       * real rows, created through the API, in
       * tests/compliance-registers.test.ts. */
      if (COMPLIANCE_REGISTERS.has(def.key)) continue
      /* ── BLK-013 wave 2 · pack AD ── Same reasoning as the bespoke-route
       * collections above: each starts genuinely empty and is filled only by
       * its own write path. `_id`/`_version` are exercised against real rows
       * in tests/vin-decoder.test.ts, tests/towing.test.ts and
       * tests/video-estimates.test.ts. */
      if (['vinDecodes', 'towProviders', 'towTrucks', 'towRequests', 'estimateVideos'].includes(def.key)) continue
      // ── BLK-013 wave 2 · pack AH2 ──
      /* Same reasoning as the bespoke-route five above: each starts empty and
       * is filled only by its own write path. `_id`/`_version` are exercised
       * against real written rows in tests/admin-remainder.test.ts. */
      if (
        [
          'documentTemplates',
          'documents',
          'franchiseUnits',
          'workshopTools',
          'workshopToolCheckouts',
          'workshopToolRequests',
          'salesPlaybookEntries',
        ].includes(def.key)
      ) continue
      // ── BLK-013 wave 2 · pack AC ──
      /* The twelve workshop-ops collections start genuinely empty, for the
       * same reason as the five bespoke-route collections above: a real write
       * path is the only thing that fills them. Their `_id` and `_version` are
       * exercised against rows those paths wrote in tests/workshop-ops.test.ts. */
      if (WORKSHOP_OPS_COLLECTIONS.some((c) => c.key === def.key)) continue
      /* drivers and gatePasses start genuinely empty for the bespoke-route
       * reason: a driver is added one at a time through `POST /drivers`, and a
       * gate pass is minted against a job card and spent at the gate. Their
       * `_id`/`_version` are exercised on real written rows in
       * tests/drivers.test.ts and tests/gate-pass.test.ts. */
      if (def.key === 'drivers' || def.key === 'gatePasses') continue
      /* arrivalSignoffs: exercised on written rows in
       * tests/workshop-check-in-signature.test.ts. */
      if (def.key === 'arrivalSignoffs') continue
      /* appointmentSeries starts empty for the same reason: a series is born
       * from `POST /appointment-series` (MM-10), and the bookings it makes are
       * ordinary appointment rows. Exercised end to end in
       * tests/appointment-series.test.ts. */
      if (def.key === 'appointmentSeries') continue
      /* ── BLK-013 pack R ── callLogs starts empty for the reason its FIXTURES
       * entry gives: an agent logging a call is the only thing that fills it.
       * `_id` and `_version` are exercised in tests/call-logs.test.ts. */
      if (def.key === 'callLogs') continue
      /* ── BLK-013 pack S: accounts payable & refunds ──
       * supplierBills starts genuinely empty, and every row is born from the
       * bespoke create route, never the seed. Exercised end to end in
       * tests/supplier-bills.test.ts. */
      if (def.key === 'supplierBills') continue
      /* ── end pack S ── */
      /* Vehicle party roles (V5-05) start empty in a seeded database (see the
       * FIXTURES note). Exercised in tests/vehicle-parties.test.ts. */
      if (def.key === 'vehicleParties') continue
      /* ── BLK-013 pack T: time & attendance ── */
      /* timeClockEntries starts empty for the bespoke-route reason: every row
       * is born from a clock-in punch. Exercised in tests/time-clock.test.ts. */
      if (def.key === 'timeClockEntries') continue
      /* ── end pack T ── */
      /* ── NS7: these two start empty — an adjuster or a test creates the
       * first permit/supplement. `_id`/`_version` are exercised against
       * real rows in tests/insurance-case.test.ts. */
      if (['insuranceRepairAuthorizations', 'insuranceClaimSupplements'].includes(def.key)) continue
      /* ── repair authorization workspace: all four start genuinely empty —
       * a case is born at intake through `POST /repair-cases`, and its lines,
       * photos and decisions through the case's own routes, never the seed.
       * `_id`/`_version` are exercised against real written rows in
       * tests/repair-cases.test.ts. */
      if (['repairCases', 'repairCaseLines', 'repairCasePhotos', 'repairCaseDecisions'].includes(def.key)) continue
      // ── BLK-013 wave 2 · pack AH1 (Sprint 3, PR-04) ──
      /* The four registers start genuinely empty, for the reason their
       * FIXTURES entries give: a curated row is the only thing that fills
       * them, and there is no administration flow yet to curate one. `_id`
       * and `_version` are exercised against real inserted rows in
       * tests/registers-ah1.test.ts. */
      if (['emergingTechnologies', 'nextGenTechnologies', 'qualityControl', 'workflowBuilder'].includes(def.key)) continue
      /* ── MM-01 / MM-09 / CC-04: these three start genuinely empty, for the
       * reason their FIXTURES entries give — each row is born from its own
       * bespoke write path, and nothing is seeded. Odometer rows are exercised
       * against real inserts in tests/vehicle-identity.test.ts; the driver
       * roster and gate passes have no row-exercising suite yet, which their
       * feature tasks still owe. */
      if (['drivers', 'gatePasses', 'odometerReadings'].includes(def.key)) continue
      /* ── MM-04: the fuel log starts genuinely empty, for the reason its
       * FIXTURES entry gives — a fill is written only by the bespoke
       * import/create writer the schema reserves for `routes/fuel-logs.ts`,
       * which that feature's server lane still owes along with a
       * row-exercising suite. */
      if (def.key === 'fuelLogs') continue
      /* ── MM-10: a series is born from `POST /appointment-series`, nothing is
       * seeded. `_id`/`_version` are exercised against real rows in
       * tests/appointment-series.test.ts. */
      if (def.key === 'appointmentSeries') continue
      /* ── RBAC matrix (BLK-013 pack Q) ── bespoke shape, no row list: the
       * merged matrix it serves carries no `_id`/`_version`. The editor
       * routes that write cells are exercised in
       * tests/rbac-matrix-enforcement.test.ts. */
      if (def.key === 'rbacMatrix') continue
      const response = await harness.app.inject({
        method: 'GET',
        url: `/api/v1/${def.path}?pageSize=1`,
        headers: { authorization: `Bearer ${token}` },
      })
      const [row] = (response.json() as { rows: Record<string, unknown>[] }).rows
      expect(typeof row?._id, def.key).toBe('string')
      expect(typeof row?._version, def.key).toBe('number')
    }
  })
})
