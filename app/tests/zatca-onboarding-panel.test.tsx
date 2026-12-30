import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import type { ZatcaStatusView, ZatcaUnitView } from '@contract'
import { renderWithProviders } from './helpers/render'

/** The e-invoicing settings screen's onboarding panel shows only the step the
 *  server will accept next, never asks for the VAT or CR number (the server
 *  reads those from the organization), and refuses to start while the
 *  organization's numbers are missing or are published sample / demo numbers. */

const api = vi.hoisted(() => ({
  status: vi.fn(),
  submissions: vi.fn(),
  generateCsr: vi.fn(),
  requestComplianceCsid: vi.fn(),
  runComplianceChecks: vi.fn(),
  requestProductionCsid: vi.fn(),
}))
vi.mock('@/data/repository/apis-zatca', () => ({ zatcaAdminApi: api, createZatcaAdminApi: () => api }))

const { ZatcaOnboardingPanel } = await import('@/screens/compliance/ZatcaOnboardingPanel')

function status(overrides: Partial<ZatcaStatusView> = {}): ZatcaStatusView {
  return {
    mode: 'simulation',
    configured: true,
    missing: [],
    unit: null,
    seller: { name: 'Test Workshop', vatNumber: '310122393500003', crNumber: '1010203040', problems: [] },
    queue: {},
    ...overrides,
  }
}

function unit(state: ZatcaUnitView['status']): ZatcaUnitView {
  return {
    id: 'u1',
    status: state,
    environment: 'simulation',
    commonName: 'EGS-1',
    egsSerialNumber: '1-SalisAuto|2-Server|3-0001',
    invoiceType: '1100',
    seller: {
      name: 'Test Workshop',
      vatNumber: '310122393500003',
      crNumber: '1010203040',
      address: { street: 'S', buildingNumber: '1234', district: 'D', city: 'Riyadh', postalCode: '12345', country: 'SA', additionalNumber: null },
    },
    complianceRequestId: null,
    complianceChecks: null,
    hasComplianceCsid: false,
    hasProductionCsid: false,
    certificate: null,
    createdAt: '2026-12-13T00:00:00.000Z',
    updatedAt: '2026-12-13T00:00:00.000Z',
    version: 1,
  }
}

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset()
})

describe('ZatcaOnboardingPanel', () => {
  it('renders nothing while the deployment has ZATCA off', () => {
    const { container } = renderWithProviders(<ZatcaOnboardingPanel status={status({ mode: 'off', configured: false })} />)
    expect(container.textContent).toBe('')
  })

  it('will not start with a demo VAT number against a real environment, and links to settings', () => {
    renderWithProviders(
      <ZatcaOnboardingPanel
        status={status({ seller: { name: 'X', vatNumber: '300123456700003', crNumber: null, problems: ['vat_test_number', 'cr_missing'] } })}
      />,
    )
    expect(screen.getByText(/published sample or demo number/)).toBeInTheDocument()
    expect(screen.getByText(/No commercial registration number is recorded/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Record the real numbers in settings/ })).toHaveAttribute('href', '/settings')
    expect(screen.queryByRole('button', { name: /Create key and certificate request/ })).toBeNull()
  })

  it('asks for the branch and address, never the VAT or CR number', () => {
    renderWithProviders(<ZatcaOnboardingPanel status={status()} />)
    expect(screen.getByText(/Step 1 of 4/)).toBeInTheDocument()
    expect(screen.getByLabelText('Registered legal name')).toHaveValue('Test Workshop')
    expect(screen.queryByLabelText(/VAT/)).toBeNull()
    expect(screen.queryByLabelText(/commercial registration/i)).toBeNull()
    expect(screen.getByRole('button', { name: /Create key and certificate request/ })).toBeDisabled()
  })

  it('sends the portal OTP once, as typed digits only', async () => {
    api.requestComplianceCsid.mockResolvedValue({ unit: unit('compliance_issued') })
    renderWithProviders(<ZatcaOnboardingPanel status={status({ unit: unit('csr_generated') })} />)
    const input = screen.getByLabelText('Fatoora portal one-time code')
    fireEvent.change(input, { target: { value: '12a3456' } })
    expect(input).toHaveValue('123456')
    fireEvent.click(screen.getByRole('button', { name: /Request compliance certificate/ }))
    await waitFor(() => expect(api.requestComplianceCsid).toHaveBeenCalledWith('123456'))
    expect(api.requestComplianceCsid).toHaveBeenCalledTimes(1)
  })

  it('shows the authority’s messages after a failed compliance run', () => {
    const u = unit('compliance_issued')
    u.complianceChecks = {
      passed: false,
      at: '2026-12-13T00:00:00.000Z',
      results: [{ sample: 'standard-invoice', outcome: 'rejected', status: 'ERROR', warnings: [], errors: ['BR-KSA-08 seller id'] }],
    }
    renderWithProviders(<ZatcaOnboardingPanel status={status({ unit: u })} />)
    expect(screen.getByText('BR-KSA-08 seller id')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Run the compliance checks again/ })).toBeEnabled()
  })

  it('offers the production certificate after the checks pass, and nothing once active', async () => {
    api.requestProductionCsid.mockResolvedValue({ unit: unit('active') })
    const { unmount } = renderWithProviders(<ZatcaOnboardingPanel status={status({ unit: unit('compliance_checked') })} />)
    fireEvent.click(screen.getByRole('button', { name: /Request production certificate/ }))
    await waitFor(() => expect(api.requestProductionCsid).toHaveBeenCalledTimes(1))
    unmount()
    const { container } = renderWithProviders(<ZatcaOnboardingPanel status={status({ unit: unit('active') })} />)
    expect(container.textContent).toBe('')
  })
})
