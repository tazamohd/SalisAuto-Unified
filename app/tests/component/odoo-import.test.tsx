import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { OdooImport } from '@/screens/accounting/OdooImport'

/** Import from Odoo (finance F1-08, screen 09). The properties pinned: the five
 *  steps, the fixed column map, that Import stays disabled until a clean dry run
 *  of the same file, the findings with their action, a tie-out that adds up
 *  to the rows read, that an Excel upload is refused before it reaches the
 *  server (audit O2), and that renames of existing rows are opt-in through an
 *  unchecked-by-default checkbox (audit O1). */

const live = vi.hoisted(() => ({
  api: null as { importOdoo: ReturnType<typeof vi.fn> } | null,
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

const CSV = 'Code,Account Name,Type\r\n101001,Cash,Bank and Cash\r\n'

const RESULT = {
  entity: 'odoo-accounts',
  dryRun: true,
  commitAvailable: true,
  rows: 10,
  created: 6,
  groupsCreated: 2,
  updated: 0,
  unchanged: 0,
  skipped: 1,
  archived: 1,
  typeCounts: [
    { type: 'asset_cash', count: 3 },
    { type: 'view', count: 2 },
  ],
  findings: [
    {
      line: 4,
      ref: 'zzzz01',
      kind: 'archive_candidate',
      action: 'archive',
      message: { en: 'Looks like a default placeholder account.', ar: 'يبدو حسابًا افتراضيًا مؤقتًا.' },
    },
  ],
  errors: [],
}

beforeEach(() => {
  live.api = null
})

async function mount() {
  const { OdooImport } = await import('@/screens/accounting/OdooImport')
  return renderWithProviders(<OdooImport />, { role: 'owner' })
}

async function pick(csv = CSV, name = 'chart.csv') {
  const input = screen.getByLabelText('CSV file') as HTMLInputElement
  fireEvent.change(input, { target: { files: [new File([csv], name, { type: 'text/csv' })] } })
  await screen.findByText(name)
}

describe('OdooImport', () => {
  it('fixture build: names the endpoint and disables every action', async () => {
    await mount()
    expect(screen.getByText('data-import')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Check file/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Import$/ })).toBeDisabled()
  })

  it('shows the fixed column map for each tab, naming the columns that are not stored', async () => {
    await mount()
    expect(screen.getByText('Account Name')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Contacts' }))
    expect(screen.getByText('Company Registry')).toBeInTheDocument()
    expect(screen.getAllByText('Read, not stored').length).toBeGreaterThan(0)
  })

  it('dry run: counts, findings with their action, and Import follows only a clean check', async () => {
    const importOdoo = vi.fn().mockResolvedValue(RESULT)
    live.api = { importOdoo }
    await mount()
    await pick()
    await userEvent.click(screen.getByRole('button', { name: /Check file/ }))
    await screen.findByText(/nothing was written/)
    expect(importOdoo).toHaveBeenCalledWith('odoo-accounts', CSV, true)
    expect(screen.getByText('zzzz01')).toBeInTheDocument()
    expect(screen.getByText('Looks like a default placeholder account.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Import$/ })).toBeEnabled()
  })

  it('a dry run with problems lists them and keeps Import disabled', async () => {
    live.api = {
      importOdoo: vi.fn().mockResolvedValue({
        ...RESULT,
        errors: [{ line: 3, column: 'Type', message: 'unknown account type' }],
      }),
    }
    await mount()
    await pick()
    await userEvent.click(screen.getByRole('button', { name: /Check file/ }))
    expect(await screen.findByText('unknown account type')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Import$/ })).toBeDisabled()
  })

  it('P0-1: when the server says the commit is disabled, Import stays disabled and the notice shows in both languages', async () => {
    live.api = {
      importOdoo: vi.fn().mockResolvedValue({ ...RESULT, commitAvailable: false }),
    }
    await mount()
    await pick()
    await userEvent.click(screen.getByRole('button', { name: /Check file/ }))
    await screen.findByText(/nothing was written/)
    expect(screen.getByRole('button', { name: /^Import$/ })).toBeDisabled()
    /* Both languages, one note: the pair renders as one line with the
     * session's language leading (Bilingual inline). */
    const note = screen.getByText('Import is temporarily disabled while we improve it.').closest('p')!
    expect(note).toHaveTextContent('الاستيراد معطّل مؤقتًا أثناء تحسينه.')
  })

  it('import then tie-out: every bucket is listed and they add up to the rows read', async () => {
    const importOdoo = vi
      .fn()
      .mockResolvedValueOnce(RESULT)
      .mockResolvedValueOnce({ ...RESULT, dryRun: false })
    live.api = { importOdoo }
    await mount()
    await pick()
    await userEvent.click(screen.getByRole('button', { name: /Check file/ }))
    await screen.findByText(/nothing was written/)
    await userEvent.click(screen.getByRole('button', { name: /^Import$/ }))
    await waitFor(() => expect(importOdoo).toHaveBeenLastCalledWith('odoo-accounts', CSV, false, { applyRenames: false }))
    const tie = (await screen.findByText('Every row in the file is accounted for.')).closest('[role="status"]') as HTMLElement
    expect(within(tie).getByText('10 / 10')).toBeInTheDocument()
  })

  it('refuses an Excel file by its name without calling the server, and says to export CSV (audit O2)', async () => {
    const importOdoo = vi.fn().mockResolvedValue(RESULT)
    live.api = { importOdoo }
    await mount()
    await pick('PK\u0003\u0004zip-bytes', 'chart.xlsx')
    expect(await screen.findByRole('alert')).toHaveTextContent(/Excel workbook, not CSV/)
    expect(screen.getByRole('button', { name: /Check file/ })).toBeDisabled()
    expect(importOdoo).not.toHaveBeenCalled()
  })

  it('refuses an Excel file renamed to .csv by its ZIP magic bytes (audit O2)', async () => {
    live.api = { importOdoo: vi.fn().mockResolvedValue(RESULT) }
    await mount()
    await pick('PK\u0003\u0004zip-bytes', 'chart.csv')
    expect(await screen.findByRole('alert')).toHaveTextContent(/Excel workbook, not CSV/)
    expect(screen.getByRole('button', { name: /Check file/ })).toBeDisabled()
  })

  it('renames of existing rows are opt-in: the checkbox is unchecked by default and drives applyRenames (audit O1)', async () => {
    const renamed = {
      ...RESULT,
      findings: [
        {
          line: 2,
          ref: '10',
          kind: 'group_renamed',
          action: 'review',
          message: { en: 'The file renames an existing group (name "Cash and Bank" → "Operating Costs").', ar: 'يعيد الملف تسمية مجموعة موجودة.' },
        },
      ],
    }
    const importOdoo = vi
      .fn()
      .mockResolvedValue({ ...renamed, dryRun: false })
      .mockResolvedValueOnce(renamed)
    live.api = { importOdoo }
    await mount()
    await pick()
    await userEvent.click(screen.getByRole('button', { name: /Check file/ }))
    await screen.findByText(/nothing was written/)

    const checkbox = screen.getByRole('checkbox', { name: 'Apply the renames listed above' })
    expect(checkbox).not.toBeChecked()
    expect(screen.getByText(/keep their current names/)).toBeInTheDocument()
    /* Once in the findings table, once in the rename warning above Import. */
    expect(screen.getAllByText(/"Cash and Bank" → "Operating Costs"/).length).toBeGreaterThanOrEqual(2)

    await userEvent.click(screen.getByRole('button', { name: /^Import$/ }))
    await waitFor(() => expect(importOdoo).toHaveBeenLastCalledWith('odoo-accounts', CSV, false, { applyRenames: false }))
  })

  it('ticking the rename checkbox sends applyRenames: true (audit O1)', async () => {
    const renamed = {
      ...RESULT,
      findings: [
        {
          line: 2,
          ref: '10',
          kind: 'group_renamed',
          action: 'review',
          message: { en: 'The file renames an existing group.', ar: 'يعيد الملف تسمية مجموعة موجودة.' },
        },
      ],
    }
    const importOdoo = vi
      .fn()
      .mockResolvedValue({ ...renamed, dryRun: false })
      .mockResolvedValueOnce(renamed)
    live.api = { importOdoo }
    await mount()
    await pick()
    await userEvent.click(screen.getByRole('button', { name: /Check file/ }))
    await screen.findByText(/nothing was written/)
    await userEvent.click(screen.getByRole('checkbox', { name: 'Apply the renames listed above' }))
    await userEvent.click(screen.getByRole('button', { name: /^Import$/ }))
    await waitFor(() => expect(importOdoo).toHaveBeenLastCalledWith('odoo-accounts', CSV, false, { applyRenames: true }))
  })
})
