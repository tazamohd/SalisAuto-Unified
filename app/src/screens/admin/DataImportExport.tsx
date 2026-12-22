import { useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  dataTransferApi,
  IMPORT_COLUMNS,
  IMPORT_ROW_LIMIT,
  type ImportEntityKey,
  type ImportResultView,
} from '@/data/repository'
import { downloadCsv } from '@/lib/csv'
import { IMPORT_TEMPLATES, importTemplateCsv, importTemplatesInOrder } from '@contract'

/** Data Import / Export (BLK-013, pack AH1).
 *
 *  Its operation log (`245 Customers imported`, "Total Imports: 142") was
 *  hardcoded, then an honest gap: no bulk import existed anywhere in the API.
 *  One exists now — `POST /data-import/:entity` — for the entities that are
 *  safe to import (flat master data with no derived money, lines or
 *  lifecycle: customers, vehicles, parts, and for migrations suppliers,
 *  warehouse zones, departments, employees, fleets, leads and tow providers).
 *  Each has a template, an example file and a column guide from the
 *  contract's template pack (`docs/data-import/`). The server parses the CSV (RFC 4180: quotes,
 *  escaped quotes, CRLF, a BOM), validates every row against the same contract
 *  schema a single create uses, and answers with each row's errors.
 *
 *  **The flow is dry run first.** "Check file" writes nothing and reports what
 *  would be created; "Import" is enabled only after a clean check of the same
 *  file, and is all-or-nothing on the server — one bad row and nothing lands.
 *  Every imported record is audit-logged as an import.
 *
 *  **Export** is the existing, audited `GET /{collection}/export`, gated on the
 *  export grant — reused, not rebuilt.
 *
 *  **What is absent, and named.** An operation history: every import and
 *  export is recorded in the audit log, which is where it is read (Audit Log),
 *  so no second, unaudited tally is kept here — and no count is shown. */

/** In migration order (`import-templates.ts` in the contract): zones before
 *  the parts put away in them, customers before the vehicles that name them. */
const GENERIC_ENTITIES: readonly ImportEntityKey[] = importTemplatesInOrder().map((template) => template.entity)
/* Service packages are not in the template pack (one row is one line of a
 * package, not a record), so the screen lists them after the generic ones. */
const ENTITIES: readonly ImportEntityKey[] = [...GENERIC_ENTITIES, 'canned-jobs']
const ENTITY_LABEL: Record<ImportEntityKey, string> = {
  warehouseZones: 'Warehouse zones',
  parts: 'Parts',
  suppliers: 'Suppliers',
  customers: 'Customers',
  vehicles: 'Vehicles',
  fleets: 'Fleet contracts',
  departments: 'Departments',
  employees: 'Employees',
  leads: 'Sales leads',
  towProviders: 'Tow providers',
  'canned-jobs': 'Services and labour fees',
}

/** The module each entity's rows live under — `GET /{collection}/export` is
 *  gated on that module's `x` grant, not on `admin` (`routes/collections.ts`). */
const ENTITY_MODULE: Record<ImportEntityKey, string> = {
  warehouseZones: 'inventory',
  parts: 'inventory',
  suppliers: 'procurement',
  customers: 'customers',
  vehicles: 'vehicles',
  fleets: 'customers',
  departments: 'departments',
  employees: 'hr',
  leads: 'crm',
  towProviders: 'jobcards',
  'canned-jobs': 'estimates',
}

/** What each column takes, in the session's language, from the contract's
 *  template pack — the same table the downloadable Excel templates are built
 *  from, so the guide on screen and the file agree. */
function ColumnGuide({ entity }: { entity: ImportEntityKey }) {
  const { t, rtl } = usePreferences()
  const template = entity === 'canned-jobs' ? undefined : IMPORT_TEMPLATES[entity]
  if (!template) return null
  return (
    <details className="rounded-lg border border-border">
      <summary className="cursor-pointer px-3 py-2 text-[12.5px] font-semibold text-heading">{t('What each column takes')}</summary>
      {template.dependsOn.length > 0 ? (
        <p className="m-0 flex items-start gap-1.5 px-3 pb-2 text-[12px] text-muted">
          <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0 text-salis-blue" />
          {t('Import these first:')} {template.dependsOn.map((key) => t(ENTITY_LABEL[key])).join(', ')}
        </p>
      ) : null}
      <div className="max-h-[320px] overflow-auto">
        <table className="w-full border-collapse text-[12.5px]">
          <caption className="sr-only">{t('What each column takes')}</caption>
          <thead>
            <tr>
              <th scope="col" className="px-3 py-2 text-start font-semibold text-muted">{t('Column')}</th>
              <th scope="col" className="px-3 py-2 text-start font-semibold text-muted">{t('Required')}</th>
              <th scope="col" className="px-3 py-2 text-start font-semibold text-muted">{t('What to enter')}</th>
            </tr>
          </thead>
          <tbody>
            {template.columns.map((column) => (
              <tr key={column.name} className="border-t border-border align-top">
                <td className="px-3 py-1.5 font-mono text-body" dir="ltr" translate="no">{column.name}</td>
                <td className="px-3 py-1.5 text-body">{column.required ? t('Yes') : t('No')}</td>
                <td className="px-3 py-1.5 text-body">
                  {rtl ? column.ar : column.en}
                  {column.allowed ? (
                    <span className="block text-muted">
                      {t('Allowed values:')}{' '}
                      <span dir="ltr" translate="no" className="font-mono">{column.allowed.join(', ')}</span>
                    </span>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

function ResultPanel({ result }: { result: ImportResultView }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-2" role="status">
      <p className="m-0 text-[13px] text-heading">
        {result.dryRun ? t('Dry run — nothing was written.') : t('Import complete.')}{' '}
        <span className="text-muted">
          {t('Rows read')}: <span dir="ltr" className="font-mono">{result.rows}</span>
          {' · '}
          {result.dryRun ? t('Would be created') : t('Created')}:{' '}
          <span dir="ltr" className="font-mono">{result.dryRun ? result.valid : result.created}</span>
          {' · '}
          {t('Problems')}: <span dir="ltr" className="font-mono">{result.errors.length}</span>
        </span>
      </p>
      {result.errors.length > 0 ? (
        <div className="max-h-[320px] overflow-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-[12.5px]">
            <caption className="sr-only">{t('Rows with problems')}</caption>
            <thead>
              <tr>
                <th scope="col" className="px-3 py-2 text-start font-semibold text-muted">{t('Line')}</th>
                <th scope="col" className="px-3 py-2 text-start font-semibold text-muted">{t('Column')}</th>
                <th scope="col" className="px-3 py-2 text-start font-semibold text-muted">{t('Problem')}</th>
              </tr>
            </thead>
            <tbody>
              {result.errors.map((error, index) => (
                <tr key={`${error.line}-${error.column}-${index}`} className="border-t border-border">
                  <td className="px-3 py-1.5 font-mono text-body" dir="ltr">{error.line}</td>
                  <td className="px-3 py-1.5 font-mono text-body" dir="ltr">{error.column ?? '—'}</td>
                  <td className="px-3 py-1.5 text-body" dir="ltr">{error.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  )
}

export function DataImportExport() {
  const { t } = usePreferences()
  /* Action-level RBAC (S3-3). A real import run requires `admin:c` on top of
   * the entity module's `c` (`routes/data-import.ts`), so the import card is
   * hidden without it — a dry run whose import can never follow is a dead end,
   * not a capability. Each export button requires its entity module's `x`. */
  const { can } = useSession()
  const mayImport = can('admin', 'c')
  const isMobile = useIsMobile()
  const [entity, setEntity] = useState<ImportEntityKey>('customers')
  const [fileName, setFileName] = useState<string | null>(null)
  const [csv, setCsv] = useState<string | null>(null)
  /** The dry run the Import button is allowed to follow — the same file, for the
   *  same entity, with no problems. Anything else and Import stays disabled. */
  const [checked, setChecked] = useState<{ entity: ImportEntityKey; csv: string; result: ImportResultView } | null>(null)
  const [committed, setCommitted] = useState<ImportResultView | null>(null)
  const [lastExport, setLastExport] = useState<ImportEntityKey>('customers')

  const dryRun = useMutation({
    mutationFn: (input: { entity: ImportEntityKey; csv: string }) => dataTransferApi!.importCsv(input.entity, input.csv, true),
    onSuccess: (result, input) => {
      setChecked({ entity: input.entity, csv: input.csv, result })
      setCommitted(null)
    },
  })
  const commit = useMutation({
    mutationFn: (input: { entity: ImportEntityKey; csv: string }) => dataTransferApi!.importCsv(input.entity, input.csv, false),
    onSuccess: (result) => {
      setCommitted(result)
      setChecked(null)
    },
  })
  const exporter = useMutation({
    mutationFn: async (target: ImportEntityKey) => {
      const text = await dataTransferApi!.exportCsv(target)
      downloadCsv(`${target}-${new Date().toISOString().slice(0, 10)}.csv`, text)
      return target
    },
  })

  const live = dataTransferApi !== null
  const cleanCheck =
    checked !== null && checked.entity === entity && checked.csv === csv && checked.result.errors.length === 0 && checked.result.valid > 0

  function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    setChecked(null)
    setCommitted(null)
    if (!file) {
      setFileName(null)
      setCsv(null)
      return
    }
    setFileName(file.name)
    void file.text().then(setCsv)
  }

  /* Service packages have no export route: they are imported, never exported. */
  const exportable = ENTITIES.filter((key) => key !== 'canned-jobs' && can(ENTITY_MODULE[key], 'x'))

  const importCard = !mayImport ? null : (
    <Card className="flex flex-col gap-3 p-4">
      <p className="m-0 font-display text-sm font-bold text-heading">{t('Import from CSV')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          size="md"
          value={entity}
          onChange={(e) => {
            setEntity(e.target.value as ImportEntityKey)
            setChecked(null)
            setCommitted(null)
          }}
          aria-label={t('What to import')}
        >
          {ENTITIES.map((key) => (
            <option key={key} value={key}>
              {t(ENTITY_LABEL[key])}
            </option>
          ))}
        </Select>
        {entity === 'canned-jobs' ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => downloadCsv(`${entity}-template.csv`, `${IMPORT_COLUMNS[entity].join(',')}
`)}
          >
            <Icon name="Download" size={14} />
            {t('Download template')}
          </Button>
        ) : (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => downloadCsv(`${entity}-template.csv`, importTemplateCsv(entity).replace(/^\uFEFF/, ''))}
            >
              <Icon name="Download" size={14} />
              {t('Download template')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => downloadCsv(`${entity}-example.csv`, importTemplateCsv(entity, { examples: true }).replace(/^\uFEFF/, ''))}
            >
              <Icon name="FileText" size={14} />
              {t('Download example')}
            </Button>
          </>
        )}
      </div>
      <ColumnGuide entity={entity} />
      {entity === 'canned-jobs' ? (
        <p className="m-0 text-[12px] text-muted">
          {t('One row per labour fee or part. Rows with the same name form one service; its price is the sum of its rows (qty × unitPriceHalalas). For a labour fee, qty is hours and unitPriceHalalas is the hourly rate.')}
        </p>
      ) : null}
      <p className="m-0 text-[12px] text-muted">
        {t('Accepted columns:')}{' '}
        <span dir="ltr" translate="no" className="font-mono text-body">
          {IMPORT_COLUMNS[entity].join(', ')}
        </span>
        {'. '}
        {t('Money is in halalas (18.40 SAR is 1840). From Excel, save as CSV UTF-8. Up to this many rows per file:')}{' '}
        <span dir="ltr" className="font-mono">{IMPORT_ROW_LIMIT}</span>
      </p>
      <label className="flex flex-col gap-1 text-[12.5px] text-body">
        {t('CSV file')}
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={pickFile}
          className="text-[12.5px] text-body file:me-3 file:cursor-pointer file:rounded file:border file:border-border file:bg-card file:px-3 file:py-1.5 file:text-heading"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={!live || csv === null || dryRun.isPending}
          onClick={() => csv !== null && dryRun.mutate({ entity, csv })}
        >
          <Icon name="SearchCheck" size={15} />
          {t('Check file (dry run)')}
        </Button>
        <Button
          disabled={!live || !cleanCheck || commit.isPending}
          onClick={() => csv !== null && commit.mutate({ entity, csv })}
        >
          <Icon name="Upload" size={15} />
          {cleanCheck && checked
            ? `${t('Import')} ${checked.result.valid}`
            : t('Import')}
        </Button>
      </div>
      {fileName ? (
        <p className="m-0 text-[12px] text-muted">
          {t('Selected file:')} <span dir="ltr" className="font-mono text-body">{fileName}</span>
        </p>
      ) : null}
      <p className="m-0 text-[12px] text-muted">
        {t('Import is enabled only after a dry run of the same file finds no problems. It is all-or-nothing: if any row fails, nothing is imported.')}
      </p>
      {dryRun.isPending || commit.isPending ? (
        <Loading label={t('Checking file…')} />
      ) : dryRun.error ? (
        <ErrorState
          title={t('Import failed')}
          description={dryRun.error.message}
          onRetry={() => csv !== null && dryRun.mutate({ entity, csv })}
        />
      ) : commit.error ? (
        <ErrorState
          title={t('Import failed')}
          description={commit.error.message}
          onRetry={() => csv !== null && commit.mutate({ entity, csv })}
        />
      ) : !csv && !checked && !committed ? (
        <EmptyState
          icon="FileUp"
          title={t('Select a CSV file to check')}
          description={t('Choose a file, run a dry run, then import if the check is clean.')}
        />
      ) : null}
      {committed ? <ResultPanel result={committed} /> : checked && checked.entity === entity ? <ResultPanel result={checked.result} /> : null}
    </Card>
  )

  const exportCard = exportable.length === 0 ? null : (
    <Card className="flex flex-col gap-3 p-4">
      <p className="m-0 font-display text-sm font-bold text-heading">{t('Export to CSV')}</p>
      <p className="m-0 text-[12px] text-muted">
        {t('Each export is the full set your role may see, with hidden fields left blank, and is recorded in the audit log.')}
      </p>
      <div className="flex flex-wrap gap-2">
        {exportable.map((key) => (
          <Button
            key={key}
            variant="outline"
            disabled={!live || exporter.isPending}
            onClick={() => {
              setLastExport(key)
              exporter.mutate(key)
            }}
          >
            <Icon name="Download" size={15} />
            {t(ENTITY_LABEL[key])}
          </Button>
        ))}
      </div>
      {exporter.isPending ? (
        <Loading inline label={t('Exporting')} />
      ) : exporter.error ? (
        <ErrorState
          title={t('Export failed')}
          description={exporter.error.message}
          onRetry={() => exporter.mutate(lastExport)}
        />
      ) : null}
    </Card>
  )

  const history = (
    <div className="flex flex-col gap-2">
      <p className="m-0 flex items-start gap-1.5 text-[12px] text-muted">
        <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        {t('Past imports and exports are recorded in the audit log, which is where to review them; this screen keeps no separate tally.')}
      </p>
      {can('accounting', 'c') || can('admin', 'c') ? (
        <Link
          to="/accounting/configuration/import-odoo"
          className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-salis-blue underline"
        >
          <Icon name="FileUp" size={13} />
          {t('Import from Odoo')}
        </Link>
      ) : null}
    </div>
  )

  const liveNote = live ? null : (
    <Card className="p-4">
      <p className="m-0 flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
        <Icon name="Info" size={14} className="flex-shrink-0 text-salis-blue" />
        {t('Import and export run on the server, and this build has no API connected:')}{' '}
        <span dir="ltr" translate="no" className="font-mono text-body">data-import</span>
      </p>
    </Card>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="ArrowUpDown" title={t('Import / Export')} subtitle={t('CSV with validation and a dry run')} />
        {liveNote}
        {importCard}
        {exportCard}
        {history}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="ArrowUpDown" title={t('Data Import / Export')} subtitle={t('CSV with validation and a dry run')} />
      {liveNote}
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        {importCard}
        {exportCard}
      </div>
      {history}
    </div>
  )
}
