import { useMemo, useState } from 'react'
import { FeatureHeader, Section } from '@/components/shell/FeatureScreen'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useCreate, useDelete, type RowOf } from '@/data/useCollection'
import { useToast } from '@/components/ui/Toast'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { isLive, type CollectionKey } from '@/data/repository'
import { DateRangeFilter, ExportPrintActions, ServerScopeNote } from '../ReportControls'
import { useWorkshopTimeZone } from '@/lib/workshopTimeZone'
import { inDateRange, issuedInRange, rowDateIso } from '../reporting'
import { downloadCsv, toCsv } from '@/lib/csv'
import { moneyText } from '@/components/ui/Money'

/* ═══════════════════════════════════════ CustomReports — builder ═════════ */

interface SourceField {
  key: string
  label: string
  code?: boolean
}

interface ReportSource {
  key: CollectionKey
  /** The module the server gates this collection's read on. */
  module: string
  label: string
  icon: string
  dateKey?: string
  fields: readonly SourceField[]
}

/** Builder sources present the fields the server already formatted — the money
 *  values are display strings the API produced, so the builder displays and
 *  exports server figures without doing any arithmetic of its own. */
const SOURCES: readonly ReportSource[] = [
  {
    key: 'invoices',
    module: 'invoices',
    label: 'Invoices',
    icon: 'FileText',
    dateKey: 'issuedAt',
    fields: [
      { key: 'id', label: 'Invoice', code: true },
      { key: 'cust', label: 'Customer' },
      { key: 'due', label: 'Due' },
      { key: 'status', label: 'Status' },
      { key: 'amount', label: 'Total' },
    ],
  },
  {
    key: 'expenses',
    module: 'expenses',
    label: 'Expenses',
    icon: 'Receipt',
    fields: [
      { key: 'id', label: 'Expense', code: true },
      { key: 'date', label: 'Date' },
      { key: 'category', label: 'Category' },
      { key: 'vendor', label: 'Vendor' },
      { key: 'amount', label: 'Amount' },
      { key: 'status', label: 'Status' },
    ],
  },
  {
    key: 'journalEntries',
    module: 'accounting',
    label: 'Journal entries',
    icon: 'BookOpen',
    fields: [
      { key: 'id', label: 'Entry', code: true },
      { key: 'date', label: 'Date' },
      { key: 'ref', label: 'Reference', code: true },
      { key: 'narration', label: 'Narration' },
      { key: 'debit', label: 'Debit' },
      { key: 'credit', label: 'Credit' },
      { key: 'status', label: 'Status' },
    ],
  },
  {
    key: 'receipts',
    module: 'payments',
    label: 'Receipts',
    icon: 'Wallet',
    dateKey: 'receiptDate',
    fields: [
      { key: 'id', label: 'Receipt', code: true },
      { key: 'date', label: 'Date' },
      { key: 'customer', label: 'Customer' },
      { key: 'invoice', label: 'Invoice', code: true },
      { key: 'method', label: 'Method' },
      { key: 'amount', label: 'Amount' },
      { key: 'status', label: 'Status' },
    ],
  },
  {
    key: 'chartOfAccounts',
    module: 'accounting',
    label: 'Chart of accounts',
    icon: 'Landmark',
    fields: [
      { key: 'code', label: 'Code', code: true },
      { key: 'name', label: 'Name' },
      { key: 'type', label: 'Type' },
      { key: 'balance', label: 'Balance' },
    ],
  },
]

export function CustomReports() {
  const { t } = usePreferences()
  const { can } = useSession()
  /* Only the sources this role may read: any other fails with a refusal. */
  const sources = SOURCES.filter((s) => can(s.module, 'v'))
  return sources.length === 0 ? (
    <EmptyState
      icon="Table"
      title={t('No report source is open to your role')}
      description={t('This page reports on invoices, expenses, receipts and the ledger.')}
    />
  ) : (
    <ReportBuilder sources={sources} />
  )
}

function ReportBuilder({ sources }: { sources: readonly ReportSource[] }) {
  const { t } = usePreferences()
  const toast = useToast()
  const isMobile = useIsMobile()
  const [sourceKey, setSourceKey] = useState<CollectionKey>(sources[0].key)
  const source = sources.find((s) => s.key === sourceKey) ?? sources[0]

  const [selected, setSelected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(source.fields.map((field) => [field.key, true])),
  )
  const [query, setQuery] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const { data: rows = [], isLoading, error, refetch } = useCollection(sourceKey)

  const chooseSource = (next: CollectionKey) => {
    setSourceKey(next)
    const nextSource = sources.find((s) => s.key === next) ?? sources[0]
    setSelected(Object.fromEntries(nextSource.fields.map((field) => [field.key, true])))
    setQuery('')
  }

  const activeFields = source.fields.filter((field) => selected[field.key])

  /** The builder's current definition, as a JSON object the server persists and
   *  hands back — no money, just the source, the chosen columns and the range. */
  const definition = useMemo(
    () => ({
      source: sourceKey,
      columns: activeFields.map((field) => field.key),
      query: query || undefined,
      from: from || undefined,
      to: to || undefined,
    }),
    [sourceKey, activeFields, query, from, to],
  )

  /** Applies a saved definition back onto the builder. */
  const loadDefinition = (row: RowOf<'savedReports'>) => {
    const def = (row.definition ?? {}) as {
      source?: string
      columns?: string[]
      query?: string
      from?: string
      to?: string
    }
    const nextKey = (def.source as CollectionKey) ?? sourceKey
    const nextSource = sources.find((s) => s.key === nextKey)
    if (!nextSource) {
      toast.show({ title: t('Your role cannot read this report’s source'), error: true })
      return
    }
    setSourceKey(nextSource.key)
    const cols = new Set(def.columns ?? nextSource.fields.map((f) => f.key))
    setSelected(Object.fromEntries(nextSource.fields.map((field) => [field.key, cols.has(field.key)])))
    setQuery(def.query ?? '')
    setFrom(def.from ?? '')
    setTo(def.to ?? '')
  }

  const timeZone = useWorkshopTimeZone()
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return (rows as unknown as Record<string, unknown>[])
      .filter((row) =>
        needle ? source.fields.some((f) => String(row[f.key] ?? '').toLowerCase().includes(needle)) : true,
      )
      .filter((row) =>
        source.key === 'invoices'
          ? issuedInRange(row, from, to, timeZone)
          : inDateRange(rowDateIso(row, source.dateKey), from, to),
      )
  }, [rows, query, from, to, source, timeZone])

  const exportRows = () => {
    const csv = toCsv(
      activeFields.map((field) => field.label),
      filtered.map((row) => activeFields.map((field) => row[field.key] ?? '')),
    )
    downloadCsv(`custom-${source.key}.csv`, csv)
  }

  const columns: Column<Record<string, unknown>>[] = activeFields.map((field) => ({
    header: field.label,
    code: field.code,
    cell: (row) => renderCell(row[field.key], t, field.code),
  }))

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="Table" title={t('Custom Reports')} />
        <Section title={t('Report definition')} subtitle={t('Pick a source, the columns, and a range')}>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted">{t('Data source')}</span>
            <Select value={sourceKey} onChange={(event) => chooseSource(event.target.value as CollectionKey)}>
              {sources.map((s) => <option key={s.key} value={s.key}>{t(s.label)}</option>)}
            </Select>
          </label>
        </Section>
        {error ? (
          <ErrorState description={error.message} onRetry={() => void refetch()} />
        ) : (
          <DataTable
            caption={`Custom report: ${source.label}`}
            columns={columns}
            rows={filtered as Record<string, unknown>[]}
            rowKey={(row, index) => String(row.id ?? index)}
            loading={isLoading}
            mobileCard={(row) => (
              <>
                <MobileCardHeader title={String(row[source.fields[0]?.key] ?? '')} />
                {activeFields.slice(1, 4).map((field) => (
                  <MobileCardRow key={field.key} label={t(field.label)}>
                    {renderCell(row[field.key], t, field.code)}
                  </MobileCardRow>
                ))}
              </>
            )}
          />
        )}
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="Table"
        title={t('Custom Reports')}
        subtitle={t('Build a report over any ledger source')}
        actions={
          <ExportPrintActions onExport={exportRows} exportDisabled={filtered.length === 0 || activeFields.length === 0} module="reports" />
        }
      />

      <Section title={t('Report definition')} subtitle={t('Pick a source, the columns, and a range')}>
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted">{t('Data source')}</span>
            <Select
              value={sourceKey}
              onChange={(event) => chooseSource(event.target.value as CollectionKey)}
              aria-label={t('Data source')}
              size="md"
              className="min-w-[200px]"
            >
              {sources.map((option) => (
                <option key={option.key} value={option.key}>
                  {t(option.label)}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted">{t('Search')}</span>
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('Any column')}
              aria-label={t('Search rows')}
              inputSize="sm"
            />
          </label>
          <DateRangeFilter from={from} to={to} onFrom={setFrom} onTo={setTo} />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-muted">{t('Columns')}</span>
          <div className="flex flex-wrap gap-2">
            {source.fields.map((field) => {
              const on = selected[field.key]
              return (
                <button
                  key={field.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSelected((prev) => ({ ...prev, [field.key]: !prev[field.key] }))}
                  className={
                    'flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors duration-150 ' +
                    (on
                      ? 'border-salis-blue bg-tint-blue text-salis-blue'
                      : 'border-border bg-card text-muted hover:text-heading')
                  }
                >
                  <Icon name={on ? 'Check' : 'Plus'} size={13} />
                  {t(field.label)}
                </button>
              )
            })}
          </div>
          {activeFields.length === 0 ? (
            <p className="text-xs text-salis-orange-ink">{t('Choose at least one column to preview.')}</p>
          ) : null}
        </div>
      </Section>

      <Section
        title={t('Preview')}
        subtitle={t('Live rows from the server, filtered — export what you see')}
      >
        {error ? (
          <ErrorState description={error.message} onRetry={() => void refetch()} />
        ) : activeFields.length === 0 ? (
          <EmptyState icon="Columns3" title={t('No columns selected')} />
        ) : (
          <DataTable
            caption="Custom report results"
            columns={columns}
            rows={filtered}
            rowKey={(row, index) => String(row._id ?? row.id ?? row.code ?? index)}
            loading={isLoading}
            mobileCard={(row) => (
              <>
                <MobileCardHeader
                  title={String(row[activeFields[0].key] ?? '—')}
                  code={activeFields[0].code}
                />
                {activeFields.slice(1).map((field) => (
                  <MobileCardRow key={field.key} label={t(field.label)}>
                    {renderCell(row[field.key], t, field.code)}
                  </MobileCardRow>
                ))}
              </>
            )}
            empty={
              <EmptyState
                icon="Table"
                title={t('No rows match')}
                description={t('Adjust the search or the date range.')}
              />
            }
          />
        )}
        {!isLive ? (
          <p className="flex items-start gap-1.5 text-xs text-muted">
            <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
            {t(
              'Saving a report definition to reuse later needs a savedReports collection on the server, which does not exist yet — build and export a report per session for now.',
            )}
          </p>
        ) : null}
        <ServerScopeNote />
      </Section>

      {isLive ? <SavedReportsPanel definition={definition} onLoad={loadDefinition} /> : null}
    </>
  )
}

/** Persisted report definitions, live only. On a build with an API the builder
 *  can save its current definition to the `savedReports` collection, list what
 *  was saved, load one back onto the builder, and delete it — the persistence
 *  F-028 added. The definition is a plain JSON object (source, columns, range);
 *  no money is stored or computed. `savedReports` is an empty read-only fixture
 *  on a no-API build and its writes are refused, so this never mounts there. */
function SavedReportsPanel({
  definition,
  onLoad,
}: {
  definition: Record<string, unknown>
  onLoad: (row: RowOf<'savedReports'>) => void
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const { data: saved = [], isLoading } = useCollection('savedReports')
  const create = useCreate('savedReports')
  const remove = useDelete('savedReports')
  const [name, setName] = useState('')

  const save = () => {
    const trimmed = name.trim()
    if (!trimmed) return
    create.mutate(
      { input: { name: trimmed, source: String(definition.source ?? ''), definition } as Partial<RowOf<'savedReports'>> },
      {
        onSuccess: () => {
          setName('')
          toast.show({ title: t('Report saved'), description: t('The definition is stored for reuse.') })
        },
        onError: (error) =>
          toast.show({
            title: t('Could not save'),
            description: error.message || t('The report definition was not saved.'),
            error: true,
          }),
      },
    )
  }

  return (
    <Section title={t('Saved reports')} subtitle={t('Persist this definition and reuse it later')}>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted">{t('Report name')}</span>
          <Input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t('e.g. Overdue invoices')}
            aria-label={t('Report name')}
            inputSize="sm"
            className="min-w-[220px]"
          />
        </label>
        <Button variant="primary" size="md" onClick={save} disabled={!name.trim() || create.isPending}>
          <Icon name="Save" size={15} />
          {create.isPending ? t('Saving…') : t('Save definition')}
        </Button>
      </div>

      {isLoading ? (
        <p className="text-[13px] text-muted">{t('Loading saved reports…')}</p>
      ) : saved.length === 0 ? (
        <EmptyState icon="Table" title={t('No saved reports yet')} description={t('Save the current definition to reuse it.')} />
      ) : (
        <div className="flex flex-col gap-2">
          {saved.map((row) => {
            const id = String((row as { _id?: string })._id ?? row.name)
            return (
              <div
                key={id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-heading">{row.name}</p>
                  <p className="text-xs text-muted">
                    <span dir="ltr" className="font-mono">
                      {row.source || '—'}
                    </span>
                    {row.owner ? ` · ${row.owner}` : ''}
                  </p>
                </div>
                <div className="flex flex-shrink-0 items-center gap-2">
                  <Button variant="subtle" size="sm" onClick={() => onLoad(row)}>
                    <Icon name="FileText" size={14} />
                    {t('Load')}
                  </Button>
                  <Button
                    variant="subtle"
                    size="sm"
                    disabled={remove.isPending}
                    onClick={() =>
                      remove.mutate(
                        { id },
                        {
                          onError: (error) =>
                            toast.show({
                              title: t('Could not delete'),
                              description: error.message || t('The report was not deleted.'),
                              error: true,
                            }),
                        },
                      )
                    }
                  >
                    <Icon name="Trash2" size={14} />
                    {t('Delete')}
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}
      <ServerScopeNote />
    </Section>
  )
}

/** A builder cell. A money value the server already formatted (`"1,840 SAR"`,
 *  or the fixtures' older `"SAR 1,840"`, shown in the suffix form either way)
 *  is pinned LTR and monospaced like every amount in the app; a Latin
 *  identifier the same; everything else is text a reader should read in their
 *  language — a status such as "unpaid", or a date — so it goes through `t()`. */
function renderCell(value: unknown, t: (source: string) => string, code?: boolean) {
  const text = value == null || value === '' ? '—' : String(value)
  if (/^SAR\s|\sSAR$/.test(text)) {
    return (
      <span dir="ltr" className="font-mono">
        {moneyText(text)}
      </span>
    )
  }
  if (code) {
    return (
      <span dir="ltr" className="font-mono text-muted">
        {text}
      </span>
    )
  }
  return t(text)
}
