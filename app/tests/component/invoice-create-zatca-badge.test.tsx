import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** The «ZATCA Ready» badge on Create Invoice (live audit, M9).
 *
 *  It used to be printed unconditionally — a deployment with the ZATCA mode
 *  off, or no seller VAT/CR registered, still claimed readiness over every new
 *  invoice. The badge now follows `GET /zatca/status`: it is drawn only when
 *  the mode is on, the deployment's configuration is whole, and the EGS unit
 *  is `active` with its seller's VAT and CR numbers on record. In every other
 *  state — no API, no `admin:v` grant, onboarding incomplete — the badge is
 *  absent rather than a claim nobody has verified. */

const zatca = vi.hoisted(() => ({ enabled: false, status: undefined as unknown }))
vi.mock('@/data/repository/apis-zatca', async () => {
  const actual = await vi.importActual<typeof import('@/data/repository/apis-zatca')>(
    '@/data/repository/apis-zatca',
  )
  return {
    ...actual,
    get zatcaAdminApi() {
      if (!zatca.enabled) return null
      return {
        status: async () => zatca.status,
        submissions: async () => {
          throw new Error('not read on this screen')
        },
      }
    },
  }
})

/** A unit as `GET /zatca/status` shows one that finished onboarding. */
function activeUnit() {
  return {
    id: '01JXZATCAUNIT000000000000001',
    status: 'active',
    environment: 'production',
    commonName: 'SALIS-EGS-1',
    egsSerialNumber: '1-SALIS|2-EGS|3-1',
    invoiceType: '1100',
    seller: {
      name: 'Salis Auto Workshop',
      vatNumber: '310456789012345',
      crNumber: '1010101010',
      address: {
        street: 'Olaya St',
        buildingNumber: '1234',
        district: 'Olaya',
        city: 'Riyadh',
        postalCode: '12211',
        country: 'SA',
        additionalNumber: null,
      },
    },
    complianceRequestId: 'req-1',
    complianceChecks: null,
    hasComplianceCsid: true,
    hasProductionCsid: true,
    certificate: { issuer: 'ZATCA CA', serialNumber: '0A', expiresAt: '2027-01-01T00:00:00.000Z' },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    version: 1,
  }
}

beforeEach(() => {
  zatca.enabled = false
  zatca.status = undefined
})
afterEach(() => vi.clearAllMocks())

describe('InvoiceCreate — the ZATCA Ready badge', () => {
  it('is absent without the live status read (fixture build)', async () => {
    const { InvoiceCreate } = await import('@/screens/finance/InvoiceCreate')
    renderWithProviders(<InvoiceCreate />, { role: 'owner', route: '/invoice-create' })
    expect(await screen.findByText('Number assigned on save')).toBeInTheDocument()
    expect(screen.queryByText('ZATCA Ready')).not.toBeInTheDocument()
  })

  it('is absent while the ZATCA mode is off, however configured the rest is', async () => {
    zatca.enabled = true
    zatca.status = { mode: 'off', configured: false, missing: ['ZATCA_MODE'], unit: null, queue: {} }
    const { InvoiceCreate } = await import('@/screens/finance/InvoiceCreate')
    renderWithProviders(<InvoiceCreate />, { role: 'owner', route: '/invoice-create' })
    expect(await screen.findByText('Number assigned on save')).toBeInTheDocument()
    expect(screen.queryByText('ZATCA Ready')).not.toBeInTheDocument()
  })

  it('is absent while onboarding has not reached an active unit', async () => {
    zatca.enabled = true
    zatca.status = {
      mode: 'production',
      configured: true,
      missing: [],
      unit: { ...activeUnit(), status: 'compliance_checked', hasProductionCsid: false },
      queue: {},
    }
    const { InvoiceCreate } = await import('@/screens/finance/InvoiceCreate')
    renderWithProviders(<InvoiceCreate />, { role: 'owner', route: '/invoice-create' })
    expect(await screen.findByText('Number assigned on save')).toBeInTheDocument()
    expect(screen.queryByText('ZATCA Ready')).not.toBeInTheDocument()
  })

  it('appears once the status says onboarding is complete', async () => {
    zatca.enabled = true
    zatca.status = { mode: 'production', configured: true, missing: [], unit: activeUnit(), queue: {} }
    const { InvoiceCreate } = await import('@/screens/finance/InvoiceCreate')
    renderWithProviders(<InvoiceCreate />, { role: 'owner', route: '/invoice-create' })
    expect(await screen.findByText('ZATCA Ready')).toBeInTheDocument()
  })
})
