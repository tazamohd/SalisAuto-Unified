import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { dryRunOdooChart, matchColumns, odooTypeOf, OdooFileError } from '@/screens/accounting/odoo-coa'

/** The Odoo chart-of-accounts dry run (finance-flow board 09).
 *
 *  The file is the reader's own Odoo export; nothing here calls Odoo and the
 *  dry run writes nothing. Rows are judged by the contract's `accountCreate`,
 *  so these tests pin what that judgement reports, and that Import stays
 *  refused while the server has no Odoo account import. */

const chart = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[] }))

vi.mock('@/data/useCollection', async () => {
  const actual = await vi.importActual<typeof import('@/data/useCollection')>('@/data/useCollection')
  return {
    ...actual,
    useWholeCollection: () => ({ data: chart.rows, isLoading: false, isError: false, error: null, refetch: () => undefined }),
  }
})

const HEADER = 'Code,Account Name,Type,Allow Reconciliation,Account Currency'

describe('odooTypeOf', () => {
  it('reads Odoo display labels, technical values and the legacy View', () => {
    expect(odooTypeOf('Bank and Cash')).toBe('asset_cash')
    expect(odooTypeOf('expenses')).toBe('expense')
    expect(odooTypeOf('asset_fixed')).toBe('asset_fixed')
    expect(odooTypeOf('البنك والنقد')).toBe('asset_cash')
    expect(odooTypeOf('View')).toBe('group')
    expect(odooTypeOf('Something else')).toBeNull()
  })
})

describe('matchColumns', () => {
  it('finds the export labels and the technical names, case-insensitively', () => {
    const found = matchColumns(['id', 'code', 'NAME', 'account_type'])
    expect(found.find((m) => m.column.field === 'externalId')?.header).toBe('id')
    expect(found.find((m) => m.column.field === 'name')?.header).toBe('NAME')
    expect(found.find((m) => m.column.field === 'reconcile')?.header).toBeNull()
  })
})

describe('dryRunOdooChart', () => {
  it('counts accounts and View groups and maps each type', () => {
    const run = dryRunOdooChart(
      [HEADER, '1,Assets,View,False,', '1101,Cash box,Bank and Cash,False,SAR', '5101,Rent,Expenses,False,'].join('\n'),
      [],
    )
    expect(run).toMatchObject({ rows: 3, accounts: 2, groups: 1, needDecision: 0, importable: 3 })
    expect(run.missing).toEqual([])
    expect(run.types.map((type) => [type.odoo, type.mapped])).toEqual([
      ['Bank and Cash', 'asset_cash'],
      ['Expenses', 'expense'],
      ['View', 'group'],
    ])
  })

  it('reports what needs a decision and what is kept', () => {
    const run = dryRunOdooChart(
      [
        HEADER,
        '1101,Cash,Bank and Cash,False,',
        '1101,Cash again,Bank and Cash,False,',
        '2101,Projects,Current Liabilities,False,',
        '2102,Projects,Current Liabilities,False,',
        '42,Sales heading,Income,False,',
        '4201,Sales,Income,False,',
        '9999,Odd,Mystery,False,',
        '1000,Held,Current Assets,False,',
        'bad code!,Bad,Expenses,False,',
        '5100,Flag,Expenses,maybe,',
      ].join('\n'),
      [{ code: '1000' }],
    )
    const kinds = Object.fromEntries(run.findings.map((finding) => [finding.kind, finding.codes]))
    expect(kinds['duplicate-code']).toEqual(['1101'])
    expect(kinds['duplicate-name']).toEqual(['2101', '2102'])
    expect(kinds['posting-at-group-level']).toEqual(['42'])
    expect(kinds['unknown-type']).toEqual(['9999'])
    expect(kinds['in-chart']).toEqual(['1000'])
    expect(kinds.invalid).toEqual(['bad code!'])
    expect(kinds['bad-boolean']).toEqual(['5100'])
    // Two duplicate codes, the unknown type, the clash, the bad code and the bad flag.
    expect(run.needDecision).toBe(6)
  })

  it('does not report an account met again under the same Odoo external ID', () => {
    const run = dryRunOdooChart(['ID,Code,Account Name,Type', '__export__.a_1,1000,Held,Current Assets'].join('\n'), [
      { code: '1000', odooExternalId: '__export__.a_1' },
    ])
    expect(run.findings).toEqual([])
  })

  it('stops at the mapping when a required column is missing', () => {
    const run = dryRunOdooChart('Code,Account Name\n1000,Cash', [])
    expect(run.missing.map((column) => column.field)).toEqual(['accountType'])
    expect(run.findings).toEqual([])
  })

  it('refuses a file that is not CSV', () => {
    expect(() => dryRunOdooChart('Code,"unterminated\n1', [])).toThrow(OdooFileError)
  })
})

describe('OdooImport screen', () => {
  it('runs the dry run on the chosen file and keeps Import refused', async () => {
    chart.rows = [{ _id: 'A1', code: '1000', name: 'Cash' }]
    const { OdooImport } = await import('@/screens/accounting/OdooImport')
    renderScreen(OdooImport, { role: 'accountant' })

    expect(screen.getByRole('heading', { level: 1, name: 'Import chart of accounts from Odoo' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Step 1 of 5: Upload — /)).toHaveAttribute('aria-current', 'step')
    expect(screen.getByRole('button', { name: /^Import/ })).toBeDisabled()

    const file = new File([[HEADER, '1000,Cash,Bank and Cash,False,SAR', '4101,Sales,Income,False,'].join('\n')], 'Account.csv', {
      type: 'text/csv',
    })
    fireEvent.change(screen.getByLabelText('Odoo export file (CSV)'), { target: { files: [file] } })

    await waitFor(() => expect(screen.getByText('Code already in your chart')).toBeInTheDocument())
    expect(screen.getByLabelText(/Step 3 of 5: Dry run — /)).toHaveAttribute('aria-current', 'step')
    expect(screen.getByText('asset_cash')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Dry-run report' })).toBeEnabled()
    expect(screen.getByRole('button', { name: /^Import/ })).toBeDisabled()
  })

  it('refuses a workbook with a pointer to CSV', async () => {
    const { OdooImport } = await import('@/screens/accounting/OdooImport')
    renderScreen(OdooImport, { role: 'accountant' })
    const file = new File(['PK'], 'Account.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    fireEvent.change(screen.getByLabelText('Odoo export file (CSV)'), { target: { files: [file] } })
    expect(await screen.findByText('The file could not be read')).toBeInTheDocument()
    expect(screen.getByLabelText(/Step 2 of 5: Map columns — /)).toHaveAttribute('aria-current', 'step')
  })
})
