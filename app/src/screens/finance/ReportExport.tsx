import { useState } from 'react'
import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { ExportCenter, type ExportFormat } from '@/components/ui/ExportCenter'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { API_URL, ENDPOINTS, getAccessToken, type CollectionKey } from '@/data/repository'
import { RepositoryError } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { ApiRequiredNotice } from '@/screens/marketing/crm-loyalty-ui'
import { downloadCsv, parseCsv, toCsv } from '../accounting/reporting'

/** Report export (ReportExport.dc.html) — pick a finance list, pick its
 *  columns, download it.
 *
 *  The rows are the whole list the API exports, and every money value is the
 *  display string the server formatted, so the file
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
 *  Rows come from the collection's own `GET …/export` — the route that walks
 *  the whole scoped set, needs the export (`x`) grant and writes the audit row
 *  a bulk egress must leave (collections.ts). The no-API build shows an
 *  unavailable notice instead of exporting fixture rows. */
async function everyRow(key: CollectionKey): Promise<readonly Record<string, unknown>[]> {
  const text = await fetchExportCsv(key)
  const { headers, rows } = parseCsv(text)
  return rows.map((cells) => Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ''])))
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

export function ReportExport() {
  const { t } = usePreferences()
  const [sourceKey, setSourceKey] = useState<CollectionKey>(SOURCES[0]!.key)
  const source = SOURCES.find((item) => item.key === sourceKey) ?? SOURCES[0]!

  if (!API_URL) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Export reports"
          titleEn="Export reports"
          subtitle="Download a finance list as CSV"
          breadcrumb={[{ label: t('Reports'), to: '/reports' }, { label: t('Export reports') }]}
        />
        <ApiRequiredNotice
          icon="Download"
          title="This screen needs the live API"
          description="Report export reads every row from the server. This build has no API, so no fixture rows are exported."
          endpoint="invoices/export · receipts/export · expenses/export · estimates/export"
        />
      </div>
    )
  }

  async function exportRows(_format: ExportFormat, keys: string[]) {
    if (keys.length === 0) throw new Error(t('Choose at least one column to export.'))
    const fields = source.fields.filter((field) => keys.includes(field.key))
    const rows = await everyRow(source.key)
    const empty = rows.length === 0
    if (empty) throw new Error(t('There are no rows to export for this report.'))
    const csv = toCsv(
      fields.map((field) => t(field.label)),
      rows.map((row) => fields.map((field) => row[field.key] ?? '')),
    )
    if (!downloadCsv(`${source.key}.csv`, csv)) {
      throw new Error(t('This browser could not save the file.'))
    }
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
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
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
        </div>
        <aside className="flex min-w-0 flex-[1_1_320px] flex-col">
          <Card padded className="flex flex-col gap-2">
            <Bilingual en="Scheduled delivery" as="h2" className="font-display text-xl font-bold text-heading" />
            <p className="m-0 flex items-start gap-2 text-sm text-body">
              <Icon name="Info" size={16} className="mt-0.5 flex-shrink-0 text-muted" />
              {t('Reports are exported on demand. The server does not send scheduled reports.')}
            </p>
          </Card>
        </aside>
      </div>
    </div>
  )
}
