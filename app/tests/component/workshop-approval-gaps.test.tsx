import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { WorkshopReports } from '@/screens/workshop/WorkshopReports'
import { DiagnosticReport } from '@/screens/workshop/DiagnosticReport'
import { CustomerApproval } from '@/screens/workshop/CustomerApproval'
import { OBDDiagnostics } from '@/screens/workshop/OBDDiagnostics'
import { ApprovalInbox } from '@/screens/workshop/ApprovalInbox'
import { renderWithProviders } from '../helpers/render'

/** Server gaps this tranche renders honestly instead of faking. Each test pins
 *  the *honest absent state* so it cannot silently rot into a fabricated
 *  success, and names the endpoint that would close it.
 *
 *  GAPs, with the precise missing capability:
 *
 *  1. GET /reports/workshop — a workshop analytics/time-series endpoint. There
 *     is none, so WorkshopReports counts what `jobs`/`technicians` can prove and
 *     states the trend / QC-pass / avg-bay-time panel is not connected.
 *
 *  2. A diagnostic-report total. The `diag*` collections carry line figures but
 *     no server-computed total, and Part 5b forbids a client VAT/grand total, so
 *     DiagnosticReport shows lines and defers the total to the estimate.
 *
 *  3. Customer approval capabilities — the OTP, e-signature capture, and the
 *     link-by-token read all live behind `VITE_API_URL`. Without the URL set,
 *     `publicEstimateApi` is null and CustomerApproval renders the honest
 *     "not connected" state. With the URL set but no token, it asks for the
 *     token. A full end-to-end test lives at the route level
 *     (`tests/component/customer-approval-flow.test.tsx`).
 *
 *  4. OBD device commands — re-scan / clear-codes / add-to-job, and a per-device
 *     DTC readings endpoint. None exist; OBDDiagnostics shows last-reading
 *     telemetry and the DTC reference catalog, and says so.
 *
 *  5. Approval SoD preflight — the estimate row exposes no `submittedBy` and
 *     there is no GET /estimates/:id/history, so the inbox cannot show the SoD
 *     conflict per row; it states the control is server-side (F-004).
 *
 *  6. A unified approvals queue. Only estimates have an approve action; POs,
 *     journals and payroll (other domains) have none, so the inbox operates on
 *     estimates alone rather than inventing rows.
 *
 *  7. Appointment↔technician reconciliation in the seed: appointments carry
 *     `technicianName` strings with no `technicianId`, and those names are not
 *     the `technicians` roster's names. TechnicianSchedule unions the two so the
 *     day's work is not lost; the durable fix is a seed link. */
describe('GAP: workshop server capabilities rendered honestly', () => {
  it('GAP GET /reports/workshop — WorkshopReports names the missing analytics endpoint', async () => {
    renderWithProviders(<WorkshopReports />, { role: 'owner' })
    expect(await screen.findByText(/Awaiting GET \/reports\/workshop/)).toBeInTheDocument()
    // The real counts it *can* prove are still shown.
    expect(screen.getByText('Job Cards')).toBeInTheDocument()
  })

  it('GAP diagnostic-report total — DiagnosticReport defers the total to the estimate', async () => {
    renderWithProviders(<DiagnosticReport />, { role: 'advisor' })
    expect(await screen.findByText(/Totals live on the estimate, not this report/)).toBeInTheDocument()
  })

  it('GAP public-estimate API — CustomerApproval renders the not-connected state without VITE_API_URL', async () => {
    /* No `VITE_API_URL` → `publicEstimateApi` is null → the page renders the
     * honest "not connected" empty state, never a fake success. The screen
     * is filled in by the server-side routes (`routes/public-approval.ts`) the
     * day `VITE_API_URL` is set. */
    renderWithProviders(<CustomerApproval />, { role: 'customer' })
    expect(await screen.findByText(/Customer approval not connected/)).toBeInTheDocument()
  })

  it('GAP OBD device commands — OBDDiagnostics states re-scan/clear/add-to-job are absent', async () => {
    renderWithProviders(<OBDDiagnostics />, { role: 'technician' })
    expect(
      await screen.findByText(/device commands the API does not expose yet/)
    ).toBeInTheDocument()
  })

  it('GAP SoD preflight — ApprovalInbox states the control is server-side', async () => {
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    expect(await screen.findByText('Segregation of duties')).toBeInTheDocument()
    expect(
      screen.getByText(/the estimate does not carry who raised it/)
    ).toBeInTheDocument()
  })
})
