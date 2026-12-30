import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { formatSar } from '@/components/ui/Money'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** Controls shared by every reporting surface — the date range, the export and
 *  print actions, and the notice that stands in for a total the server does not
 *  yet expose. Kept in one place so a report and a tax screen filter, export and
 *  disclose the same way. */

/* --------------------------------------------------------------- date range */

export function DateRangeFilter({
  from,
  to,
  onFrom,
  onTo,
}: {
  from: string
  to: string
  onFrom: (value: string) => void
  onTo: (value: string) => void
}) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted">{t('From')}</span>
        <Input
          type="date"
          value={from}
          max={to || undefined}
          onChange={(event) => onFrom(event.target.value)}
          aria-label={t('From date')}
          inputSize="sm"
          dir="ltr"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted">{t('To')}</span>
        <Input
          type="date"
          value={to}
          min={from || undefined}
          onChange={(event) => onTo(event.target.value)}
          aria-label={t('To date')}
          inputSize="sm"
          dir="ltr"
        />
      </label>
      {from || to ? (
        <Button
          variant="subtle"
          size="md"
          onClick={() => {
            onFrom('')
            onTo('')
          }}
        >
          <Icon name="X" size={14} />
          {t('Clear dates')}
        </Button>
      ) : null}
    </div>
  )
}

/* --------------------------------------------------------- export and print */

export function ExportPrintActions({
  onExport,
  exportDisabled,
  module = 'accounting',
}: {
  /** Omit for a surface that has nothing meaningful to export — only Print shows. */
  onExport?: () => void
  exportDisabled?: boolean
  /** The permission module whose export (`x`) right gates the button. */
  module?: string
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  return (
    <>
      {onExport && can(module, 'x') ? (
        <Button variant="subtle" size="md" onClick={onExport} disabled={exportDisabled}>
          <Icon name="FileDown" size={15} />
          {t('Export CSV')}
        </Button>
      ) : null}
      <Button variant="subtle" size="md" onClick={() => window.print()}>
        <Icon name="Printer" size={15} />
        {t('Print')}
      </Button>
    </>
  )
}

/* ----------------------------------------------------------- aggregate gap */

/** The honest stand-in for a period total. A report screen wants to print
 *  "revenue this quarter"; the server owns that sum and exposes no endpoint for
 *  it, and a browser adding up the rows it holds would be adding up one page.
 *  So the figure is named as absent rather than faked; the endpoint that would
 *  provide it rides on `data-endpoint` and is never printed. Blue and informational — this is a known boundary, not an
 *  error. */
export function AggregateGapNotice({ endpoint }: { endpoint: string }) {
  const { t } = usePreferences()
  return (
    <div
      data-endpoint={endpoint}
      className="flex items-start gap-3 rounded-lg border border-border bg-salis-blue/[.05] px-4 py-3"
    >
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name="Info" size={16} />
      </span>
      <div className="min-w-0 text-[13px]">
        <p className="font-semibold text-heading">{t('Period totals are computed by the server')}</p>
        <p className="mt-0.5 text-muted">
          {t(
            'Each figure below is a value the server computed for one record. A total across records for the selected range is not computed by the server yet.',
          )}{' '}
          {t('The rows here are exact and exportable; sum them in your ledger, not the browser.')}
        </p>
      </div>
    </div>
  )
}

/** The live counterpart to `AggregateGapNotice`: the server aggregate is now
 *  connected, so this confirms the totals beside it were summed server-side over
 *  the selected range — not in the browser. The endpoint that did it is kept
 *  on the element (`data-endpoint`) for whoever inspects the page and is never
 *  printed: an API path means nothing to the person reading the note. Blue and
 *  informational, the same tone as the gap it replaces. */
export function ServerTotalsNote({ endpoint }: { endpoint: string }) {
  const { t } = usePreferences()
  return (
    <div
      data-endpoint={endpoint}
      className="flex items-start gap-3 rounded-lg border border-border bg-salis-blue/[.05] px-4 py-3"
    >
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name="Calculator" size={16} />
      </span>
      <div className="min-w-0 text-[13px]">
        <p className="font-semibold text-heading">{t('Totals computed by the server')}</p>
        <p className="mt-0.5 text-muted">
          {t(
            'Each total below is summed by the server over your whole organization for the selected range, not from the page of rows shown here.',
          )}
        </p>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- no source */

/** The full-page gap state for a report with no server collection to read at
 *  all — not a missing period total (`AggregateGapNotice` covers that), but
 *  nothing behind the screen yet. Shared by every report that reads a
 *  server-only aggregate (`useFinanceReports.ts`) and has no fixture fallback
 *  to fall back to, so a build with no API names the gap instead of a mock.
 *  It is the canonical `NotAvailable` region under the report's own title;
 *  the aggregate it waits on stays in `data-endpoint`, never on screen. */
export function ReportGap({
  title,
  collection,
  detail,
}: {
  /** Ignored: the canonical not-available region draws its own neutral icon.
   *  Still accepted so the report screens' calls stay unchanged. */
  icon?: string
  title: string
  collection: string
  detail: string
}) {
  const { t } = usePreferences()
  return (
    <div data-endpoint={collection} className="flex flex-col">
      <NotAvailable title={title} reason={t(detail)} />
    </div>
  )
}

/** A labelled money figure — the server's, displayed, never computed here.
 *  Takes integer halalas, the wire unit every finance-report hook returns. */
export function Figure({ label, halalas, accent }: { label: string; halalas: number; accent?: boolean }) {
  const { t } = usePreferences()
  return (
    <div className="rounded-lg border border-line bg-surface px-4 py-3">
      <div className="text-xs uppercase tracking-wide text-muted">{t(label)}</div>
      <div dir="ltr" className={`mt-1 font-mono text-lg font-semibold ${accent ? 'text-salis-orange-ink' : 'text-body'}`}>
        {formatSar(halalas / 100)}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------- server scope */

/** Branch and organization scoping is applied on the server by row-level
 *  security, not by a client dropdown — the presented rows carry no branch id to
 *  filter on, and offering a control that cannot filter would be a dead one.
 *  This states where the scope lives instead. */
export function ServerScopeNote() {
  const { t } = usePreferences()
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted">
      <Icon name="ShieldCheck" size={12} className="flex-shrink-0 text-salis-blue" />
      {t('Scoped to your organization and branch on the server.')}
    </p>
  )
}
