import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { arabic, renderWithProviders } from './helpers/render'
import { BANK_STATEMENT_IMPORT_HEADER } from '@contract'

/** The bank statement import panel (finance F2-10).
 *
 *  `POST /bank-statements/import` is a spy, so what is under test is what the
 *  panel sends and what it says about the answer — never a network call. The
 *  three answers that matter are all different sentences: a dry run that found
 *  nothing wrong, an import that wrote its lines, and a file the server refused
 *  (422), which wrote nothing however many of its rows were in order. */

const api = vi.hoisted(() => ({ importStatement: vi.fn() }))

vi.mock('@/screens/finance/api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/screens/finance/api')>()
  return { ...mod, importBankStatement: api.importStatement }
})

const CSV = `${BANK_STATEMENT_IMPORT_HEADER}\n2026-05-04,Transfer in,REF-1,,480000,credit`

async function render(options: { role?: 'accountant' | 'owner'; language?: 'en' | 'ar' } = {}) {
  const { BankImportSection } = await import('@/screens/finance/BankImportSection')
  return renderWithProviders(<BankImportSection />, { role: options.role ?? 'accountant', language: options.language })
}

function type(csv: string) {
  fireEvent.change(screen.getByLabelText('Statement rows as CSV'), { target: { value: csv } })
}

beforeEach(() => {
  api.importStatement.mockReset()
})

describe('BankImportSection', () => {
  it('publishes the accepted column set rather than guessing at a bank’s own layout', async () => {
    await render()
    expect(screen.getByText(BANK_STATEMENT_IMPORT_HEADER.split(',').join(', '))).toBeInTheDocument()
  })

  it('says no feed is connected, because none is', async () => {
    await render()
    expect(
      screen.getByText(
        'No bank feed is connected, so lines are not fetched automatically. Import the statement your bank exports instead.',
      ),
    ).toBeInTheDocument()
  })

  it('checks a file without writing it, carrying the account typed once for the file', async () => {
    api.importStatement.mockResolvedValue({ dryRun: true, rows: 1, valid: 1, imported: 0, errors: [] })
    await render()
    fireEvent.change(screen.getByLabelText('Bank account'), { target: { value: 'SNB Current' } })
    type(CSV)
    fireEvent.click(screen.getByRole('button', { name: /Check the file/ }))
    await waitFor(() =>
      expect(api.importStatement).toHaveBeenCalledWith({ csv: CSV, bankAccount: 'SNB Current', dryRun: true }),
    )
    expect(await screen.findByText('The file is ready to import.')).toBeInTheDocument()
    expect(screen.getByText(/written/)).toBeInTheDocument()
  })

  it('writes the file when the import is asked for', async () => {
    api.importStatement.mockResolvedValue({ dryRun: false, rows: 1, valid: 1, imported: 1, errors: [] })
    await render()
    type(CSV)
    fireEvent.click(screen.getByRole('button', { name: /^Import$/ }))
    await waitFor(() => expect(api.importStatement).toHaveBeenCalledWith({ csv: CSV, bankAccount: undefined, dryRun: false }))
    expect(await screen.findByText('Statement imported.')).toBeInTheDocument()
  })

  it('calls a refused file refused, with the spreadsheet line of every bad row', async () => {
    /* The server's own 422 report: two rows read, one of them in order, and
     * nothing written. "Complete" would be a lie about a file that wrote no
     * line, which is why the panel has its own words for this. */
    api.importStatement.mockResolvedValue({
      dryRun: false,
      rows: 2,
      valid: 1,
      imported: 0,
      errors: [{ line: 3, column: null, message: 'this statement line is already imported' }],
    })
    await render()
    type(CSV)
    fireEvent.click(screen.getByRole('button', { name: /^Import$/ }))
    expect(await screen.findByText('The file was refused. Nothing was imported.')).toBeInTheDocument()
    expect(screen.getByText('this statement line is already imported')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('reads only for a role without accounting:c, and offers no import control', async () => {
    /* The owner holds `accounting: vax`: they may look at the column set and
     * check a file, and may not write one. */
    await render({ role: 'owner' })
    expect(screen.queryByRole('button', { name: /^Import$/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Check the file/ })).toBeInTheDocument()
  })

  it('renders in Arabic, the refusal included', async () => {
    api.importStatement.mockResolvedValue({
      dryRun: false,
      rows: 1,
      valid: 0,
      imported: 0,
      errors: [{ line: 2, column: 'bankAccount', message: 'name the bank account, either in this column or once for the whole file' }],
    })
    await render({ language: 'ar' })
    fireEvent.change(screen.getByLabelText(arabic('Statement rows as CSV')), { target: { value: CSV } })
    fireEvent.click(screen.getByRole('button', { name: new RegExp(arabic('Import')) }))
    expect(await screen.findByText(arabic('The file was refused. Nothing was imported.'))).toBeInTheDocument()
    expect(
      screen.getByText(arabic('name the bank account, either in this column or once for the whole file')),
    ).toBeInTheDocument()
  })
})
