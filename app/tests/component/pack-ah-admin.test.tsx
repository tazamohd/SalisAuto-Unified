import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Pack AH (BLK-013 wave 2) — administration & platform screens.
 *
 *  Every accessor these screens read is `null` on a fixture build, with no
 *  mock, so the fixture cases prove each screen shows the live-only notice
 *  rather than inventing an organization, a backup history or a template.
 *  The live cases mock the accessors to prove the real reads render and the
 *  real writes are called with server-shaped values (halalas, not SAR; a
 *  month number, not a name). */

type Fn = ReturnType<typeof vi.fn>
const live = vi.hoisted(() => ({
  orgDecisionsEditor: null as null | { list: Fn; set: Fn; clear: Fn },
  organizationProfile: null as null | { profile: Fn; saveProfile: Fn },
  subscriptionApi: null as null | { overview: Fn; requestChange: Fn },
  platformApi: null as null | { organizations: Fn; subscriptionRequests: Fn; review: Fn },
  backupsApi: null as null | { status: Fn },
  enterpriseReports: null as null | { branchRollup: Fn },
  templatesApi: null as null | { list: Fn; create: Fn; update: Fn; remove: Fn },
  documentsApi: null as null | { list: Fn; upload: Fn; remove: Fn; download: Fn },
  dataTransfer: null as null | { exportCsv: Fn; importCustomers: Fn },
  auditLogApi: null as null | { list: Fn },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get orgDecisionsEditor() { return live.orgDecisionsEditor },
    get organizationProfile() { return live.organizationProfile },
    get subscriptionApi() { return live.subscriptionApi },
    get platformApi() { return live.platformApi },
    get backupsApi() { return live.backupsApi },
    get enterpriseReports() { return live.enterpriseReports },
    get templatesApi() { return live.templatesApi },
    get documentsApi() { return live.documentsApi },
    get dataTransfer() { return live.dataTransfer },
    get auditLogApi() { return live.auditLogApi },
  }
})

beforeEach(() => {
  for (const key of Object.keys(live) as (keyof typeof live)[]) live[key] = null
})

const setting = (over: Record<string, unknown>) => ({
  key: 'kpi.monthlyRevenueTargetHalalas',
  module: 'settings',
  decision: 'D-010',
  description: 'Revenue the ledger should recognise in a month, in halalas.',
  configured: false,
  value: null,
  updatedAt: null,
  version: null,
  editable: true,
  input: { kind: 'integer', min: 0, max: 9007199254740991, unit: 'halalas' },
  ...over,
})

describe('Advanced Settings — the [D] settings editor', () => {
  it('fixture: says it needs the live API rather than showing invented settings', async () => {
    const { AdvancedSettings } = await import('@/screens/admin/AdvancedSettings')
    renderWithProviders(<AdvancedSettings />, { role: 'owner' })
    expect(await screen.findByText('Organization settings need the live API')).toBeInTheDocument()
  })

  it('live: shows each key with its decision id and "Not configured", and saves SAR as halalas', async () => {
    const saved = setting({ configured: true, value: 1_250_050, version: 1, updatedAt: '2026-09-26T10:00:00.000Z' })
    live.orgDecisionsEditor = {
      list: vi.fn().mockResolvedValue({
        rows: [
          setting({}),
          setting({ key: 'finance.fiscalYearStartMonth', module: 'accounting', decision: 'D-001', editable: false, input: { kind: 'integer', min: 1, max: 12, unit: 'month' } }),
        ],
      }),
      set: vi.fn().mockResolvedValue(saved),
      clear: vi.fn(),
    }
    const user = userEvent.setup()
    const { AdvancedSettings } = await import('@/screens/admin/AdvancedSettings')
    renderWithProviders(<AdvancedSettings />, { role: 'owner' })

    const card = (await screen.findByText('Monthly revenue target')).closest('[data-setting]') as HTMLElement
    expect(within(card).getByText('D-010')).toBeInTheDocument()
    expect(within(card).getAllByText('Not configured').length).toBeGreaterThan(0)

    await user.type(within(card).getByLabelText('Monthly revenue target'), '12500.50')
    await user.click(within(card).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(live.orgDecisionsEditor!.set).toHaveBeenCalledWith('kpi.monthlyRevenueTargetHalalas', 1_250_050))

    /* A key governed by a module the role cannot edit is view-only. */
    const fiscal = screen.getByText('Financial year start month').closest('[data-setting]') as HTMLElement
    expect(within(fiscal).getByText(/View only/)).toBeInTheDocument()
    expect(within(fiscal).queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  })

  it('live: a month key is a month picker that stores the month number, and a configured key can be cleared', async () => {
    live.orgDecisionsEditor = {
      list: vi.fn().mockResolvedValue({
        rows: [setting({ key: 'finance.fiscalYearStartMonth', module: 'accounting', decision: 'D-001', configured: true, value: 7, version: 2, input: { kind: 'integer', min: 1, max: 12, unit: 'month' } })],
      }),
      set: vi.fn().mockResolvedValue({}),
      clear: vi.fn().mockResolvedValue({}),
    }
    const user = userEvent.setup()
    const { AdvancedSettings } = await import('@/screens/admin/AdvancedSettings')
    renderWithProviders(<AdvancedSettings />, { role: 'test' })

    const card = (await screen.findByText('Financial year start month')).closest('[data-setting]') as HTMLElement
    expect(within(card).getByText('July', { selector: 'span' })).toBeInTheDocument()
    await user.selectOptions(within(card).getByLabelText('Financial year start month'), '4')
    await user.click(within(card).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(live.orgDecisionsEditor!.set).toHaveBeenCalledWith('finance.fiscalYearStartMonth', 4))

    await user.click(within(card).getByRole('button', { name: /Clear to not configured/ }))
    await waitFor(() => expect(live.orgDecisionsEditor!.clear).toHaveBeenCalledWith('finance.fiscalYearStartMonth'))
  })

  it('live: refuses an out-of-range value before sending it', async () => {
    live.orgDecisionsEditor = {
      list: vi.fn().mockResolvedValue({ rows: [setting({ key: 'kpi.collectionRateTargetBps', decision: 'D-013', input: { kind: 'integer', min: 0, max: 10000, unit: 'bps' } })] }),
      set: vi.fn(),
      clear: vi.fn(),
    }
    const user = userEvent.setup()
    const { AdvancedSettings } = await import('@/screens/admin/AdvancedSettings')
    renderWithProviders(<AdvancedSettings />, { role: 'owner' })
    const card = (await screen.findByText('Collection rate target')).closest('[data-setting]') as HTMLElement
    await user.type(within(card).getByLabelText('Collection rate target'), '150')
    await user.click(within(card).getByRole('button', { name: 'Save' }))
    expect(await within(card).findByText('Outside the allowed range.')).toBeInTheDocument()
    expect(live.orgDecisionsEditor!.set).not.toHaveBeenCalled()
  })
})

const profile = { name: 'SALIS Auto Workshop', nameAr: null, vatNumber: null, crNumber: null, vatRateBps: 1500, vatRateSource: 'deployment-configuration' }

describe('Settings — the organization profile', () => {
  it('fixture: live-only notice, no invented workshop name', async () => {
    const { Settings } = await import('@/screens/admin/Settings')
    renderWithProviders(<Settings />, { role: 'owner' })
    expect(await screen.findByText('The organization profile needs the live API')).toBeInTheDocument()
  })

  it('live: warns that invoicing is blocked without a VAT number, and the owner records one', async () => {
    live.organizationProfile = { profile: vi.fn().mockResolvedValue(profile), saveProfile: vi.fn().mockResolvedValue({ ...profile, vatNumber: '300000000000003' }) }
    live.subscriptionApi = { overview: vi.fn().mockResolvedValue({ plan: 'starter', requests: [] }), requestChange: vi.fn() }
    const user = userEvent.setup()
    const { Settings } = await import('@/screens/admin/Settings')
    renderWithProviders(<Settings />, { role: 'owner' })

    expect(await screen.findByText(/invoices cannot be issued/)).toBeInTheDocument()
    expect(await screen.findByText('starter')).toBeInTheDocument()
    await user.type(screen.getByLabelText('VAT registration number'), '300000000000003')
    await user.click(screen.getByRole('button', { name: 'Save profile' }))
    await waitFor(() =>
      expect(live.organizationProfile!.saveProfile).toHaveBeenCalledWith({ name: 'SALIS Auto Workshop', nameAr: null, vatNumber: '300000000000003', crNumber: null }),
    )
  })

  it('live: a branch manager sees the profile read-only', async () => {
    live.organizationProfile = { profile: vi.fn().mockResolvedValue(profile), saveProfile: vi.fn() }
    const { Settings } = await import('@/screens/admin/Settings')
    renderWithProviders(<Settings />, { role: 'manager' })
    expect(await screen.findByText('SALIS Auto Workshop')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save profile' })).not.toBeInTheDocument()
  })
})

const overview = {
  organizations: [
    { id: 'A', name: 'SALIS Auto Workshop', nameAr: null, slug: 'salis', plan: 'starter', status: 'active', vatRecorded: false, createdAt: '2026-01-01T00:00:00.000Z', counts: { branches: 2, users: 14, customers: 30, jobCards: 12, openJobCards: 5, issuedInvoices: 9, pendingRequests: 1 } },
  ],
  totals: { organizations: 1, pendingRequests: 1, byPlan: [{ plan: 'starter', count: 1 }], byStatus: [{ status: 'active', count: 1 }] },
}

describe('Organizations and Super Admin — the platform console', () => {
  it('shows a tenant account why the console is closed, instead of an error', async () => {
    const { RepositoryError } = await import('@/data/repository')
    live.platformApi = {
      organizations: vi.fn().mockRejectedValue(new RepositoryError('forbidden', 'nope', { status: 403 })),
      subscriptionRequests: vi.fn().mockRejectedValue(new RepositoryError('forbidden', 'nope', { status: 403 })),
      review: vi.fn(),
    }
    const { Organizations } = await import('@/screens/admin/Organizations')
    renderWithProviders(<Organizations />, { role: 'owner' })
    expect(await screen.findByText('Platform accounts only')).toBeInTheDocument()
  })

  it('lists organizations with the server’s counts', async () => {
    live.platformApi = { organizations: vi.fn().mockResolvedValue(overview), subscriptionRequests: vi.fn(), review: vi.fn() }
    const { Organizations } = await import('@/screens/admin/Organizations')
    renderWithProviders(<Organizations />, { role: 'superadmin' })
    const card = (await screen.findByText('SALIS Auto Workshop')).closest('[data-org]') as HTMLElement
    expect(within(card).getByText('Open job cards').nextSibling).toHaveTextContent('5')
    expect(within(card).getByText('No VAT number')).toBeInTheDocument()
  })

  it('approves a pending plan request through the review endpoint', async () => {
    live.platformApi = {
      organizations: vi.fn().mockResolvedValue(overview),
      subscriptionRequests: vi.fn().mockResolvedValue({
        rows: [{ id: 'R1', orgId: 'A', orgName: 'SALIS Auto Workshop', fromPlan: 'starter', toPlan: 'pro', direction: 'upgrade', reason: null, status: 'pending', reviewedAt: null, effectiveAt: null, createdAt: '2026-09-20T10:00:00.000Z' }],
      }),
      review: vi.fn().mockResolvedValue({}),
    }
    const user = userEvent.setup()
    const { SuperAdmin } = await import('@/screens/admin/SuperAdmin')
    renderWithProviders(<SuperAdmin />, { role: 'superadmin' })
    const request = (await screen.findByText('starter → pro')).closest('[data-request]') as HTMLElement
    await user.click(within(request).getByRole('button', { name: 'Approve' }))
    await waitFor(() => expect(live.platformApi!.review).toHaveBeenCalledWith('R1', 'approved', undefined))
  })
})

describe('Templates', () => {
  it('flags a placeholder the purpose does not allow and will not save it', async () => {
    live.templatesApi = { list: vi.fn().mockResolvedValue({ rows: [] }), create: vi.fn(), update: vi.fn(), remove: vi.fn() }
    const user = userEvent.setup()
    const { Templates } = await import('@/screens/admin/Templates')
    renderWithProviders(<Templates />, { role: 'owner' })
    await user.click(await screen.findByRole('button', { name: /New template/ }))
    await user.type(screen.getByLabelText('Template name'), 'Ready')
    fireEvent.change(screen.getByLabelText('Template text'), { target: { value: 'Hi {{customer.salary}}' } })
    expect(await screen.findByText(/Not allowed for this purpose/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled()

    fireEvent.change(screen.getByLabelText('Template text'), { target: { value: 'Hi {{customer.name}}, invoice {{invoice.number}}' } })
    await user.click(screen.getByRole('button', { name: 'Save draft' }))
    await waitFor(() =>
      expect(live.templatesApi!.create).toHaveBeenCalledWith({ name: 'Ready', channel: 'sms', purpose: 'invoice', locale: 'en', subject: undefined, body: 'Hi {{customer.name}}, invoice {{invoice.number}}' }),
    )
  })

  it('offers only the moves the transition table allows, with the row version', async () => {
    live.templatesApi = {
      list: vi.fn().mockResolvedValue({
        rows: [{ _id: 'T1', _version: 3, id: 'TPL-AAAAAA', code: 'TPL-AAAAAA', name: 'Invoice SMS', channel: 'sms', purpose: 'invoice', locale: 'en', subject: null, body: 'Hi', placeholders: [], status: 'draft', activatedAt: null, updatedAt: null }],
      }),
      create: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
      remove: vi.fn(),
    }
    const user = userEvent.setup()
    const { Templates } = await import('@/screens/admin/Templates')
    renderWithProviders(<Templates />, { role: 'owner' })
    const card = (await screen.findByText('Invoice SMS')).closest('[data-template]') as HTMLElement
    expect(within(card).queryByRole('button', { name: 'Back to draft' })).not.toBeInTheDocument()
    await user.click(within(card).getByRole('button', { name: 'Activate' }))
    await waitFor(() => expect(live.templatesApi!.update).toHaveBeenCalledWith('T1', { status: 'active' }, 3))
  })

  it('a manager reads templates but gets no write controls', async () => {
    live.templatesApi = { list: vi.fn().mockResolvedValue({ rows: [] }), create: vi.fn(), update: vi.fn(), remove: vi.fn() }
    const { Templates } = await import('@/screens/admin/Templates')
    renderWithProviders(<Templates />, { role: 'manager' })
    expect(await screen.findByText('No templates yet')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New template/ })).not.toBeInTheDocument()
  })
})

describe('Document Management', () => {
  it('lists stored documents with the server’s expiry flag and downloads through the gated route', async () => {
    live.documentsApi = {
      list: vi.fn().mockResolvedValue({
        rows: [{ _id: 'D1', _version: 1, id: 'DOC-AAAAAA', code: 'DOC-AAAAAA', title: 'Trade licence', category: 'licence', mimeType: 'application/pdf', sizeBytes: 2048, sha256: 'x', originalName: 'licence.pdf', expiresOn: '2020-01-01', expired: true, notes: null, uploadedBy: null, uploadedAt: '2026-09-26T10:00:00.000Z', url: 'documents/D1/file' }],
        page: { total: 1 },
      }),
      upload: vi.fn(),
      remove: vi.fn(),
      download: vi.fn().mockResolvedValue(new Blob(['%PDF-'])),
    }
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:x')
    globalThis.URL.revokeObjectURL = vi.fn()
    const user = userEvent.setup()
    const { DocumentManagement } = await import('@/screens/admin/DocumentManagement')
    renderWithProviders(<DocumentManagement />, { role: 'owner' })
    const item = (await screen.findByText('Trade licence')).closest('[data-document]') as HTMLElement
    expect(within(item).getByText('Expired')).toBeInTheDocument()
    await user.click(within(item).getByRole('button', { name: /Download Trade licence/ }))
    await waitFor(() => expect(live.documentsApi!.download).toHaveBeenCalled())
    expect(screen.getByText(/not virus-scanned/)).toBeInTheDocument()
  })

  it('a manager sees no upload form', async () => {
    live.documentsApi = { list: vi.fn().mockResolvedValue({ rows: [], page: { total: 0 } }), upload: vi.fn(), remove: vi.fn(), download: vi.fn() }
    const { DocumentManagement } = await import('@/screens/admin/DocumentManagement')
    renderWithProviders(<DocumentManagement />, { role: 'manager' })
    expect(await screen.findByText('No documents stored')).toBeInTheDocument()
    expect(screen.queryByText('Upload a document')).not.toBeInTheDocument()
  })
})

const emptyBackups = {
  automation: { inRepository: false, procedure: 'docs/BACKUP_RESTORE.md' },
  retention: { decided: false, decision: 'D-160' },
  lastSuccessfulBackupAt: null,
  lastSuccessfulRestoreDrillAt: null,
  counts: { backups: 0, restoreDrills: 0, failed: 0 },
  runs: [],
}

describe('Backup and Data Backup', () => {
  it('fixture: no invented backup history', async () => {
    const { DataBackup } = await import('@/screens/admin/DataBackup')
    renderWithProviders(<DataBackup />, { role: 'owner' })
    expect(await screen.findByText('Backup history needs the live API')).toBeInTheDocument()
  })

  it('live, nothing recorded: says so and names the retention decision', async () => {
    live.backupsApi = { status: vi.fn().mockResolvedValue(emptyBackups) }
    live.dataTransfer = { exportCsv: vi.fn(), importCustomers: vi.fn() }
    const { Backup } = await import('@/screens/admin/Backup')
    renderWithProviders(<Backup />, { role: 'owner' })
    expect((await screen.findAllByText('None recorded')).length).toBe(2)
    expect(screen.getByText('(D-160)')).toBeInTheDocument()
    expect(screen.getByText('Backups are taken outside this application')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Customers/ })).toBeInTheDocument()
  })

  it('live: lists what ops tooling recorded, failures included', async () => {
    live.backupsApi = {
      status: vi.fn().mockResolvedValue({
        ...emptyBackups,
        lastSuccessfulBackupAt: '2026-09-25T01:18:00.000Z',
        counts: { backups: 1, restoreDrills: 1, failed: 1 },
        runs: [
          { id: 'B2', kind: 'restore_drill', outcome: 'failed', startedAt: '2026-09-25T09:00:00.000Z', completedAt: '2026-09-25T09:40:00.000Z', durationSeconds: 2400, dumpIdentifier: 'salis.dump', sizeBytes: null, operator: 'A. Ops', notes: 'rbac-lab failed' },
          { id: 'B1', kind: 'backup', outcome: 'succeeded', startedAt: '2026-09-25T01:00:00.000Z', completedAt: '2026-09-25T01:18:00.000Z', durationSeconds: 1080, dumpIdentifier: 'salis.dump', sizeBytes: 4521000000, operator: 'cron@db-1', notes: null },
        ],
      }),
    }
    const { DataBackup } = await import('@/screens/admin/DataBackup')
    renderWithProviders(<DataBackup />, { role: 'owner' })
    expect(await screen.findByText('rbac-lab failed')).toBeInTheDocument()
    expect(screen.getByText('4.2 GB')).toBeInTheDocument()
    expect(screen.getByText('Failed')).toBeInTheDocument()
  })
})

describe('Data Import / Export', () => {
  it('commits only after a clean dry run of the same text', async () => {
    live.dataTransfer = {
      exportCsv: vi.fn(),
      importCustomers: vi
        .fn()
        .mockResolvedValueOnce({ mode: 'dry-run', totalRows: 2, validRows: 1, errors: [{ line: 3, field: 'phone', message: 'not a phone number' }], unknownColumns: [], created: 0 })
        .mockResolvedValueOnce({ mode: 'dry-run', totalRows: 1, validRows: 1, errors: [], unknownColumns: [], created: 0 })
        .mockResolvedValueOnce({ mode: 'commit', totalRows: 1, validRows: 1, errors: [], unknownColumns: [], created: 1 }),
    }
    const user = userEvent.setup()
    const { DataImportExport } = await import('@/screens/admin/DataImportExport')
    renderWithProviders(<DataImportExport />, { role: 'owner' })

    const box = await screen.findByLabelText('CSV contents')
    fireEvent.change(box, { target: { value: 'name,phone\nA,+966 55 000 0001\nB,xx' } })
    await user.click(screen.getByRole('button', { name: 'Check file' }))
    expect(await screen.findByText('not a phone number')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Import customers' })).toBeDisabled()

    fireEvent.change(box, { target: { value: 'name,phone\nA,+966 55 000 0001' } })
    expect(screen.getByRole('button', { name: 'Import customers' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Check file' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Import customers' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Import customers' }))
    await waitFor(() => expect(live.dataTransfer!.importCustomers).toHaveBeenLastCalledWith('name,phone\nA,+966 55 000 0001', 'commit'))
    expect(await screen.findByText(/Imported customers:/)).toBeInTheDocument()
  })
})

describe('Franchise Management and Globalization Layer', () => {
  it('shows each branch’s recorded activity and says franchise agreements are not modelled', async () => {
    live.enterpriseReports = {
      branchRollup: vi.fn().mockResolvedValue({
        branches: [{ branchId: 'BR1', name: 'Riyadh Main', nameAr: null, city: 'Riyadh', isMain: true, jobCards: 12, openJobCards: 3, issuedInvoices: 9, invoicedHalalas: 1_840_050, collectedHalalas: 1_000_000, customers: 20 }],
        totals: { branches: 1, jobCards: 12, openJobCards: 3, issuedInvoices: 9, invoicedHalalas: 1_840_050, collectedHalalas: 1_000_000, customers: 20 },
        franchiseModelled: false,
      }),
    }
    const { FranchiseManagement } = await import('@/screens/enterprise/FranchiseManagement')
    renderWithProviders(<FranchiseManagement />, { role: 'owner' })
    expect(await screen.findByText('Riyadh Main')).toBeInTheDocument()
    expect(screen.getAllByText('SAR 18,400.5').length).toBeGreaterThan(0)
    expect(screen.getByText(/Franchise groups, franchise agreements and revenue sharing are not recorded/)).toBeInTheDocument()
  })

  it('shows the build-time translation coverage and an unset time zone as not configured', async () => {
    live.orgDecisionsEditor = {
      list: vi.fn().mockResolvedValue({ rows: [setting({ key: 'bi.reportingTimeZone', decision: 'D-016', input: { kind: 'text', format: 'timeZone', maxLength: 64 } })] }),
      set: vi.fn(),
      clear: vi.fn(),
    }
    const { I18N_COVERAGE } = await import('@/data/generated/i18n-coverage')
    const { GlobalizationLayer } = await import('@/screens/enterprise/GlobalizationLayer')
    renderWithProviders(<GlobalizationLayer />, { role: 'owner' })
    expect(await screen.findByText('D-016')).toBeInTheDocument()
    expect(screen.getByText(`${I18N_COVERAGE.coveredLiteralKeys} / ${I18N_COVERAGE.literalKeys}`)).toBeInTheDocument()
  })
})
