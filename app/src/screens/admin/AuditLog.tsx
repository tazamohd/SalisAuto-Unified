import { useMemo, useState } from 'react'
import { DATE, formatDate, formatTime } from '@/lib/format'
import type { Language } from '@/data/types'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useSession } from '@/providers/SessionProvider'
import { saveBlob } from './admin-shared'
import { auditLogApi, isLive, type AuditLogEntry } from '@/data/repository'
import { refusalText } from '@/lib/refusal-text'
import { RepositoryError } from '@/data/repository'

type FilterKey = 'all' | 'auth' | 'data' | 'system'

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'auth', label: 'Auth' },
  { key: 'data', label: 'Data' },
  { key: 'system', label: 'System' },
]

const CATEGORY_STYLE: Record<AuditLogEntry['category'], { dot: string; bg: string; color: string }> = {
  auth: { dot: 'bg-salis-blue', bg: 'rgba(10,94,215,.08)', color: 'var(--salis-blue)' },
  data: { dot: 'bg-salis-bright', bg: 'rgba(11,179,255,.08)', color: 'var(--salis-bright-ink)' },
  system: { dot: 'bg-muted', bg: 'rgba(100,116,139,.06)', color: 'var(--text-muted)' },
}

/** The entry's action icon. Session/password-reset entities get a distinct
 *  icon per event (login vs. logout vs. reset); every other row is keyed off
 *  its mutation verb, since that is what the audit log actually records. */
function iconFor(entry: AuditLogEntry): string {
  if (entry.entity === 'session') {
    if (entry.action === 'create') return 'LogIn'
    if (entry.action === 'delete') return 'LogOut'
    return 'RefreshCw'
  }
  if (entry.entity === 'password_reset') return 'KeyRound'
  switch (entry.action) {
    case 'create': return 'Plus'
    case 'update': return 'Pencil'
    case 'delete': return 'Trash2'
    case 'restore': return 'RotateCcw'
    case 'approve': return 'CheckCircle'
    case 'reject':
    case 'decline': return 'XCircle'
    case 'transition': return 'ArrowRightCircle'
    case 'assign': return 'UserPlus'
    case 'post':
    case 'issue': return 'Receipt'
    case 'pay': return 'CreditCard'
    case 'export': return 'Download'
    default: return 'FileText'
  }
}

const ACTION_VERBS: Record<string, string> = {
  create: 'created',
  update: 'updated',
  delete: 'deleted',
  restore: 'restored',
  bulk_update: 'bulk-updated',
  bulk_delete: 'bulk-deleted',
  transition: 'moved',
  assign: 'assigned',
  approve: 'approved',
  reject: 'rejected',
  decline: 'declined',
  post: 'posted',
  issue: 'issued',
  pay: 'recorded payment on',
  movement: 'recorded a stock movement on',
  receive: 'received',
  reserve: 'reserved',
  release: 'released',
  command: 'sent a command to',
  export: 'exported',
  seed: 'seeded',
}

/** What the row reads as: "logged in" / "signed out" for the session
 *  entity, "requested a password reset" for that entity, and otherwise the
 *  mutation verb plus the entity it acted on — exactly what the row's own
 *  `action`/`entity` columns say, never invented detail. */
function describe(entry: AuditLogEntry, t: (s: string) => string): string {
  if (entry.entity === 'session') {
    if (entry.action === 'create') return t('logged in')
    if (entry.action === 'delete') return t('logged out')
    if (entry.action === 'reject') return t('had a session revoked for reuse')
    if (entry.action === 'update') return t('refreshed a session')
  }
  if (entry.entity === 'password_reset') return t('requested a password reset')
  const verb = t(ACTION_VERBS[entry.action] ?? entry.action)
  return `${verb} ${entry.entity.replace(/_/g, ' ')}`
}

function detailOf(entry: AuditLogEntry): string {
  return [entry.entityId, entry.reason].filter(Boolean).join(' — ')
}

/** The workshop's day, read in Riyadh time like every other date the design
 *  pairs (`formatDualDate`), so a late-evening UTC entry does not land on
 *  tomorrow's heading. Row times use the same zone, so a heading and the
 *  times under it always describe the same day. */
const WORKSHOP_TIME_ZONE = 'Asia/Riyadh'

function timeOf(entry: AuditLogEntry, language: Language): string {
  return formatTime(entry.at, language, { hour: '2-digit', minute: '2-digit', timeZone: WORKSHOP_TIME_ZONE })
}

const dayKeyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: WORKSHOP_TIME_ZONE })

interface DayGroup {
  key: string
  label: string
  entries: AuditLogEntry[]
}

/** Entries under one heading per day, in the order the server returned them
 *  (newest first). Only time is printed on a row, so without a day heading two
 *  entries a week apart read as the same morning. */
function groupByDay(entries: readonly AuditLogEntry[], language: Language): DayGroup[] {
  const groups: DayGroup[] = []
  for (const entry of entries) {
    const at = new Date(entry.at)
    const key = Number.isNaN(at.getTime()) ? entry.at : dayKeyFormat.format(at)
    const last = groups[groups.length - 1]
    if (last?.key === key) {
      last.entries.push(entry)
      continue
    }
    const label = formatDate(entry.at, language, { ...DATE, weekday: 'long', timeZone: WORKSHOP_TIME_ZONE })
    groups.push({ key, label, entries: [entry] })
  }
  return groups
}

export function AuditLog() {
  const { t, language, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const [filter, setFilter] = useState<FilterKey>('all')
  const [search, setSearch] = useState('')
  const [exporting, setExporting] = useState(false)
  const toast = useToast()
  const { can } = useSession()
  /* The server refuses without `audit:x`; a role that would only be refused
   * is not offered the button. */
  const mayExport = auditLogApi !== null && can('audit', 'x')

  /* The chip's category goes with the file. The search box is not sent: it
   * also matches the translated sentence each row reads as, which the server
   * cannot see, so it would narrow the file differently from the screen. */
  const exportCsv = async () => {
    if (!auditLogApi) return
    setExporting(true)
    try {
      const csv = await auditLogApi.exportCsv({ category: filter === 'all' ? undefined : filter })
      saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `audit-log-${new Date().toISOString().slice(0, 10)}.csv`)
    } catch (error) {
      toast.show({
        title: t('Could not export the audit log'),
        // admin-settings test pins the thrown Error's own sentence; only a
        // RepositoryError goes through the catalogue.
        description:
          error instanceof RepositoryError
            ? refusalText(error, t, rtl)
            : error instanceof Error
              ? error.message
              : refusalText(error, t, rtl),
        error: true,
      })
    } finally {
      setExporting(false)
    }
  }

  const query = useQuery<AuditLogEntry[]>({
    queryKey: ['audit-log', filter],
    queryFn: () => auditLogApi!.list({ category: filter === 'all' ? undefined : filter }),
    enabled: auditLogApi !== null,
  })

  const filtered = useMemo(() => {
    const entries = query.data ?? []
    const q = search.trim().toLowerCase()
    if (!q) return entries
    return entries.filter(
      (e) =>
        (e.actorName ?? '').toLowerCase().includes(q) ||
        describe(e, t).toLowerCase().includes(q) ||
        detailOf(e).toLowerCase().includes(q),
    )
  }, [query.data, search, t])
  const days = useMemo(() => groupByDay(filtered, language), [filtered, language])

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-salis-gradient text-white shadow-[0_8px_20px_rgba(10,94,215,.25)]">
            <Icon name="ScrollText" size={24} />
          </span>
          <div>
            <h1 className="font-display text-2xl font-black text-heading">{t('Audit Log')}</h1>
            <p className="mt-0.5 text-sm text-muted">{t('Track all system actions')}</p>
          </div>
        </div>
        <Card className="p-4">
          <EmptyState
            icon="ScrollText"
            title={t('Audit log requires a live API')}
            description={t('The audit trail is recorded server-side. Connect a live API to view system actions, login events and data changes.')}
          />
          <p className="mt-1 flex items-start justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">auditLog</span>
          </p>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex max-w-[1100px] animate-fade-up flex-col gap-5 motion-reduce:animate-none">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-salis-gradient text-white shadow-[0_8px_20px_rgba(10,94,215,.25)]">
            <Icon name="ScrollText" size={24} />
          </span>
          <div>
            <h1 className="font-display text-2xl font-black text-heading">{t('Audit Log')}</h1>
            <p className="mt-0.5 text-sm text-muted">{t('Track all system actions')}</p>
          </div>
        </div>
        {mayExport ? (
          <Button variant="subtle" disabled={exporting} onClick={() => void exportCsv()}>
            <Icon name="Download" size={14} />
            {exporting ? t('Exporting...') : t('Export')}
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <ChipGroup label={t('Filter by action type')}>
          {FILTERS.map((f) => (
            <Chip key={f.key} label={t(f.label)} selected={filter === f.key} onToggle={() => setFilter(f.key)} />
          ))}
        </ChipGroup>
        <Input
          icon="Search"
          inputSize="sm"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Search audit log...')}
          className="w-full sm:w-64"
          aria-label={t('Search audit log')}
        />
      </div>

      {query.isPending ? (
        <Card className="p-4">
          <Loading label={t('Loading the audit trail...')} />
        </Card>
      ) : query.isError ? (
        /* A failed read is not an empty trail: it says so, as an alert, with
         * the retry the Definition of Done requires (BLK-013 pack U). */
        <Card className="p-4">
          <ErrorState
            title={t('The audit trail could not be loaded')}
            description={t('Something went wrong reaching the server. Try again in a moment.')}
            onRetry={() => void query.refetch()}
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            icon="ScrollText"
            title={t('No audit entries')}
            description={
              search.trim() || filter !== 'all'
                ? t('No entries match the current search and filter.')
                : t('No trail entries recorded yet.')
            }
          />
        </Card>
      ) : isMobile ? (
        days.map((day) => (
          <section key={day.key} aria-labelledby={`audit-day-${day.key}`} className="flex flex-col gap-2.5">
            <h2 id={`audit-day-${day.key}`} className="m-0 text-[13px] font-bold text-heading">
              {day.label}
            </h2>
            {day.entries.map((entry) => {
              const style = CATEGORY_STYLE[entry.category]
              return (
                <Card key={entry.id} className="px-4 py-3">
                  <MobileCardHeader
                    leading={
                      <div className="flex items-center gap-2.5">
                        <span
                          className="flex flex-shrink-0 rounded-lg p-1.5"
                          style={{ background: style.bg, color: style.color }}
                        >
                          <Icon name={iconFor(entry)} size={14} />
                        </span>
                        <span className="text-[13px] font-semibold text-heading">
                          {entry.actorName ?? t('System')}
                        </span>
                      </div>
                    }
                    trailing={<span className="text-[11px] text-muted">{timeOf(entry, language)}</span>}
                  />
                  <MobileCardRow label={t('Action')} value={describe(entry, t)} />
                  <MobileCardRow label={t('Details')} value={detailOf(entry) || '—'} />
                  <MobileCardRow
                    label={t('IP')}
                    value={<span dir="ltr" className="font-mono">{entry.ip ?? '—'}</span>}
                  />
                </Card>
              )
            })}
          </section>
        ))
      ) : (
        days.map((day) => (
          <section key={day.key} aria-labelledby={`audit-day-${day.key}`} className="flex flex-col gap-2">
            <h2 id={`audit-day-${day.key}`} className="m-0 text-[13px] font-bold text-heading">
              {day.label}
            </h2>
            <Card className="overflow-hidden rounded-2xl p-0">
              <div className="p-6">
                <div className="relative" style={{ paddingInlineStart: '28px' }}>
                  <div
                    className="absolute bottom-0 top-0 w-0.5 bg-border"
                    style={{ insetInlineStart: '13px' }}
                  />
                  {day.entries.map((entry, idx) => {
                    const style = CATEGORY_STYLE[entry.category]
                    return (
                      <div
                        key={entry.id}
                        className={
                          'relative flex gap-4 py-3.5' +
                          (idx < day.entries.length - 1 ? ' border-0 border-b border-solid border-border' : '')
                        }
                      >
                        <span
                          className={'absolute h-2.5 w-2.5 rounded-full ' + style.dot}
                          style={{
                            insetInlineStart: '-22px',
                            top: '18px',
                            border: '2px solid var(--bg-page)',
                          }}
                        />
                        <div className="flex flex-1 items-start gap-3">
                          <span
                            className="flex flex-shrink-0 rounded-lg p-1.5"
                            style={{ background: style.bg, color: style.color }}
                          >
                            <Icon name={iconFor(entry)} size={14} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="m-0 text-[13px] text-body">
                              <span className="font-semibold text-heading">
                                {entry.actorName ?? t('System')}
                              </span>{' '}
                              {describe(entry, t)}
                            </p>
                            {detailOf(entry) && (
                              <p className="m-0 mt-0.5 text-[11px] text-muted">{detailOf(entry)}</p>
                            )}
                          </div>
                          <div className="flex-shrink-0 text-end">
                            <span className="text-[11px] text-muted">{timeOf(entry, language)}</span>
                            <p className="m-0 mt-0.5 font-mono text-[10px] text-muted" dir="ltr">
                              {entry.ip ?? '—'}
                            </p>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </Card>
          </section>
        ))
      )}
    </div>
  )
}
