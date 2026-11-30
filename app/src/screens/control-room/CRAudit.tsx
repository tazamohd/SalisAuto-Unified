import { useMemo, useState, type ReactNode } from 'react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { platformApi, type PlatformAuditRow, type PlatformOrganizationList } from '@/data/repository/apis-blk013'
import { DATE_TIME, TIME, formatDate, formatDualDate, formatTime } from '@/lib/format'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { downloadCsv, toCsv } from '@/screens/accounting/reporting'
import { CrPanel, CrStatRow, useUndoToast } from './parts'
import { fill } from './text'

/** Rows per read. The server caps a page at 200; 50 is its own default. */
const PAGE = 50
/** The tenant filter's directory: the largest page the directory serves. */
const DIRECTORY_PAGE = 100
const ALL = ''

/** «سجل التدقيق» — the platform's audit log (Control Room board 9): every
 *  act a platform operator took, newest first, read from `GET /platform/audit`.
 *
 *  The log is append-only on the server; this screen only reads it. The
 *  Actor and Action filters narrow the rows already loaded (the feed has no
 *  server-side filter for either); the Tenant filter is the server's `orgId`.
 *  «Load older» pages back with the `before` cursor — the oldest `at` loaded.
 *
 *  On a build with no platform API (the fixture build) nothing is invented:
 *  the screen says the log is read from the server. */
export function CRAudit() {
  const { t } = usePreferences()
  const header = <AuditHeader />

  if (platformApi === null) {
    return (
      <>
        {header}
        <Card className="p-4">
          <EmptyState
            icon="Server"
            title={t('This build has no platform API')}
            description={t('The audit log is read from the server. Nothing is shown here rather than invented events.')}
          />
        </Card>
      </>
    )
  }
  return <AuditBody />
}

function AuditHeader({ onExport, canExport }: { onExport?: () => void; canExport?: boolean }) {
  const { t } = usePreferences()
  return (
    <PageHeader
      title={t('Audit log')}
      titleEn="Audit log"
      subtitle={t('Append-only · every platform action with actor, reason, IP and before/after')}
      secondaryActions={
        onExport ? (
          <Button variant="outline" icon="Download" disabled={!canExport} onClick={onExport}>
            {t('Export (CSV)')}
          </Button>
        ) : undefined
      }
    />
  )
}

/** A spreadsheet runs a cell that starts with `=`, `+`, `-`, `@`, a tab or a
 *  carriage return as a formula. Tenant names and reasons are typed by other
 *  people, so such a cell is exported with a leading apostrophe, as text. */
function inertCell(value: string | null | undefined): string | null | undefined {
  return typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
}

/* ------------------------------------------------------------------ body */

function AuditBody() {
  const { t, language } = usePreferences()
  const say = useUndoToast()
  const [orgId, setOrgId] = useState(ALL)
  const [actor, setActor] = useState(ALL)
  const [action, setAction] = useState(ALL)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const api = platformApi!

  const directory = useQuery<PlatformOrganizationList>({
    queryKey: ['platform', 'organizations', 'directory'],
    queryFn: () => api.listOrganizations({ pageSize: DIRECTORY_PAGE, sort: 'name', dir: 'asc' }),
  })

  const audit = useInfiniteQuery({
    queryKey: ['platform', 'audit', 'control-room', orgId],
    queryFn: ({ pageParam }) =>
      api.listAudit({ orgId: orgId || undefined, limit: PAGE, before: pageParam?.at, beforeId: pageParam?.id }),
    initialPageParam: undefined as { at: string; id: string } | undefined,
    /* A short page is the end of the log; otherwise the next page starts
     * strictly before the oldest row loaded — by time, then by id, so rows that
     * share its millisecond are not skipped. */
    getNextPageParam: (last) => {
      const oldest = last.rows.at(-1)
      return last.rows.length < PAGE || !oldest ? undefined : { at: oldest.at, id: oldest.id }
    },
  })

  const loaded = useMemo(() => audit.data?.pages.flatMap((p) => p.rows) ?? [], [audit.data])
  const actors = useMemo(() => distinct(loaded.map((r) => [actorKey(r), r.actorName ?? r.actorId ?? ''] as const)), [loaded])
  const actions = useMemo(() => distinct(loaded.map((r) => [r.action, r.action] as const)), [loaded])
  const rows = loaded.filter((r) => (!actor || actorKey(r) === actor) && (!action || r.action === action))
  const selected = rows.find((r) => r.id === selectedId) ?? rows[0] ?? null

  const tenantName = (org: { name: string; nameAr: string | null }) => (language === 'ar' && org.nameAr ? org.nameAr : org.name)
  const actorName = (row: PlatformAuditRow) => row.actorName ?? row.actorId ?? t('System')
  const target = (row: PlatformAuditRow) => row.orgName ?? (row.entityId ? `${row.entity} · ${row.entityId}` : row.entity)

  const exportCsv = () => {
    const csv = toCsv(
      [t('Event'), t('Time'), t('Actor'), t('Role'), t('Action'), t('Target'), t('IP'), t('Request'), t('Reason')],
      rows.map((r) =>
        [r.id, r.at, actorName(r), r.actorRole, r.action, target(r), r.ip, r.requestId, r.reason].map(inertCell),
      ),
    )
    if (!downloadCsv(`platform-audit-${new Date().toISOString().slice(0, 10)}.csv`, csv)) {
      say(t('This device cannot save the file. Nothing was exported.'), undefined, { error: true })
    }
  }

  const header = <AuditHeader onExport={exportCsv} canExport={rows.length > 0} />

  if (audit.isPending) {
    return (
      <>
        {header}
        <Card className="p-6">
          <Loading label={t('Reading the audit log…')} />
        </Card>
      </>
    )
  }
  if (audit.isError) {
    return (
      <>
        {header}
        <Card className="p-4">
          <ErrorState title={t('Could not read the audit log')} onRetry={() => void audit.refetch()} />
        </Card>
      </>
    )
  }

  return (
    <>
      {header}

      <div className="flex flex-wrap items-end gap-3">
        <FilterSelect id="cr-audit-actor" label={t('Actor')} value={actor} onChange={setActor}>
          <option value={ALL}>{t('All actors')}</option>
          {actors.map(([key, name]) => (
            <option key={key} value={key}>
              {name || t('System')}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect id="cr-audit-action" label={t('Action')} value={action} onChange={setAction}>
          <option value={ALL}>{t('All actions')}</option>
          {actions.map(([code]) => (
            <option key={code} value={code}>
              {`${actionLabel(code, t)} · ${code}`}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          id="cr-audit-tenant"
          label={t('Tenant')}
          value={orgId}
          onChange={(value) => {
            setOrgId(value)
            setSelectedId(null)
          }}
        >
          <option value={ALL}>{t('All tenants')}</option>
          {(directory.data?.rows ?? []).map((org) => (
            <option key={org.id} value={org.id}>
              {tenantName(org)}
            </option>
          ))}
        </FilterSelect>
      </div>

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={fill(t('{count} events'), { count: rows.length })}>
            {rows.length ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="text-start text-xs text-muted">
                      <th scope="col" className="py-2 pe-3 text-start font-semibold">{t('Time')}</th>
                      <th scope="col" className="py-2 pe-3 text-start font-semibold">{t('Actor')}</th>
                      <th scope="col" className="py-2 pe-3 text-start font-semibold">{t('Action')}</th>
                      <th scope="col" className="py-2 pe-3 text-start font-semibold">{t('Target')}</th>
                      <th scope="col" className="py-2 text-start font-semibold">{t('IP')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const on = row.id === selected?.id
                      return (
                        <tr key={row.id} className={cn('border-t border-border', on && 'bg-blue-tint')}>
                          <td className="py-2 pe-3">
                            <button
                              type="button"
                              aria-pressed={on}
                              onClick={() => setSelectedId(row.id)}
                              className="whitespace-nowrap rounded font-semibold text-blue-ink underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-salis-blue"
                            >
                              {formatDate(row.at, language, DATE_TIME)}
                            </button>
                          </td>
                          <td className="py-2 pe-3 text-heading">{actorName(row)}</td>
                          <td className="py-2 pe-3">
                            <ActionChip code={row.action} />
                          </td>
                          <td className="py-2 pe-3 text-body">{target(row)}</td>
                          <td className="py-2">
                            <span dir="ltr" className="font-mono text-xs text-body">
                              {row.ip ?? '—'}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('No events match these filters.')}</p>
            )}
            {audit.hasNextPage ? (
              <div className="border-t border-border pt-3">
                <Button
                  variant="subtle"
                  loading={audit.isFetchingNextPage}
                  onClick={() => void audit.fetchNextPage()}
                >
                  {t('Load older')}
                </Button>
              </div>
            ) : null}
            {audit.isFetchNextPageError ? (
              <p role="alert" className="m-0 text-sm text-orange-ink">
                {t('Could not read older events. Try again.')}
              </p>
            ) : null}
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Event detail')}>
            {selected ? <EventDetail row={selected} /> : <p className="m-0 text-sm text-muted">{t('Select an event to see its detail.')}</p>}
            <p className="m-0 border-t border-border pt-2.5 text-xs text-muted">{t('Records are append-only.')}</p>
          </CrPanel>
        </div>
      </div>
    </>
  )
}

/* ---------------------------------------------------------------- detail */

function EventDetail({ row }: { row: PlatformAuditRow }) {
  const { t, language } = usePreferences()
  const dual = formatDualDate(row.at)
  const diff = diffLines(row.before ?? null, row.after ?? null)
  return (
    <>
      <CrStatRow label={t('Event')} value={row.id} mono />
      <CrStatRow
        label={t('Time')}
        value={
          dual ? (
            <span className="flex flex-col items-end text-end">
              <span>{`${dual.gregorian} · ${formatTime(row.at, language, TIME)}`}</span>
              <span className="text-xs font-normal text-muted">{dual.hijri}</span>
            </span>
          ) : (
            row.at
          )
        }
      />
      <CrStatRow label={t('Action')} value={<ActionChip code={row.action} />} />
      <CrStatRow label={t('Reason')} value={row.reason ?? t('No reason recorded')} />
      <CrStatRow label={t('Actor role')} value={row.actorRole ?? '—'} mono />
      <CrStatRow label={t('IP')} value={row.ip ?? '—'} mono />
      <CrStatRow label={t('Request')} value={row.requestId ?? '—'} mono />
      {row.impersonatorId ? <CrStatRow label={t('Impersonated by')} value={row.impersonatorId} mono /> : null}
      <div className="flex flex-col gap-1.5 border-t border-border pt-2.5">
        <h3 className="m-0 text-sm font-semibold text-heading">{t('Before / after')}</h3>
        {diff.length ? (
          <pre
            dir="ltr"
            aria-label={t('Before / after')}
            className="m-0 overflow-x-auto rounded-md bg-chip p-2.5 text-start font-mono text-xs leading-5 text-body"
          >
            {diff.map((line, i) => (
              <span key={i} className={cn('block', line.startsWith('-') && 'text-orange-ink', line.startsWith('+') && 'text-blue-ink')}>
                {line}
              </span>
            ))}
          </pre>
        ) : (
          <p className="m-0 text-sm text-muted">{t('No state was recorded for this event.')}</p>
        )}
      </div>
    </>
  )
}

/* ----------------------------------------------------------------- parts */

function FilterSelect({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string
  /** Already translated. */
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <div className="flex min-w-[180px] flex-col gap-1">
      <label htmlFor={id} className="text-xs font-semibold text-muted">
        {label}
      </label>
      <Select id={id} size="sm" value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </Select>
    </div>
  )
}

const ACTION_TONE: Record<string, StatusTone> = {
  read: 'neutral',
  update: 'progress',
  transition: 'attention',
}

/** The action's word and its raw code, side by side. */
function ActionChip({ code }: { code: string }) {
  const { t } = usePreferences()
  return (
    <StatusChip tone={ACTION_TONE[code] ?? 'neutral'}>
      {actionLabel(code, t)}
      <span dir="ltr" className="font-mono font-normal opacity-80">
        {code}
      </span>
    </StatusChip>
  )
}

/** The three actions a platform row carries (`server/src/audit/platform.ts`).
 *  Each branch is a literal so the Arabic gate can see it; an action this
 *  build does not know shows its raw code. */
function actionLabel(code: string, t: (source: string) => string): string {
  if (code === 'read') return t('Read')
  if (code === 'update') return t('Update')
  if (code === 'transition') return t('Status change')
  return code
}

const actorKey = (row: PlatformAuditRow) => row.actorId ?? ''

/** First-seen order, one entry per key. */
function distinct(entries: readonly (readonly [string, string])[]): [string, string][] {
  const seen = new Map<string, string>()
  for (const [key, label] of entries) if (!seen.has(key)) seen.set(key, label)
  return [...seen]
}

/** The before/after state as diff lines: an unchanged key once with two
 *  spaces, a changed one as `- key: before` then `+ key: after`. A value that
 *  is not a plain object is compared whole, under no key. Empty when neither
 *  side recorded anything. */
export function diffLines(before: unknown, after: unknown): string[] {
  if (before == null && after == null) return []
  const show = (value: unknown) => JSON.stringify(value)
  if (!isRecord(before) || !isRecord(after)) {
    if (show(before) === show(after)) return [`  ${show(after)}`]
    return [
      ...(before == null ? [] : [`- ${show(before)}`]),
      ...(after == null ? [] : [`+ ${show(after)}`]),
    ]
  }
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])]
  const lines: string[] = []
  for (const key of keys) {
    const had = key in before
    const has = key in after
    if (had && has && show(before[key]) === show(after[key])) {
      lines.push(`  ${key}: ${show(after[key])}`)
      continue
    }
    if (had) lines.push(`- ${key}: ${show(before[key])}`)
    if (has) lines.push(`+ ${key}: ${show(after[key])}`)
  }
  return lines
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
