import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Data Import / Export (BLK-013, pack AH1). The properties pinned: Import
 *  stays disabled until a dry run of the same file comes back clean, per-row
 *  errors are shown as the server reported them, export goes through the
 *  existing audited route, and no operation tally is invented. */

const live = vi.hoisted(() => ({
  api: null as { importCsv: ReturnType<typeof vi.fn>; exportCsv: ReturnType<typeof vi.fn> } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get dataTransferApi() {
      return live.api
    },
  }
})

const CSV = 'name,phone\r\nAhmed,+966551112222\r\n'

beforeEach(() => {
  live.api = null
})

async function mount() {
  const { DataImportExport } = await import('@/screens/admin/DataImportExport')
  return renderWithProviders(<DataImportExport />, { role: 'owner' })
}

async function pick(csv = CSV) {
  const input = screen.getByLabelText('CSV file') as HTMLInputElement
  const file = new File([csv], 'customers.csv', { type: 'text/csv' })
  fireEvent.change(input, { target: { files: [file] } })
  await screen.findByText('customers.csv')
}

describe('DataImportExport', () => {
  it('fixture build: names the endpoint, disables every action, and shows no tally', async () => {
    const { container } = await mount()
    expect(screen.getByText('data-import')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Check file/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Import/ })).toBeDisabled()
    for (const fake of ['Total Imports', '142', '245']) expect(container.textContent).not.toContain(fake)
  })

  it('shows the accepted columns for the chosen entity', async () => {
    await mount()
    expect(screen.getByText('name, phone, email, type, notes')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('What to import'), 'parts')
    expect(
      screen.getByText('name, sku, priceHalalas, costHalalas, reorderLevel, backorderable, openingStock, zoneCode'),
    ).toBeInTheDocument()
    /* The column guide (contract template pack) names each column too. */
    expect(screen.getByText('What each column takes', { selector: 'summary' })).toBeInTheDocument()
    expect(screen.getByText('priceHalalas', { selector: 'td' })).toBeInTheDocument()
  })

  it('offers staff and service packages for import, but exports only what has an export route', async () => {
    const importCsv = vi.fn().mockResolvedValue({ entity: 'canned-jobs', dryRun: true, rows: 3, valid: 1, created: 0, errors: [] })
    live.api = { importCsv, exportCsv: vi.fn() }
    await mount()
    await userEvent.selectOptions(screen.getByLabelText('What to import'), 'employees')
    expect(screen.getByText('employeeNumber, name, nameAr, title, hireDate, status, salaryHalalas')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('What to import'), 'canned-jobs')
    expect(screen.getByText(/lineDescription, lineDescriptionAr, lineKind, qty, unitPriceHalalas/)).toBeInTheDocument()
    expect(screen.getByText(/Rows with the same name form one service/)).toBeInTheDocument()
    await pick('name,lineDescription,qty,unitPriceHalalas\r\nOil change,Labour,0.5,12000\r\n')
    await userEvent.click(screen.getByRole('button', { name: /Check file/ }))
    await waitFor(() => expect(importCsv).toHaveBeenCalledWith('canned-jobs', expect.stringContaining('Oil change'), true))
    /* Three rows read, one service: the button counts records, not rows. */
    expect(await screen.findByRole('button', { name: 'Import 1' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Staff' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Services and labour fees' })).not.toBeInTheDocument()
  })

  it('dry run with problems: lists each row error and keeps Import disabled', async () => {
    const importCsv = vi.fn().mockResolvedValue({
      entity: 'customers',
      dryRun: true,
      rows: 2,
      valid: 1,
      created: 0,
      errors: [{ line: 3, column: 'phone', message: 'not a phone number' }],
    })
    live.api = { importCsv, exportCsv: vi.fn() }
    await mount()
    await pick()
    await userEvent.click(screen.getByRole('button', { name: /Check file/ }))
    await waitFor(() => expect(importCsv).toHaveBeenCalledWith('customers', CSV, true))
    expect(await screen.findByText('not a phone number')).toBeInTheDocument()
    expect(screen.getByText('Dry run — nothing was written.', { exact: false })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Import/ })).toBeDisabled()
  })

  it('a clean dry run enables Import, which commits the same file', async () => {
    const importCsv = vi
      .fn()
      .mockResolvedValueOnce({ entity: 'customers', dryRun: true, rows: 1, valid: 1, created: 0, errors: [] })
      .mockResolvedValueOnce({ entity: 'customers', dryRun: false, rows: 1, valid: 1, created: 1, errors: [] })
    live.api = { importCsv, exportCsv: vi.fn() }
    await mount()
    await pick()
    await userEvent.click(screen.getByRole('button', { name: /Check file/ }))
    const commit = await screen.findByRole('button', { name: 'Import 1' })
    expect(commit).toBeEnabled()
    await userEvent.click(commit)
    await waitFor(() => expect(importCsv).toHaveBeenLastCalledWith('customers', CSV, false))
    expect(await screen.findByText('Import complete.', { exact: false })).toBeInTheDocument()
  })

  it('exports through the existing export route', async () => {
    const exportCsv = vi.fn().mockResolvedValue('name,phone\r\n')
    live.api = { importCsv: vi.fn(), exportCsv }
    await mount()
    await userEvent.click(screen.getByRole('button', { name: /Vehicles/ }))
    await waitFor(() => expect(exportCsv).toHaveBeenCalledWith('vehicles'))
  })

  it('shows a server refusal of the file', async () => {
    live.api = { importCsv: vi.fn().mockRejectedValue(new Error('unknown column "phnoe"')), exportCsv: vi.fn() }
    await mount()
    await pick('name,phnoe\r\nA,1\r\n')
    await userEvent.click(screen.getByRole('button', { name: /Check file/ }))
    expect(await screen.findByText('unknown column "phnoe"')).toBeInTheDocument()
  })
})
