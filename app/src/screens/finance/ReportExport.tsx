// Design: project/workshop-flow/ReportExport.dc.html
// Design (phone): project/workshop-flow/ReportExport.Mobile.dc.html
import { useState } from 'react'
import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { ExportCenter, type ExportFormat } from '@/components/ui/ExportCenter'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, Loading } from '@/components/ui/States'
import { API_URL, ENDPOINTS, getAccessToken, repository, type CollectionKey } from '@/data/repository'
import { MAX_PAGE_SIZE, RepositoryError, usePagedCollection } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { BillingPhoneFrame } from './billing-phone-parts'
import { downloadCsv, parseCsv, toCsv } from '../accounting/reporting'

/** Report export (ReportExport.dc.html) — pick a finance list, pick its
 *  columns, download it.
 *
 *  The rows are the whole list the API exports (or the fixtures, without one), and
 *  every money value is the display string the server formatted, so the file
 *  carries server figures and no arithmetic made here. CSV only: there is no
 *  Excel or PDF writer in the app, and offering one would be a button that
 *  produces nothing.
 *
 *  Scheduled delivery is not offered. The server has no report scheduler or
 *  recipient list; what one would need is written up as open questions in
 *  `docs/finance/report-scheduling.md`. */

interface Source {
  key: CollectionKey
  label: string
  fields: readonly { key: string; label: string }[]
}

const SOURCES: readonly Source[] = [
  {
    key: 'invoices',
    label: 'Invoices',
    fields: [
      { key: 'id', label: 'Invoice' },
      { key: 'cust', label: 'Customer' },
      { key: 'due', label: 'Due' },
      { key: 'status', label: 'Status' },
      { key: 'amount', label: 'Total' },
    ],
  },
  {
    key: 'receipts',
    label: 'Receipts',
    fields: [
      { key: 'id', label: 'Receipt' },
      { key: 'date', label: 'Date' },
      { key: 'customer', label: 'Customer' },
      { key: 'invoice', label: 'Invoice' },
      { key: 'method', label: 'Method' },
      { key: 'amount', label: 'Amount' },
    ],
  },
  {
    key: 'expenses',
    label: 'Expenses',
    fields: [
      { key: 'id', label: 'Expense' },
      { key: 'date', label: 'Date' },
      { key: 'category', label: 'Category' },
      { key: 'vendor', label: 'Vendor' },
      { key: 'amount', label: 'Amount' },
    ],
  },
  {
    key: 'estimates',
    label: 'Quotes and estimates',
    fields: [
      { key: 'id', label: 'Estimate' },
      { key: 'cust', label: 'Customer' },
      { key: 'veh', label: 'Vehicle' },
      { key: 'status', label: 'Status' },
      { key: 'amount', label: 'Total' },
    ],
  },
]

/** Every row of the list, not its first page.
 *
 *  With an API the rows come from the collection's own `GET …/export` — the
 *  route that walks the whole scoped set, needs the export (`x`) grant and
 *  writes the audit row a bulk egress must leave (collections.ts). A single
 *  `list()` call would hand back one page of at most `MAX_PAGE_SIZE` rows and
 *  the file would silently stop there. Without an API (the fixture build) the
 *  fixture collection is walked page by page until a short page ends it. */
async function everyRow(key: CollectionKey): Promise<{ rows: readonly Record<string, unknown>[]; truncated: boolean }> {
  if (API_URL) {
    const { text, truncated } = await fetchExportCsv(key)
    const { headers, rows } = parseCsv(text)
    return {
      rows: rows.map((cells) => Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? '']))),
      truncated,
    }
  }
  const collection = repository[key] as unknown as {
    list: (query: { page: number; pageSize: number }) => Promise<{ rows: readonly Record<string, unknown>[] }>
  }
  const gathered: Record<string, unknown>[] = []
  for (let page = 1; ; page += 1) {
    const result = await collection.list({ page, pageSize: MAX_PAGE_SIZE })
    gathered.push(...result.rows)
    if (result.rows.length < MAX_PAGE_SIZE) return { rows: gathered, truncated: false }
  }
}

/** `truncated` is the server's `X-Export-Truncated` header: the list outgrew the
 *  bulk-egress ceiling and the file holds only its first rows. */
async function fetchExportCsv(key: CollectionKey): Promise<{ text: string; truncated: boolean }> {
  const headers = new Headers({ accept: 'text/csv' })
  const token = getAccessToken()
  if (token) headers.set('authorization', `Bearer ${token}`)
  let response: Response
  try {
    response = await fetch(`${API_URL.replace(/\/$/, '')}/${ENDPOINTS[key]}/export`, { headers, credentials: 'include' })
  } catch {
    throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
  }
  const text = await response.text()
  if (!response.ok) {
    let message = `Export failed with status ${response.status}.`
    try {
      message = (JSON.parse(text) as { error?: { message?: string } }).error?.message ?? message
    } catch {
      /* Not an error envelope; keep the status line. */
    }
    throw new RepositoryError(response.status === 403 ? 'forbidden' : 'internal', message, { status: response.status })
  }
  return { text, truncated: response.headers.get('X-Export-Truncated') === 'true' }
}

export function ReportExport() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [sourceKey, setSourceKey] = useState<CollectionKey>(SOURCES[0]!.key)
  const source = SOURCES.find((item) => item.key === sourceKey) ?? SOURCES[0]!
  /* One read of a single row per list: only the picked list's is enabled, and
   * its page total is the number of rows the export will carry. */
  const counts = {
    invoices: usePagedCollection('invoices', { pageSize: 1 }, { enabled: sourceKey === 'invoices' }),
    receipts: usePagedCollection('receipts', { pageSize: 1 }, { enabled: sourceKey === 'receipts' }),
    expenses: usePagedCollection('expenses', { pageSize: 1 }, { enabled: sourceKey === 'expenses' }),
    estimates: usePagedCollection('estimates', { pageSize: 1 }, { enabled: sourceKey === 'estimates' }),
  } as const
  const count = counts[source.key as keyof typeof counts]

  async function exportRows(_format: ExportFormat, keys: string[]) {
    if (keys.length === 0) throw new Error(t('Choose at least one column to export.'))
    const fields = source.fields.filter((field) => keys.includes(field.key))
    const { rows, truncated } = await everyRow(source.key)
    const csv = toCsv(
      fields.map((field) => t(field.label)),
      rows.map((row) => fields.map((field) => row[field.key] ?? '')),
    )
    if (!downloadCsv(`${source.key}.csv`, csv)) {
      throw new Error(t('This browser could not save the file.'))
    }
    if (truncated) {
      throw new Error(t('The file was saved but is incomplete: the list is larger than one export allows. Narrow the list and export again.'))
    }
  }

  /* Scheduled and mailed delivery, which the board draws, has no scheduler or
   * outbound mail behind it, so it is not offered; the export is on demand. */
  const body = (
    <div className="flex min-w-0 flex-col gap-6">
        <Card padded className="flex flex-col gap-2">
          <label htmlFor="report-export-source" className="flex flex-col gap-1.5">
            <Bilingual en="Report" size="sm" />
            <Select
              id="report-export-source"
              value={source.key}
              onChange={(event) => setSourceKey(event.target.value as CollectionKey)}
            >
              {SOURCES.map((item) => (
                <option key={item.key} value={item.key}>
                  {t(item.label)}
                </option>
              ))}
            </Select>
          </label>
          {count.isLoading ? (
            <Loading inline label="Counting the rows..." />
          ) : count.isError ? (
            <p role="alert" className="m-0 text-xs text-orange-ink">
              {t('The number of rows could not be read.')}
            </p>
          ) : count.data && count.data.page.total === 0 ? (
            <EmptyState
              icon="FileText"
              title="This list has no rows yet"
              description="An export of it would be an empty file. Pick another list, or come back once it holds records."
            />
          ) : count.data ? (
            <p className="m-0 text-xs text-muted">
              {`${count.data.page.total}${count.data.page.totalIsLowerBound ? '+' : ''} ${t('rows in this list')}`}
            </p>
          ) : null}
        </Card>
        {/* Keyed by source so the column picks reset with it. */}
        <ExportCenter
          key={source.key}
          title={t(source.label)}
          description={t('Every row the list holds, with the columns you choose.')}
          formats={['csv']}
          columns={source.fields.map((field) => ({ key: field.key, label: t(field.label) }))}
          onExport={exportRows}
        />
        {/* Scheduled and mailed delivery, which the board draws, has no scheduler
         *  or outbound mail behind it; the screen says so instead of offering it. */}
        <Card padded className="flex flex-col gap-2">
          <Bilingual en="Scheduled delivery" as="h2" className="font-display text-xl font-bold text-heading" />
          <p className="m-0 flex items-start gap-2 text-sm text-body">
            <Icon name="Info" size={16} className="mt-0.5 flex-shrink-0 text-muted" />
            {t('Reports are exported on demand. The server does not send scheduled reports.')}
          </p>
        </Card>
    </div>
  )

  if (isMobile) {
    /* `/report-export` is in `OWNS_MOBILE_CHROME` (ReportExport.Mobile). */
    return (
      <BillingPhoneFrame backTo="/reports" title="Export reports">
        {body}
      </BillingPhoneFrame>
    )
  }

  return (
    <div className="flex max-w-[1240px] flex-col gap-6">
      <PageHeader
        title="Export reports"
        titleEn="Export reports"
        subtitle="Download a finance list as CSV"
        breadcrumb={[{ label: t('Reports'), to: '/reports' }, { label: t('Export reports') }]}
      />
      {body}
    </div>
  )
}
