import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DataTable, TableFooter, type Column } from '@/components/ui/DataTable'
import { EmptyState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

interface Job {
  id: string
  customer: string
  status: string
}

const JOBS: Job[] = [
  { id: 'JC-A3F8B2C1', customer: 'Ahmed Al-Rashid', status: 'in_progress' },
  { id: 'JC-B7D2E9F4', customer: 'Noura Al-Qahtani', status: 'pending' },
  { id: 'JC-C1A5F8B3', customer: 'Faisal Al-Harbi', status: 'completed' },
]

const COLUMNS: Column<Job>[] = [
  { header: 'Job ID', cell: (job) => job.id, code: true },
  { header: 'Customer', cell: (job) => job.customer },
  { header: 'Status', cell: (job) => job.status },
]

function table(rows: Job[] = JOBS, props: Partial<Parameters<typeof DataTable<Job>>[0]> = {}) {
  return (
    <DataTable<Job>
      columns={COLUMNS}
      rows={rows}
      rowKey={(job) => job.id}
      mobileCard={(job) => (
        <>
          <MobileCardHeader title={job.id} code trailing={job.status} />
          <MobileCardRow label="Customer">{job.customer}</MobileCardRow>
        </>
      )}
      {...props}
    />
  )
}

describe('DataTable — desktop', () => {
  it('renders one row per record under translated headers', () => {
    renderWithProviders(table())
    expect(screen.getAllByRole('row')).toHaveLength(JOBS.length + 1)
    for (const job of JOBS) expect(screen.getByText(job.customer)).toBeInTheDocument()
    for (const column of COLUMNS) {
      expect(screen.getByRole('columnheader', { name: column.header })).toBeInTheDocument()
    }
  })

  it('pins a code column LTR and monospaced so Arabic cannot reorder an id', () => {
    renderWithProviders(table(), { language: 'ar' })
    const cell = screen.getByText('JC-A3F8B2C1').closest('td') as HTMLElement
    expect(cell).toHaveAttribute('dir', 'ltr')
    expect(cell.className).toContain('font-mono')
    // A non-code column inherits the page direction instead.
    expect(screen.getByText(arabic('Ahmed Al-Rashid')).closest('td')).not.toHaveAttribute('dir')
  })

  it('shows a real empty state instead of a headed table with no body', () => {
    renderWithProviders(
      table([], { empty: <EmptyState title="No job cards yet" description="Open one to start." /> })
    )
    expect(screen.queryAllByRole('row')).toHaveLength(2) // header + the empty cell's row
    expect(screen.getByText('No job cards yet')).toBeInTheDocument()
    expect(screen.getByText('Open one to start.')).toBeInTheDocument()
  })

  it('falls back to its own empty copy when the screen supplies none', () => {
    renderWithProviders(table([]))
    expect(screen.getByText('No results')).toBeInTheDocument()
  })

  it('shows placeholders while loading, and no data rows', () => {
    const { container } = renderWithProviders(table(JOBS, { loading: true }))
    expect(screen.queryByText('Ahmed Al-Rashid')).not.toBeInTheDocument()
    expect(container.querySelectorAll('[class*="pulse"]').length).toBeGreaterThan(0)
    // The header stays put so the column widths do not jump when data lands.
    expect(screen.getByRole('columnheader', { name: 'Job ID' })).toBeInTheDocument()
  })

  it('renders a footer summary under the table', () => {
    renderWithProviders(table(JOBS, { footer: <TableFooter summary="Showing 1–3 of 3" /> }))
    expect(screen.getByText('Showing 1–3 of 3')).toBeInTheDocument()
  })
})

describe('DataTable — keyboard reachable rows', () => {
  // Rows keep their native, implicit `row` role (named explicitly once
  // `onRowClick` is set) rather than `role="button"` — an Actions column can
  // render real `<button>`s inside the row, and a widget role must not
  // contain another interactive widget as a descendant (axe's
  // `nested-interactive` rule). `tabIndex` and the Enter/Space handler are
  // what carry keyboard reachability, not the role.
  function dataRows() {
    return screen.getAllByRole('row').filter((row) => row.getAttribute('tabindex') === '0')
  }

  it('opens a row with Enter and with Space, not only with a click', async () => {
    const user = userEvent.setup()
    const onRowClick = vi.fn()
    renderWithProviders(table(JOBS, { onRowClick }))

    const rows = dataRows()
    expect(rows).toHaveLength(JOBS.length)

    await user.tab()
    expect(rows[0]).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onRowClick).toHaveBeenCalledWith(JOBS[0])

    await user.tab()
    expect(rows[1]).toHaveFocus()
    await user.keyboard(' ')
    expect(onRowClick).toHaveBeenCalledWith(JOBS[1])
    expect(onRowClick).toHaveBeenCalledTimes(2)

    await user.click(rows[2])
    expect(onRowClick).toHaveBeenCalledWith(JOBS[2])
  })

  it('leaves rows out of the tab order when there is nothing to open', async () => {
    const user = userEvent.setup()
    renderWithProviders(table())
    expect(dataRows()).toHaveLength(0)
    await user.tab()
    expect(document.body).toHaveFocus()
  })

  it('never nests a real button inside a row carrying an interactive role', () => {
    // The regression this pins: a row that is itself `role="button"` while an
    // Actions cell renders a real `<button>` is invalid ARIA even though it
    // was fully keyboard-operable — the bug this test guards against.
    const onRowClick = vi.fn()
    const columns: Column<Job>[] = [
      ...COLUMNS,
      {
        header: 'Actions',
        cell: () => <button type="button">View</button>,
      },
    ]
    renderWithProviders(table(JOBS, { onRowClick, columns }))
    for (const row of dataRows()) {
      expect(row).not.toHaveAttribute('role', 'button')
    }
  })
})

describe('DataTable — mobile card layout', () => {
  it('replaces the table with the designed card list below 860px', () => {
    setViewportWidth(390)
    renderWithProviders(table())
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    for (const job of JOBS) {
      expect(screen.getByText(job.id)).toBeInTheDocument()
      expect(screen.getByText(job.customer)).toBeInTheDocument()
    }
    // The row label the table carried in its header comes back on the card.
    expect(screen.getAllByText('Customer')).toHaveLength(JOBS.length)
  })

  it('keeps the footer when no row matches, as the desktop table does', () => {
    setViewportWidth(390)
    renderWithProviders(table([], { footer: <TableFooter summary="Closing balance 9,999.00 SAR" /> }))
    expect(screen.getByText('Closing balance 9,999.00 SAR')).toBeInTheDocument()
  })

  it('keeps the table when the screen gave no card design', () => {
    setViewportWidth(390)
    renderWithProviders(
      <DataTable<Job> columns={COLUMNS} rows={JOBS} rowKey={(job) => job.id} />
    )
    expect(screen.getByRole('table')).toBeInTheDocument()
  })

  it('makes each card tappable when rows open something', async () => {
    const user = userEvent.setup()
    const onRowClick = vi.fn()
    setViewportWidth(390)
    renderWithProviders(table(JOBS, { onRowClick }))

    const cards = screen.getAllByRole('button')
    expect(cards).toHaveLength(JOBS.length)
    await user.click(cards[1])
    expect(onRowClick).toHaveBeenCalledWith(JOBS[1])
  })

  it('shows the same empty and loading states as the table', () => {
    setViewportWidth(390)
    const { unmount } = renderWithProviders(
      table([], { empty: <EmptyState title="No job cards yet" /> })
    )
    expect(screen.getByText('No job cards yet')).toBeInTheDocument()
    unmount()

    const { container } = renderWithProviders(table(JOBS, { loading: true }))
    expect(screen.queryByText('Ahmed Al-Rashid')).not.toBeInTheDocument()
    expect(container.querySelectorAll('[class*="pulse"]').length).toBeGreaterThan(0)
  })

  it('switches layouts live when the viewport crosses the breakpoint', () => {
    function Harness() {
      const [rows] = useState(JOBS)
      return table(rows)
    }
    renderWithProviders(<Harness />)
    expect(screen.getByRole('table')).toBeInTheDocument()

    act(() => setViewportWidth(390))
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    act(() => setViewportWidth(1280))
    expect(screen.getByRole('table')).toBeInTheDocument()
  })

  it('renders every row of the card list, not a truncated one', () => {
    setViewportWidth(430)
    const { container } = renderWithProviders(table())
    const list = container.querySelector('[class*="flex-col"]') as HTMLElement
    for (const job of JOBS) expect(within(list).getByText(job.id)).toBeInTheDocument()
  })
})

describe('DataTable — sortable headers', () => {
  interface Bill {
    id: string
    customer: string
    total: number
  }
  const BILLS: Bill[] = [
    { id: 'JC-26-04181', customer: 'Faisal', total: 154_675 },
    { id: 'JC-26-04182', customer: 'Ahmed', total: 48_000 },
    { id: 'JC-26-04183', customer: 'Noura', total: 231_000 },
  ]
  const SORTABLE: Column<Bill>[] = [
    { header: 'Job ID', cell: (b) => b.id, kind: 'id' },
    { header: 'Customer', cell: (b) => b.customer, sortKey: 'customer', sortValue: (b) => b.customer },
    { header: 'Total', cell: (b) => b.total, kind: 'money', sortKey: 'total', sortValue: (b) => b.total },
  ]
  const customerOrder = () =>
    screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[1].textContent)

  it('puts a real button inside <th aria-sort> and cycles ascending → descending', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <DataTable<Bill> columns={SORTABLE} rows={BILLS} rowKey={(b) => b.id} />
    )
    const customer = screen.getByRole('columnheader', { name: 'Customer' })
    const total = screen.getByRole('columnheader', { name: 'Total' })
    // Sortable but unsorted columns say so; a plain column carries no aria-sort.
    expect(customer).toHaveAttribute('aria-sort', 'none')
    expect(total).toHaveAttribute('aria-sort', 'none')
    expect(screen.getByRole('columnheader', { name: 'Job ID' })).not.toHaveAttribute('aria-sort')

    const button = within(customer).getByRole('button', { name: 'Customer' })
    await user.click(button)
    expect(customer).toHaveAttribute('aria-sort', 'ascending')
    expect(total).toHaveAttribute('aria-sort', 'none')
    expect(customerOrder()).toEqual(['Ahmed', 'Faisal', 'Noura'])

    await user.click(button)
    expect(customer).toHaveAttribute('aria-sort', 'descending')
    expect(customerOrder()).toEqual(['Noura', 'Faisal', 'Ahmed'])

    // Moving to another column starts it ascending and resets the first.
    await user.click(within(total).getByRole('button'))
    expect(total).toHaveAttribute('aria-sort', 'ascending')
    expect(customer).toHaveAttribute('aria-sort', 'none')
    expect(customerOrder()).toEqual(['Ahmed', 'Faisal', 'Noura'])
  })

  it('reports the sort and leaves the order alone when the server sorts', async () => {
    const user = userEvent.setup()
    const onSortChange = vi.fn()
    const serverSorted: Column<Bill>[] = [
      { header: 'Customer', cell: (b) => b.customer, sortKey: 'customer' },
    ]
    renderWithProviders(
      <DataTable<Bill>
        columns={serverSorted}
        rows={BILLS}
        rowKey={(b) => b.id}
        sort={{ key: 'customer', direction: 'descending' }}
        onSortChange={onSortChange}
      />
    )
    const header = screen.getByRole('columnheader', { name: 'Customer' })
    expect(header).toHaveAttribute('aria-sort', 'descending')
    await user.click(within(header).getByRole('button'))
    expect(onSortChange).toHaveBeenCalledWith({ key: 'customer', direction: 'ascending' })
    // Controlled: the table shows what the screen passed until the screen changes it.
    expect(header).toHaveAttribute('aria-sort', 'descending')
    expect(
      screen.getAllByRole('row').slice(1).map((row) => within(row).getByRole('cell').textContent)
    ).toEqual(['Faisal', 'Ahmed', 'Noura'])
  })

  it('renders ids, plates and halala totals by column kind, LTR', () => {
    const columns: Column<Bill & { plate: string }>[] = [
      { header: 'Job ID', cell: (b) => b.id, kind: 'id', to: (b) => `/jobs/${b.id}` },
      { header: 'Plate', cell: (b) => b.plate, kind: 'plate' },
      { header: 'Total', cell: (b) => b.total, kind: 'money' },
    ]
    renderWithProviders(
      <DataTable
        columns={columns}
        rows={[{ ...BILLS[0], plate: 'RUH 4821' }]}
        rowKey={(b) => b.id}
      />,
      { language: 'ar' }
    )
    const id = screen.getByRole('link', { name: 'JC-26-04181' })
    expect(id).toHaveAttribute('href', '/jobs/JC-26-04181')
    expect(id).toHaveAttribute('dir', 'ltr')
    expect(screen.getByText('RUH 4821')).toHaveAttribute('dir', 'ltr')
    const total = screen.getByText('1,546.75 SAR')
    expect(total).toHaveAttribute('dir', 'ltr')
    // The total sits at the cell's end edge — the left, in RTL — while the
    // cell itself keeps the page direction.
    const cell = total.closest('td') as HTMLElement
    expect(cell.className).toContain('text-end')
    expect(cell).not.toHaveAttribute('dir')
  })

  it('stacks the English under an Arabic header without changing its name', () => {
    renderWithProviders(table(), { language: 'ar' })
    const header = screen.getByRole('columnheader', { name: arabic('Customer') })
    expect(header).toHaveTextContent('Customer')
  })
})

describe('DataTable — selection and the bulk bar', () => {
  function Selectable({ onAssign }: { onAssign: () => void }) {
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
    return table(JOBS, {
      onRowClick: () => {
        throw new Error('ticking a row must not open it')
      },
      selection: { selected, onChange: setSelected, actions: [{ label: 'Assign technician', onClick: onAssign }] },
    })
  }

  it('shows the navy bar with the count once a row is ticked, and Clear empties it', async () => {
    const user = userEvent.setup()
    const onAssign = vi.fn()
    renderWithProviders(<Selectable onAssign={onAssign} />)
    expect(screen.queryByRole('region', { name: 'Bulk actions' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('checkbox', { name: `Select ${JOBS[1].id}` }))
    const bar = screen.getByRole('region', { name: 'Bulk actions' })
    expect(bar).toHaveTextContent('1')
    expect(bar).toHaveTextContent('selected')

    await user.click(within(bar).getByRole('button', { name: 'Assign technician' }))
    expect(onAssign).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('checkbox', { name: 'Select all' }))
    expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(JOBS.length + 1)
    expect(within(screen.getByRole('region', { name: 'Bulk actions' })).getByText('3')).toBeInTheDocument()

    await user.click(within(screen.getByRole('region', { name: 'Bulk actions' })).getByRole('button', { name: 'Clear' }))
    expect(screen.queryByRole('region', { name: 'Bulk actions' })).not.toBeInTheDocument()
    expect(screen.queryAllByRole('checkbox', { checked: true })).toHaveLength(0)
  })

  it('offers Clear filters on the designed empty row', async () => {
    const user = userEvent.setup()
    const onClearFilters = vi.fn()
    renderWithProviders(
      table([], {
        emptyState: { title: 'No job cards match', description: 'Check the plate or job number.', onClearFilters },
      })
    )
    expect(screen.getByText('No job cards match')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(onClearFilters).toHaveBeenCalledTimes(1)
  })
})
