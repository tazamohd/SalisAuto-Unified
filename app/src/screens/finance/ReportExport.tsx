// Design: project/workshop-flow/ReportExport.dc.html
import { useState } from 'react'
import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { ExportCenter, type ExportFormat } from '@/components/ui/ExportCenter'
import { NotAvailableYet } from '@/components/ui/NotAvailableYet'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { API_URL, ENDPOINTS, getAccessToken, repository, type CollectionKey } from '@/data/repository'
import { MAX_PAGE_SIZE, RepositoryError, usePagedCollection } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { downloadCsv, parseCsv, toCsv } from '../accounting/reporting'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'

/** Report export (ReportExport.dc.html, .Dark, .Mobile, .Mobile.Dark) — pick a
 *  finance list, pick its columns, download it.
 *
 *  The board's three numbered sections are kept: 1. the report, 2. format and
 *  schedule, 3. recipients. Only the first is backed. The board's six fixed
 *  reports (VAT summary, parts turnover, …) do not exist as exports; the four
 *  finance lists the API can export do, so those are the choices.
 *
 *  The rows are the whole list the API exports (or the fixtures, without one), and
 *  every money value is the display string the server formatted, so the file
 *  carries server figures and no arithmetic made here. CSV only: there is no
 *  Excel or PDF writer in the app, and offering one would be a button that
 *  produces nothing.
 *
 *  Scheduled delivery and recipients are drawn as "not available yet", never
 *  as controls. The server has no report scheduler or recipient list; what one
 *  would need is written up as open questions in
 *  `docs/finance/report-scheduling.md`. */

type SourceKey = 'invoices' | 'receipts' | 'expenses' | 'estimates'

interface Source {
  key: SourceKey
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
async function everyRow(key: CollectionKey): Promise<readonly Record<string, unknown>[]> {
  if (API_URL) {
    const text = await fetchExportCsv(key)
    const { headers, rows } = parseCsv(text)
    return rows.map((cells) => Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ''])))
  }
  const collection = repository[key] as unknown as {
    list: (query: { page: number; pageSize: number }) => Promise<{ rows: readonly Record<string, unknown>[] }>
  }
  const gathered: Record<string, unknown>[] = []
  for (let page = 1; ; page += 1) {
    const result = await collection.list({ page, pageSize: MAX_PAGE_SIZE })
    gathered.push(...result.rows)
    if (result.rows.length < MAX_PAGE_SIZE) return gathered
  }
}

async function fetchExportCsv(key: CollectionKey): Promise<string> {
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
  return text
}

/** One numbered board section heading: the step, then the bilingual title. */
function SectionHeading({ id, step, en }: { id: string; step: number; en: string }) {
  return (
    <h2 id={id} className="m-0 flex items-baseline gap-1.5 font-display text-base font-bold text-heading">
      <span aria-hidden="true">{step}.</span>
      <Bilingual en={en} inline />
    </h2>
  )
}

export function ReportExport() {
  const { t } = usePreferences()
  /* The shell's phone app bar names the page; this screen draws no header of
   * its own above the page's `h1`. */
  useMobileAppBar({ title: t('Export reports') })
  const [sourceKey, setSourceKey] = useState<SourceKey>(SOURCES[0]!.key)
  const source = SOURCES.find((item) => item.key === sourceKey) ?? SOURCES[0]!

  /* How many rows the picked list holds: page 1 at one row, read for its
   * envelope's `total`. One read per list with its key spelled out, and only
   * the picked one enabled, so switching lists never fires the other three. */
  const countQuery = { pageSize: 1 }
  const counts = {
    invoices: usePagedCollection('invoices', countQuery, { enabled: sourceKey === 'invoices' }),
    receipts: usePagedCollection('receipts', countQuery, { enabled: sourceKey === 'receipts' }),
    expenses: usePagedCollection('expenses', countQuery, { enabled: sourceKey === 'expenses' }),
    estimates: usePagedCollection('estimates', countQuery, { enabled: sourceKey === 'estimates' }),
  }
  const count = counts[sourceKey]
  const page = count.data?.page
  /* A count past the server's ceiling is a lower bound (DEF-012). It is never
   * shown as an exact figure, so in that case it is not shown at all. */
  const exactTotal = page && !page.totalIsLowerBound ? page.total : undefined

  async function exportRows(_format: ExportFormat, keys: string[]) {
    if (keys.length === 0) throw new Error(t('Choose at least one column to export.'))
    const fields = source.fields.filter((field) => keys.includes(field.key))
    const rows = await everyRow(source.key)
    const csv = toCsv(
      fields.map((field) => t(field.label)),
      rows.map((row) => fields.map((field) => row[field.key] ?? '')),
    )
    if (!downloadCsv(`${source.key}.csv`, csv)) {
      throw new Error(t('This browser could not save the file.'))
    }
  }

  let exportPanel
  if (count.isLoading) {
    exportPanel = (
      <Card>
        <Loading label="Counting the rows…" rows={3} />
      </Card>
    )
  } else if (count.isError) {
    exportPanel = (
      <Card>
        <ErrorState title={t('The rows could not be counted')} onRetry={() => void count.refetch()} />
      </Card>
    )
  } else if (page && page.total === 0) {
    exportPanel = (
      <Card>
        <EmptyState
          icon="FileText"
          title="This list has no rows yet"
          description="There is nothing to export until the list holds a row."
        />
      </Card>
    )
  } else {
    /* Keyed by source so the column picks reset with it. */
    exportPanel = (
      <ExportCenter
        key={source.key}
        title={t(source.label)}
        description={t('Every row the list holds, with the columns you choose.')}
        formats={['csv']}
        columns={source.fields.map((field) => ({ key: field.key, label: t(field.label) }))}
        totalRows={exactTotal}
        onExport={exportRows}
      />
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Export reports"
        titleEn="Export reports"
        subtitle="Download a finance list as CSV"
        breadcrumb={[{ label: t('Reports'), to: '/reports' }, { label: t('Export reports') }]}
      />

      <div className="flex flex-wrap gap-6">
        <section aria-labelledby="report-export-report" className="flex min-w-0 flex-[1_1_320px] flex-col">
          <Card padded className="flex flex-col gap-3">
            <SectionHeading id="report-export-report" step={1} en="Report" />
            <div role="radiogroup" aria-labelledby="report-export-report" className="flex flex-col gap-2">
              {SOURCES.map((item) => {
                const isOn = item.key === source.key
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="radio"
                    aria-checked={isOn}
                    onClick={() => setSourceKey(item.key)}
                    className={cn(
                      'flex min-h-[52px] items-center gap-2.5 rounded-lg px-3 py-2 text-start text-sm font-medium transition-colors',
                      isOn
                        ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink'
                        : 'border border-border bg-card text-heading hover:border-salis-blue/40',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'box-border h-5 w-5 flex-shrink-0 rounded-full',
                        isOn ? 'border-[6px] border-salis-blue bg-card' : 'border-2 border-border-strong',
                      )}
                    />
                    <span className="min-w-0">{t(item.label)}</span>
                  </button>
                )
              })}
            </div>
          </Card>
        </section>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
          <section aria-labelledby="report-export-format">
            <Card padded className="flex flex-col gap-3">
              <SectionHeading id="report-export-format" step={2} en="Format and schedule" />
              <NotAvailableYet title={t('Excel and PDF')}>
                {t('Files are written as CSV. The app has no Excel or PDF writer.')}
              </NotAvailableYet>
              <NotAvailableYet title={t('Scheduled delivery')}>
                {t('Reports are exported on demand. The server does not send scheduled reports.')}
              </NotAvailableYet>
            </Card>
          </section>
          <section aria-labelledby="report-export-recipients">
            <Card padded className="flex flex-col gap-3">
              <SectionHeading id="report-export-recipients" step={3} en="Recipients" />
              <NotAvailableYet title={t('Recipients')}>
                {t('Reports are not emailed, so there is no recipient list.')}
              </NotAvailableYet>
            </Card>
          </section>
        </div>
      </div>

      {exportPanel}
    </div>
  )
}
