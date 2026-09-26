import { http, HttpResponse } from 'msw'
import { VEHICLES, SERVICES } from '@/data/generated/tables'

/** Realistic MSW handlers for the live-build integration suite.
 *
 *  Response shapes mirror the actual contract types in `@/data/repository`:
 *  a list endpoint returns `{ rows, page }` (see `Paged<TRow>`), an action
 *  endpoint returns the updated row, and an error returns the
 *  `{ error: { code, message, field? } }` envelope `request()` unwraps into a
 *  `RepositoryError`. Row fixtures below are shaped like the ones the existing
 *  live tests already assert against (`tests/portal-booking-live.test.tsx`,
 *  `tests/insurance-workspace-live.test.tsx`), not invented ad hoc.
 */

const API = 'https://api.test'

function paged<T>(rows: T[]) {
  return {
    rows,
    page: { page: 1, pageSize: 50, total: rows.length, totalPages: 1 },
  }
}

/* ---------------------------------------------------------- fixtures */

export const bookedAppointment = {
  _id: '01TESTULID',
  time: '8:00 AM',
  cust: 'Khalid Al-Amri',
  veh: 'Toyota Camry 2022',
  plate: 'RUH 4821',
  svc: 'Maintenance',
  status: 'awaiting',
  bay: 'Bay 1',
  tech: '',
  mins: 60,
  scheduledDate: '2026-08-12',
  startMinute: 480,
}

export const insurancePolicyRow = {
  _id: '01POLICY',
  policyNumber: 'POL-2026-0003',
  insurer: 'Tawuniya',
  type: 'comprehensive' as const,
  holder: 'Ahmed Al-Rashid',
  customerId: '01CUST',
  vehicleId: '01VEH',
  vehicleLabel: 'Toyota Camry 2022 · RUH 4821',
  premium: 'SAR 3,200.00',
  premiumHalalas: 320_000,
  coverage: 'SAR 90,000.00',
  coverageHalalas: 9_000_000,
  start: '2026-03-14',
  end: '2027-03-14',
  status: 'active' as const,
}

export const insuranceClaimRow = {
  _id: '01CLAIM0001',
  claimNumber: 'CLM-2026-0007',
  policyId: '01POLICY',
  policyNumber: 'POL-2026-0003',
  vehicleId: '01VEH',
  vehicleLabel: 'Toyota Camry 2022 · RUH 4821',
  jobCardId: null,
  amountClaimed: 'SAR 15,000.00',
  amountClaimedHalalas: 1_500_000,
  amountApproved: null,
  amountApprovedHalalas: null,
  status: 'submitted' as const,
  incidentDate: '2026-08-01',
  description: 'Rear bumper collision in a car park.',
  submittedBy: 'Layla Front-Desk',
  approvedBy: null,
}

export const partRow = {
  _id: '01PART0001',
  sku: 'BRK-PAD-01',
  name: 'Brake Pad Set',
  nameAr: 'طقم فحمات فرامل',
  category: 'Brakes',
  qty: 42,
  reserved: 4,
  reorderPoint: 10,
  reorderQty: 30,
  unitCostHalalas: 8_500,
  unitPriceHalalas: 15_000,
  supplier: 'Al-Futtaim Parts',
  location: 'A1-03',
  status: 'active' as const,
}

/* ---------------------------------------------------------- handlers */

export const handlers = [
  // Portal booking — vehicles and services back the same collection reads a
  // fixture build serves, so the picker fills exactly as it does today.
  http.get(`${API}/vehicles`, () => HttpResponse.json(paged([...VEHICLES]))),
  http.get(`${API}/services`, () => HttpResponse.json(paged([...SERVICES]))),
  http.get(`${API}/appointments`, () => HttpResponse.json(paged([bookedAppointment]))),
  http.post(`${API}/appointments`, async () => HttpResponse.json(bookedAppointment, { status: 201 })),

  // Insurance
  http.get(`${API}/insurance-claims`, () => HttpResponse.json(paged([insuranceClaimRow]))),
  http.get(`${API}/insurance-policies`, () => HttpResponse.json(paged([insurancePolicyRow]))),
  http.post(`${API}/insurance-claims`, async () =>
    HttpResponse.json({ ...insuranceClaimRow, _id: '01CLAIM0002' }, { status: 201 }),
  ),
  http.post(`${API}/insurance-claims/:id/approve`, async ({ params }) =>
    HttpResponse.json(
      { ...insuranceClaimRow, _id: params.id, status: 'approved', amountApprovedHalalas: 1_200_000 },
      { status: 200 },
    ),
  ),
  http.post(`${API}/insurance-claims/:id/reject`, async ({ params }) =>
    HttpResponse.json({ ...insuranceClaimRow, _id: params.id, status: 'rejected' }),
  ),
  http.post(`${API}/insurance-claims/:id/pay`, async ({ params }) =>
    HttpResponse.json({ ...insuranceClaimRow, _id: params.id, status: 'paid' }),
  ),

  // Insurance §A10 aggregate — the claims header stat cards fetch this
  // unconditionally whenever `productReports` is non-null (live build).
  http.get(`${API}/insurance/claims/summary`, () =>
    HttpResponse.json({
      count: 1,
      claimedHalalas: 1_500_000,
      approvedHalalas: 0,
      paidHalalas: 0,
      byStatus: [{ status: 'submitted', count: 1, claimedHalalas: 1_500_000, approvedHalalas: 0 }],
    }),
  ),

  // Inventory (parts)
  http.get(`${API}/inventory`, () => HttpResponse.json(paged([partRow]))),

  // Public contact — the one unauthenticated write, called with a raw fetch.
  http.post(`${API}/public/leads`, async () => HttpResponse.json({ status: 'accepted' }, { status: 202 })),
]
