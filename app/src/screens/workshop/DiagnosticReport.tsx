import { useSearchParams } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Badge } from '@/components/ui/Badge'
import { Money } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { PhoneBoard } from '@/components/shell/BoardPage'
import {
  MobileCard,
  MobileCardHeader,
  MobileCardRow,
  MobileList,
} from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useWholeCollection, type RowOf } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { useSession } from '@/providers/SessionProvider'
import { DiagnosticRecordForm } from './DiagnosticRecordForm'
import type { DiagnosticKind } from './api'

type Stage = RowOf<'diagStages'> & { _id?: string }
type Finding = RowOf<'diagFindings'> & { _id?: string }
type Part = RowOf<'diagParts'> & { _id?: string }
type Labour = RowOf<'diagLabour'> & { _id?: string }
type Copy = RowOf<'diagCopies'> & { _id?: string }

const SEVERITY_TINT: Record<string, { bg: string; fg: string; icon: string; label: string }> = {
  critical: { bg: 'rgba(249,115,22,.13)', fg: 'var(--salis-orange-ink)', icon: 'AlertTriangle', label: 'Critical' },
  due: { bg: 'rgba(11,179,255,.12)', fg: 'var(--salis-bright-ink)', icon: 'AlertCircle', label: 'Due now' },
  advisory: { bg: 'rgba(100,116,139,.13)', fg: 'var(--text-muted)', icon: 'Info', label: 'Advisory' },
}

/** The diagnostic report — the routing chain, findings, parts, labour and
 *  distribution, read from the five `diag*` collections.
 *
 *  Every section is real data. What is deliberately absent is the cost
 *  build-up: the design totals parts, labour, a handling fee and VAT in the
 *  browser, which Part 5b forbids outright ("the server computes, the client
 *  displays; VAT never client-side"). The report exposes no server total, so
 *  the line figures are shown — unit price, quantity, hours, rate, all stored —
 *  and the grand total is named as a gap rather than fabricated. That gap
 *  is pinned in `workshop-approval-gaps.test.ts`.
 *
 *  Records are written here too: a routing entry, a finding, a part, a
 *  labour line or a copy, each against the job card the URL names
 *  (`DiagnosticRecordForm`, `POST /job-cards/:id/diagnostic-…`). The controls
 *  appear only for a report about one card, in a build with an API, for a
 *  user who may edit job cards. */
/** The job card a diagnostic row belongs to, or null when it names none.
 *
 *  `jobCardId` is on all five `diag_*` collections since 0174. A row that
 *  carries none predates the link: no card claims it, and it is never
 *  presented as a card's finding. */
function scopeOf(row: unknown): string | null {
  const value = (row as { jobCardId?: unknown } | null | undefined)?.jobCardId
  return typeof value === 'string' && value.length > 0 ? value : null
}

/** The rows that belong to the selected job card — the second line, behind
 *  the server's own filter.
 *
 *  The server now scopes the read itself (`?filter[jobCardId]=…`, 0174), so
 *  this normally changes nothing. It is kept because a server that has not
 *  been migrated answers the filter with everything it has, and a row that
 *  names another card, or names none at all, must still never be presented
 *  as the selected card's finding. With no card selected it is not applied:
 *  an unlinked row is still on file and still shown. */
function inScope<T>(rows: readonly T[], scope: string): readonly T[] {
  if (!scope) return rows
  return rows.filter((row) => scopeOf(row) === scope)
}

export function DiagnosticReport() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const { can, fieldHidden } = useSession()
  const pricesHidden = fieldHidden('Estimate prices')
  /* The job card this report is about. The URL names it — `?jobCardId=`,
   * the same key every job-scoped collection in the workshop uses
   * (`inspectionFindings`, `estimates`), with the workshop's own `?id=`
   * accepted as well so a link from the stage rail lands on the card it
   * came from. Without one the report is not scoped to a card, and says so
   * rather than reading as one job's diagnostics. */
  const [params] = useSearchParams()
  const scope = params.get('jobCardId') ?? params.get('id') ?? ''
  /* The scope goes to the server. `jobCardId` is a filterable column on all
   * five collections (0174), so the database returns the named card's rows
   * alone — every page of them, under the caller's own tenant and grants —
   * where the browser-side filter this screen used to run could only ever
   * filter page one of the whole organization. A row that predates the link
   * matches no card, so an unlinked row is never on a card's report. */
  const scoped = scope ? { filter: { jobCardId: scope } } : {}
  const stages = useWholeCollection('diagStages', scoped)
  const findings = useWholeCollection('diagFindings', scoped)
  const parts = useWholeCollection('diagParts', scoped)
  const labour = useWholeCollection('diagLabour', scoped)
  const copies = useWholeCollection('diagCopies', scoped)

  const anyError =
    stages.isError || findings.isError || parts.isError || labour.isError || copies.isError
  const anyLoading =
    stages.isLoading || findings.isLoading || parts.isLoading || labour.isLoading || copies.isLoading

  /* A record can only be written against the card the URL names, by a user
   * who may edit job cards, in a build that has an API to write to. Without
   * one of the three the report is read-only and offers no control it cannot
   * honour. */
  const mayRecord = isLive && Boolean(scope) && can('jobcards', 'e')
  const refetch: Record<DiagnosticKind, () => unknown> = {
    stages: stages.refetch,
    findings: findings.refetch,
    parts: parts.refetch,
    labour: labour.refetch,
    copies: copies.refetch,
  }
  const addRecord = (kind: DiagnosticKind) =>
    mayRecord ? <DiagnosticRecordForm kind={kind} jobRef={scope} onSaved={() => void refetch[kind]()} /> : null

  if (anyError) {
    return (
      <ErrorState
        title={t("Couldn't load this")}
        description={stages.error?.message}
        onRetry={() => {
          void stages.refetch()
          void findings.refetch()
          void parts.refetch()
          void labour.refetch()
          void copies.refetch()
        }}
      />
    )
  }
  if (anyLoading) {
    return <Loading label="Loading diagnostic report..." />
  }

  const stageRows = inScope((stages.data ?? []) as readonly Stage[], scope)
  const findingRows = inScope((findings.data ?? []) as readonly Finding[], scope)
  const partRows = inScope((parts.data ?? []) as readonly Part[], scope)
  const labourRows = inScope((labour.data ?? []) as readonly Labour[], scope)
  const copyRows = inScope((copies.data ?? []) as readonly Copy[], scope)

  const criticalCount = findingRows.filter((f) => f.severity === 'critical').length

  /** What this report is scoped to. A report about one card names it; a
   *  report that is not scoped to a card says so too, rather than reading as
   *  one job's diagnostics. */
  const scopeNotice = (
    <Card className="p-4">
      <div className="flex items-start gap-2.5">
        <Icon name="Info" size={16} className="mt-0.5 flex-shrink-0 text-salis-blue" aria-hidden />
        <div className="flex min-w-0 flex-col gap-1">
          {scope ? (
            <p className="m-0 text-xs text-muted">
              <span className="font-semibold text-heading">{t('Job card')}:</span>{' '}
              <span dir="ltr" className="font-mono">{scope}</span>
            </p>
          ) : (
            <p className="m-0 text-xs text-muted">{t('This report is not scoped to a job card.')}</p>
          )}
          {scope ? (
            <p className="m-0 text-xs text-muted">
              {t('Only records linked to the selected job card are shown in this report.')}
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  )

  const partsColumns: Column<Part>[] = [
    {
      header: 'Part',
      cell: (part) => (
        <div>
          <p className="text-[12.5px] font-semibold text-heading">{rtl ? part.ar || part.desc : part.desc}</p>
          <p className="mt-px font-mono text-[10.5px] text-muted" dir="ltr">{part.part}</p>
        </div>
      ),
    },
    {
      header: 'Stock',
      cell: (part) => (
        <Badge
          background={part.stock === 'order' ? 'rgba(249,115,22,.13)' : 'rgba(10,94,215,.11)'}
          color={part.stock === 'order' ? 'var(--salis-orange)' : 'var(--salis-blue)'}
        >
          {part.stock === 'order' ? t('On order') : t('In stock')}
        </Badge>
      ),
    },
    { header: 'Qty', cell: (part) => <span className="font-mono">{part.qty}</span> },
    ...(pricesHidden ? [] : [{ header: 'Unit price', cell: (part: Part) => <Money sar={part.price} className="text-[12.5px] text-heading" /> }]),
  ]

  /* The parts table is the same on both layouts: below 860px ~DataTable~
   * renders the card list the ~mobileCard~ describes instead of the columns. */
  const partsTable = (
    <DataTable
      caption="Parts required"
      columns={partsColumns}
      rows={partRows as Part[]}
      rowKey={(part, index) => part._id ?? `${part.part}-${index}`}
      empty={<EmptyState icon="Package" title={t('No parts listed')} description={t('Parts appear here once they are added.')} />}
      mobileCard={(part) => (
        <>
          <MobileCardHeader
            leading={
              <div className="min-w-0">
                <span className="text-[12.5px] font-semibold text-heading">
                  {rtl ? part.ar || part.desc : part.desc}
                </span>
                <span className="block font-mono text-[10.5px] text-muted" dir="ltr">
                  {part.part}
                </span>
              </div>
            }
            trailing={
              <Badge
                background={part.stock === 'order' ? 'rgba(249,115,22,.13)' : 'rgba(10,94,215,.11)'}
                color={part.stock === 'order' ? 'var(--salis-orange)' : 'var(--salis-blue)'}
              >
                {part.stock === 'order' ? t('On order') : t('In stock')}
              </Badge>
            }
          />
          <MobileCardRow label={t('Qty')} value={<span className="font-mono">{part.qty}</span>} />
          {pricesHidden ? null : (
            <MobileCardRow
              label={t('Unit price')}
              value={<Money sar={part.price} className="text-[12.5px] text-heading" />}
            />
          )}
        </>
      )}
    />
  )

  /* ── the phone composition ───────────────────────────────────────────────
   *
   * The shell's app bar is the top of the viewport on a phone, so this report
   * draws its title block and nothing else above it — no second shell header
   * under the app bar's. Every section that is a table or a list on the wide
   * screen becomes a stack of cards: the routing chain, the findings, the
   * parts, the labour lines and the copies each hold their own labels. */
  if (isMobile) {
    return (
      <PhoneBoard
        title="Diagnostic Report"
        subtitle="From OBD scan to customer approval"
      >
        {scopeNotice}
        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <p className="m-0 font-action text-[10.5px] font-bold uppercase tracking-wide text-muted">
              {t('Routing chain')}
            </p>
            {addRecord('stages')}
          </div>
          {stageRows.length === 0 ? (
            <p className="text-[13px] text-muted">{t('No routing recorded.')}</p>
          ) : (
            <MobileList>
              {stageRows.map((stage, index) => (
                <MobileCard key={stage._id ?? stage.id}>
                  <MobileCardHeader
                    title={rtl ? stage.ar || stage.label : stage.label}
                    trailing={
                      <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-blue-tint text-[11px] font-bold text-blue-ink">
                        {index + 1}
                      </span>
                    }
                  />
                  <MobileCardRow label={t('Owner')}>
                    {rtl ? stage.ar_owner || stage.owner : stage.owner}
                  </MobileCardRow>
                  <p className="m-0 truncate font-mono text-[10px] text-muted" dir="ltr">
                    {stage.at ? t(stage.at) : '—'}
                  </p>
                </MobileCard>
              ))}
            </MobileList>
          )}
        </Card>

        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-0 border-b border-solid border-border p-3.5">
            <div>
              <p className="font-display text-[14.5px] font-bold text-heading">
                {t('Diagnostic findings')}
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted">
                {t('Recorded by the technician from the OBD scan and visual inspection')}
              </p>
            </div>
            {criticalCount > 0 ? (
              <Badge background="rgba(249,115,22,.13)" color="var(--salis-orange-ink)">
                {criticalCount} {t('critical')}
              </Badge>
            ) : null}
            {addRecord('findings')}
          </div>
          {findingRows.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon="SearchCheck"
                title={t('No findings recorded')}
                description={t('Findings appear here once they are recorded.')}
              />
            </div>
          ) : (
            <MobileList>
              {findingRows.map((finding, index) => {
                const sev = SEVERITY_TINT[finding.severity] ?? SEVERITY_TINT.advisory
                return (
                  <MobileCard key={finding._id ?? `${finding.finding}-${index}`}>
                    <MobileCardHeader
                      title={rtl ? finding.ar_system || finding.system : finding.system}
                      trailing={
                        <Badge background={sev.bg} color={sev.fg}>
                          {t(sev.label)}
                        </Badge>
                      }
                    />
                    {finding.dtc && finding.dtc !== '—' ? (
                      <p className="m-0 font-mono text-[11.5px] font-extrabold text-salis-blue">
                        {finding.dtc}
                      </p>
                    ) : null}
                    <p className="m-0 text-[13px] text-body">
                      {rtl ? finding.ar || finding.finding : finding.finding}
                    </p>
                  </MobileCard>
                )
              })}
            </MobileList>
          )}
        </Card>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h2 className="m-0 font-display text-[14.5px] font-bold text-heading">
              {t('Parts required')}
            </h2>
            {addRecord('parts')}
          </div>
          {partsTable}
        </div>

        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-0 border-b border-solid border-border p-3.5">
            <p className="m-0 font-display text-[14.5px] font-bold text-heading">
              {t('Labour & time')}
            </p>
            {addRecord('labour')}
          </div>
          {labourRows.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon="Clock"
                title={t('No labour lines yet')}
                description={t('Labour appears here once it is added.')}
              />
            </div>
          ) : (
            <MobileList>
              {labourRows.map((line, index) => (
                <MobileCard key={line._id ?? `${line.task}-${index}`}>
                  <MobileCardHeader title={rtl ? line.ar || line.task : line.task} />
                  <p className="m-0 text-[11px] text-muted">
                    {line.hrs} {t('hr')}
                    {pricesHidden ? null : <> × <Money sar={line.rate} bare className="text-muted" /></>}
                  </p>
                </MobileCard>
              ))}
            </MobileList>
          )}
        </Card>

        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <p className="m-0 font-display text-[13.5px] font-bold text-heading">{t('Distribution')}</p>
            {addRecord('copies')}
          </div>
          <p className="mb-3 text-[11.5px] leading-snug text-muted">
            {t('Every desk that holds a copy of this report.')}
          </p>
          {copyRows.length === 0 ? (
            <p className="text-[12px] text-muted">{t('No copies distributed yet.')}</p>
          ) : (
            <MobileList>
              {copyRows.map((copy, index) => (
                <MobileCard key={copy._id ?? `${copy.to}-${index}`}>
                  <MobileCardHeader
                    title={rtl ? copy.ar || copy.to : copy.to}
                    trailing={
                      <Badge
                        background={copy.state === 'saved' ? 'rgba(11,179,255,.12)' : 'rgba(10,94,215,.11)'}
                        color={copy.state === 'saved' ? 'var(--salis-blue-bright)' : 'var(--salis-blue)'}
                      >
                        {t(copy.state === 'saved' ? 'Saved' : 'Sent')}
                      </Badge>
                    }
                  />
                  <p className="m-0 truncate font-mono text-[10.5px] text-muted" dir="ltr">
                    {t(copy.at)}
                  </p>
                </MobileCard>
              ))}
            </MobileList>
          )}
        </Card>

        <Card className="p-4">
          <p className="mb-3 font-display text-sm font-bold text-heading">{t('Cost build-up')}</p>
          <p className="rounded-lg bg-inset p-3 text-[11.5px] leading-relaxed text-muted">
            {t(
              'The priced total, handling fee and VAT are computed and issued by the estimate the server generates from this report — never in the browser. This report exposes the line figures above; it does not expose a total.',
            )}
          </p>
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-salis-blue/[.06] p-2.5 text-[11.5px] text-body">
            <Icon name="FileCheck" size={14} className="flex-shrink-0 text-salis-blue" />
            {t('Totals live on the estimate, not this report.')}
          </div>
        </Card>
      </PhoneBoard>
    )
  }

  return (
    <div className="flex max-w-[1300px] animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-salis-gradient text-white shadow-[0_8px_20px_rgba(10,94,215,.25)]">
          <Icon name="Stethoscope" size={22} />
        </span>
        <div>
          <h1 className="font-display text-2xl font-black text-heading">{t('Diagnostic Report')}</h1>
          <p className="mt-0.5 text-sm text-muted">{t('From OBD scan to customer approval')}</p>
        </div>
      </div>

      {scopeNotice}

      {/* Routing chain — recorded desks, read-only. */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <p className="m-0 font-action text-[10.5px] font-bold uppercase tracking-wide text-muted">
            {t('Routing chain')}
          </p>
          {addRecord('stages')}
        </div>
        {stageRows.length === 0 ? (
          <p className="text-[13px] text-muted">{t('No routing recorded.')}</p>
        ) : (
          <ol className="m-0 flex list-none flex-wrap gap-2.5 p-0">
            {stageRows.map((stage, index) => (
              <li
                key={stage._id ?? stage.id}
                className="flex min-w-[158px] flex-1 flex-col gap-1.5 rounded-xl border border-border bg-card p-3"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md bg-salis-gradient text-[10.5px] font-bold text-white">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-bold text-heading">
                      {rtl ? stage.ar || stage.label : stage.label}
                    </span>
                    <span className="block truncate text-[10.5px] text-muted">
                      {rtl ? stage.ar_owner || stage.owner : stage.owner}
                    </span>
                  </span>
                </div>
                <span className="block truncate font-mono text-[10px] text-muted" dir="ltr">
                  {stage.at ? t(stage.at) : '—'}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_minmax(280px,320px)]">
        <div className="flex min-w-0 flex-col gap-4">
          {/* Findings */}
          <Card className="overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-0 border-b border-solid border-border p-3.5">
              <div>
                <p className="font-display text-[14.5px] font-bold text-heading">
                  {t('Diagnostic findings')}
                </p>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  {t('Recorded by the technician from the OBD scan and visual inspection')}
                </p>
              </div>
              {criticalCount > 0 ? (
                <Badge background="rgba(249,115,22,.13)" color="var(--salis-orange-ink)">
                  {criticalCount} {t('critical')}
                </Badge>
              ) : null}
              {addRecord('findings')}
            </div>
            {findingRows.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon="SearchCheck"
                  title={t('No findings recorded')}
                  description={t('Findings appear here once they are recorded.')}
                />
              </div>
            ) : (
              <ul className="m-0 flex list-none flex-col p-0">
                {findingRows.map((finding, index) => {
                  const sev = SEVERITY_TINT[finding.severity] ?? SEVERITY_TINT.advisory
                  return (
                    <li
                      key={finding._id ?? `${finding.finding}-${index}`}
                      className={
                        'flex items-start gap-3 p-3.5 ' +
                        (index ? 'border-0 border-t border-solid border-border' : '')
                      }
                    >
                      <span
                        className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg"
                        style={{ background: sev.bg, color: sev.fg }}
                      >
                        <Icon name={sev.icon} size={13} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {finding.dtc && finding.dtc !== '—' ? (
                            <span className="font-mono text-[11.5px] font-extrabold text-salis-blue">
                              {finding.dtc}
                            </span>
                          ) : null}
                          <span className="rounded-full bg-inset px-1.5 py-0.5 font-action text-[10px] font-semibold text-muted">
                            {rtl ? finding.ar_system || finding.system : finding.system}
                          </span>
                        </div>
                        <p className="mt-1 text-[13px] text-body">
                          {rtl ? finding.ar || finding.finding : finding.finding}
                        </p>
                      </div>
                      <Badge background={sev.bg} color={sev.fg}>
                        {t(sev.label)}
                      </Badge>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          {/* Parts */}
          <div className="flex flex-col gap-3">
            <div className="flex justify-end">{addRecord('parts')}</div>
            {partsTable}
          </div>

          {/* Labour */}
          <Card className="overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-0 border-b border-solid border-border p-3.5">
              <p className="m-0 font-display text-[14.5px] font-bold text-heading">
                {t('Labour & time')}
              </p>
              {addRecord('labour')}
            </div>
            {labourRows.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon="Clock"
                  title={t('No labour lines yet')}
                  description={t('Labour appears here once it is added.')}
                />
              </div>
            ) : (
              <ul className="m-0 flex list-none flex-col p-0">
                {labourRows.map((line, index) => (
                  <li
                    key={line._id ?? `${line.task}-${index}`}
                    className={
                      'flex items-center gap-3 p-3.5 ' +
                      (index ? 'border-0 border-t border-solid border-border' : '')
                    }
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-semibold text-heading">
                        {rtl ? line.ar || line.task : line.task}
                      </p>
                      <p className="mt-px text-[11px] text-muted">
                        {line.hrs} {t('hr')}
                    {pricesHidden ? null : <> × <Money sar={line.rate} bare className="text-muted" /></>}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-3.5">
          {/* Cost build-up — the honest gap. */}
          <Card className="p-4">
            <p className="mb-3 font-display text-sm font-bold text-heading">{t('Cost build-up')}</p>
            <p className="rounded-lg bg-inset p-3 text-[11.5px] leading-relaxed text-muted">
              {t(
                'The priced total, handling fee and VAT are computed and issued by the estimate the server generates from this report — never in the browser. This report exposes the line figures above; it does not expose a total.'
              )}
            </p>
            <div className="mt-3 flex items-center gap-2 rounded-lg bg-salis-blue/[.06] p-2.5 text-[11.5px] text-body">
              <Icon name="FileCheck" size={14} className="flex-shrink-0 text-salis-blue" />
              {t('Totals live on the estimate, not this report.')}
            </div>
          </Card>

          {/* Distribution */}
          <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <p className="m-0 font-display text-[13.5px] font-bold text-heading">{t('Distribution')}</p>
              {addRecord('copies')}
            </div>
            <p className="mb-3 text-[11.5px] leading-snug text-muted">
              {t('Every desk that holds a copy of this report.')}
            </p>
            {copyRows.length === 0 ? (
              <p className="text-[12px] text-muted">{t('No copies distributed yet.')}</p>
            ) : (
              <div className="flex flex-col gap-2">
                {copyRows.map((copy, index) => (
                  <div key={copy._id ?? `${copy.to}-${index}`} className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg bg-tint-blue text-salis-blue">
                      <Icon name={copy.icon || 'Bell'} size={13} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-semibold text-heading">
                        {rtl ? copy.ar || copy.to : copy.to}
                      </p>
                      <p className="truncate font-mono text-[10.5px] text-muted" dir="ltr">
                        {t(copy.at)}
                      </p>
                    </div>
                    <Badge
                      background={copy.state === 'saved' ? 'rgba(11,179,255,.12)' : 'rgba(10,94,215,.11)'}
                      color={copy.state === 'saved' ? 'var(--salis-blue-bright)' : 'var(--salis-blue)'}
                    >
                      {t(copy.state === 'saved' ? 'Saved' : 'Sent')}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
