import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import {
  pdplAdminApi,
  type ConsentRegisterRow,
  type DataSubjectRequestRow,
  type DataSubjectRequestStatus,
  type DataSubjectRequestType,
} from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { IsoDate, NotTrackedNote, Pill, ServerTotalsNote, type Tone } from './shared'
import { refusalText } from '@/lib/refusal-text'

/** Privacy Requests — the PDPL consent register and the data-subject queue
 *  (OC-03 · N50).
 *
 *  Two registers on one screen, because they answer the two halves of the same
 *  question: on what basis do we hold this person's data, and what have they
 *  asked us to do about it.
 *
 *  **The deadline is this tenant's figure, and the screen says it needs
 *  counsel.** There is no legal response period in the product: the server
 *  sends `responseDays` (null until someone configures it) and
 *  `counselConfirmationRequired`, and a request raised while the period is
 *  unset shows **no due date at all** rather than a guessed one. The note under
 *  the period says it must be confirmed with counsel in the tenant's own
 *  jurisdiction — it is rendered from the server's flag rather than hard-coded
 *  here, so it cannot be dropped by a later edit to this file while the server
 *  still means it.
 *
 *  **The register is read, not owned.** The AI opt-in row comes from
 *  `ai_org_settings` and the marketing rows from `marketing_consent_records` —
 *  the stores that existed before this register did — so there is no way to
 *  grant either of those consents from here, and the `origin` column says which
 *  table each row was read from. A consent that could be granted in two places
 *  is one this system could forge.
 *
 *  **Erasure is not on this screen.** V5-04's Data Subject Requests screen owns
 *  it, with the identity check in front of it and the data-class taxonomy
 *  behind it; this one handles the access and correction half and the register
 *  beside it. A second place to file an erasure would be a second place for it
 *  to go wrong.
 *
 *  **The queue is ordered by what needs answering first** — oldest due date,
 *  undated last — because the screen does not re-sort and newest-first buried
 *  the overdue request under every later submission. */

const STATUS_TONE: Record<DataSubjectRequestStatus, Tone> = {
  received: 'orange',
  verifying: 'orange',
  in_progress: 'blue',
  completed: 'navy',
  refused: 'neutral',
  withdrawn: 'neutral',
}

const STATUS_LABEL: Record<DataSubjectRequestStatus, string> = {
  received: 'Received',
  verifying: 'Verifying identity',
  in_progress: 'In progress',
  completed: 'Completed',
  refused: 'Refused',
  withdrawn: 'Withdrawn',
}

const TYPE_LABEL: Record<DataSubjectRequestType, string> = {
  access: 'Access',
  correction: 'Correction',
}

const PURPOSE_LABEL: Record<string, string> = {
  ai_processing: 'AI processing',
  marketing: 'Marketing contact',
  attendance_location: 'Location at punch',
}

const ORIGIN_LABEL: Record<string, string> = {
  ai_org_settings: 'AI settings',
  marketing_consent_records: 'Marketing consent log',
  consent_records: 'Consent register',
}

/** The moves offered from each state, mirroring
 *  `DATA_SUBJECT_REQUEST_STATUS_TRANSITIONS`. The server refuses anything else,
 *  so this list decides what is offered and never what is allowed. */
const NEXT: Record<DataSubjectRequestStatus, readonly DataSubjectRequestStatus[]> = {
  received: ['verifying', 'refused'],
  verifying: ['in_progress', 'refused'],
  in_progress: ['completed', 'refused'],
  completed: [],
  refused: [],
  withdrawn: [],
}

const MOVE_LABEL: Record<DataSubjectRequestStatus, string> = {
  received: 'Reopen',
  verifying: 'Start verifying',
  in_progress: 'Accept identity',
  completed: 'Carry out and complete',
  refused: 'Refuse',
  withdrawn: 'Withdrawn',
}

/** The three statuses the transition table treats as final, so a move into one
 *  must carry a stated outcome. The server refuses it without one. */
const TERMINAL: readonly DataSubjectRequestStatus[] = ['completed', 'refused', 'withdrawn']

const QUERY_REQUESTS = ['pdpl', 'requests'] as const
const QUERY_REGISTER = ['pdpl', 'consent-register'] as const
const QUERY_SETTINGS = ['pdpl', 'settings'] as const

/** The response period: this tenant's own figure, or nothing. */
function ResponsePeriod() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const mayConfigure = can('compliance', 'c')
  const [draft, setDraft] = useState('')

  const settings = useQuery({
    queryKey: QUERY_SETTINGS,
    queryFn: () => pdplAdminApi!.settings(),
    enabled: pdplAdminApi !== null,
  })

  const save = useMutation({
    mutationFn: (responseDays: number | null) => pdplAdminApi!.setResponseDays(responseDays),
    onSuccess: (next) => {
      client.setQueryData(QUERY_SETTINGS, next)
      void client.invalidateQueries({ queryKey: QUERY_REQUESTS })
      setDraft('')
      toast.show({
        title: t(next.responseDays === null ? 'Response period cleared' : 'Response period saved'),
        description:
          next.responseDays === null
            ? t('New requests will carry no due date until a period is set again.')
            : t('Confirm the period with counsel before relying on these due dates.'),
      })
    },
    onError: (error: Error) => toast.show({ title: t('Could not save'), description: refusalText(error, t, rtl), error: true }),
  })

  /* `null` is reserved for a response that loaded and genuinely holds no
   * period. Collapsing the loading and error states into it would tell the
   * operator "no period is configured" on a network blip — and on a persistent
   * failure it would say so for ever. For a feature whose whole position is
   * "this product asserts no deadline", claiming the tenant has not set one
   * when the server may hold one is exactly the wrong way to be wrong. */
  const loaded = settings.isSuccess ? settings.data : null
  const current = loaded ? loaded.responseDays : null
  const valid = /^\d{1,3}$/.test(draft.trim()) && Number(draft) >= 1 && Number(draft) <= 365

  return (
    <Card className="flex flex-col gap-3 p-4">
      <p className="m-0 text-[13px] font-semibold text-heading">{t('Response period')}</p>
      {settings.isLoading ? (
        <Loading />
      ) : settings.isError ? (
        <ErrorState
          description={(settings.error as Error | null)?.message}
          onRetry={() => void settings.refetch()}
        />
      ) : (
      <p className="m-0 text-[13px] text-muted">
        {current === null
          ? t(
              'No response period is configured, so requests are recorded with no due date. This product does not assume a legal deadline.',
            )
          : t('Requests are due this many days after they are received:')}{' '}
        {current === null ? null : (
          <span dir="ltr" className="font-mono text-heading">
            {current}
          </span>
        )}
      </p>
      )}

      {/* The warning the brief requires, rendered from the server's own flag so
          it cannot be dropped here while the server still means it. */}
      {loaded?.counselConfirmationRequired ? (
        <div className="flex items-start gap-3 rounded-lg border border-border bg-inset px-4 py-3 text-[13px]">
          <span className="flex flex-shrink-0 rounded-lg bg-tint-orange p-2 text-salis-orange" aria-hidden>
            <Icon name="Scale" size={16} />
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-heading">{t('Confirm this period with legal counsel')}</p>
            <p className="mt-0.5 text-muted">
              {t(
                'The number of days is a setting, not a figure this product knows. Confirm the statutory response period for your jurisdiction with counsel before relying on these due dates in a report or a reply to a data subject.',
              )}
            </p>
          </div>
        </div>
      ) : null}

      {mayConfigure && settings.isSuccess ? (
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted">{t('Days from receipt')}</span>
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              inputMode="numeric"
              dir="ltr"
              inputSize="sm"
              aria-label={t('Response period in days from receipt')}
              className="w-28 font-mono"
            />
          </label>
          <Button size="sm" onClick={() => save.mutate(Number(draft))} disabled={!valid || save.isPending}>
            {save.isPending ? t('Saving...') : t('Save Period')}
          </Button>
          {current === null ? null : (
            <Button
              size="sm"
              variant="subtle"
              onClick={() => save.mutate(null)}
              disabled={save.isPending}
              aria-label={t('Clear the response period')}
            >
              {t('Clear')}
            </Button>
          )}
        </div>
      ) : null}
      <NotTrackedNote>
        {t(
          'A request already raised keeps the due date it was given, together with the period it was computed from, so changing this does not rewrite what was promised.',
        )}
      </NotTrackedNote>
    </Card>
  )
}

/** The consent register: three sources, one list, each row saying which. */
function ConsentRegister() {
  const { t, language } = usePreferences()
  const register = useQuery({
    queryKey: QUERY_REGISTER,
    queryFn: () => pdplAdminApi!.register(),
    enabled: pdplAdminApi !== null,
  })

  const columns: Column<ConsentRegisterRow>[] = [
    {
      header: 'Data subject',
      cell: (r) =>
        r.subjectLabel ?? (
          <span className="text-muted">
            {r.subjectKind === 'organization' ? t('This organization') : t('No name shown')}
          </span>
        ),
    },
    { header: 'Purpose', cell: (r) => t(PURPOSE_LABEL[r.purpose] ?? r.purpose) },
    { header: 'Channel', cell: (r) => t(r.channel === 'platform' ? 'In the product' : r.channel) },
    {
      header: 'Standing',
      cell: (r) => (
        <Pill tone={r.active ? 'blue' : 'neutral'}>{t(r.active ? 'Consent given' : 'No consent')}</Pill>
      ),
    },
    { header: 'Decided', cell: (r) => <IsoDate value={r.grantedAt ?? r.withdrawnAt} /> },
    {
      header: 'Notice version',
      cell: (r) => r.textVersion ?? <span className="text-muted">{t('Not recorded')}</span>,
      code: true,
    },
    { header: 'Recorded in', cell: (r) => t(ORIGIN_LABEL[r.origin] ?? r.origin) },
  ]

  if (pdplAdminApi === null) return <ServerTotalsNote endpoint="pdpl/consent-register" />

  if (register.isError) {
    return (
      <Card className="p-6">
        <ErrorState
          description={(register.error as Error | null)?.message}
          onRetry={() => void register.refetch()}
        />
      </Card>
    )
  }

  const rows = register.data?.rows ?? []

  return (
    <Card className="flex flex-col gap-3 p-4">
      <p className="m-0 text-[13px] font-semibold text-heading">{t('Consent register')}</p>
      <p className="m-0 text-[13px] text-muted">
        {t(
          'Every purpose this workshop relies on consent for, and the standing decision on each. Two of them are recorded where they are taken and read from there, so they cannot be granted from this screen:',
        )}{' '}
        {(register.data?.reusedPurposes ?? [])
          .map((purpose) => t(PURPOSE_LABEL[purpose] ?? purpose))
          .join(language === 'ar' ? '، ' : ', ')}
        {'.'}
      </p>
      <DataTable
        caption="Consent register"
        columns={columns}
        rows={rows}
        rowKey={(r, index) => `${r.subjectKind}-${r.subjectId ?? 'none'}-${r.purpose}-${r.channel}-${index}`}
        loading={register.isLoading}
        mobileCard={(r) => (
          <>
            <MobileCardHeader
              title={t(PURPOSE_LABEL[r.purpose] ?? r.purpose)}
              trailing={
                <Pill tone={r.active ? 'blue' : 'neutral'}>{t(r.active ? 'Consent given' : 'No consent')}</Pill>
              }
            />
            <MobileCardRow
              label={t('Data subject')}
              value={
                r.subjectLabel ??
                (r.subjectKind === 'organization' ? t('This organization') : t('No name shown'))
              }
            />
            <MobileCardRow label={t('Recorded in')} value={t(ORIGIN_LABEL[r.origin] ?? r.origin)} />
            <MobileCardRow label={t('Decided')}>
              <IsoDate value={r.grantedAt ?? r.withdrawnAt} />
            </MobileCardRow>
          </>
        )}
        empty={
          <EmptyState
            icon="FileCheck"
            title={t('No consent decisions recorded yet')}
            description={t(
              'A decision appears here once the AI opt-in is taken, a customer answers the marketing notice in their portal, or a consent is recorded against a purpose this register holds.',
            )}
          />
        }
      />
    </Card>
  )
}

/** The note a closing move needs, with what the subject actually asked for
 *  beside it.
 *
 *  One component for both terminal moves, because both need the same thing from
 *  the server: a stated outcome. The request's own words are shown here because
 *  the queue could not show them — staff were being asked to record what was
 *  done about a correction without being able to see what needed correcting. */
function CloseConfirm({
  row,
  target,
  onCancel,
  onConfirm,
  pending,
}: {
  row: DataSubjectRequestRow
  target: Extract<DataSubjectRequestStatus, 'completed' | 'refused'>
  onCancel: () => void
  onConfirm: (note: string) => void
  pending: boolean
}) {
  const { t } = usePreferences()
  const [note, setNote] = useState('')
  return (
    <Card className="flex flex-col gap-3 p-4">
      <p className="m-0 text-[13px] font-semibold text-heading">
        {target === 'completed' ? t('Complete this request') : t('Refuse this request')}{' '}
        <span dir="ltr" className="font-mono text-[12px] text-muted">
          {row._id}
        </span>
      </p>

      {/* What the subject actually asked for, so the outcome is written against
          it rather than from memory. */}
      <div className="rounded-lg border border-border bg-inset px-4 py-3 text-[13px]">
        <p className="m-0 font-semibold text-heading">
          {t(TYPE_LABEL[row.type])} · {t('what they asked for')}
        </p>
        <p className="m-0 mt-0.5 whitespace-pre-wrap text-muted">{row.detail}</p>
      </div>

      <p className="m-0 text-[13px] text-muted">
        {t(
          'A closed request has to say what was done and on what ground, so the record is a decision rather than a row that stopped.',
        )}
      </p>

      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">{t('Outcome to record')}</span>
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          inputSize="sm"
          aria-label={t('Outcome to record for this request')}
          placeholder={t('What was done, and on what basis')}
        />
      </label>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => onConfirm(note.trim())} disabled={note.trim().length === 0 || pending}>
          {pending
            ? t('Saving...')
            : target === 'completed'
              ? t('Complete Request')
              : t('Refuse Request')}
        </Button>
        <Button size="sm" variant="subtle" onClick={onCancel} disabled={pending}>
          {t('Cancel')}
        </Button>
      </div>
    </Card>
  )
}

export function PrivacyRequests() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const [query, setQuery] = useState('')
  /** The closing move awaiting its outcome note, if any. */
  const [closing, setClosing] = useState<{
    row: DataSubjectRequestRow
    target: Extract<DataSubjectRequestStatus, 'completed' | 'refused'>
  } | null>(null)

  const mayMove = can('compliance', 'e')

  const requests = useQuery({
    queryKey: QUERY_REQUESTS,
    queryFn: () => pdplAdminApi!.requests(),
    enabled: pdplAdminApi !== null,
  })

  const advance = useMutation({
    mutationFn: (input: {
      id: string
      status: DataSubjectRequestStatus
      outcomeNote?: string | null
      _version?: number
    }) =>
      pdplAdminApi!.advance(input.id, {
        status: input.status,
        outcomeNote: input.outcomeNote ?? null,
        _version: input._version,
      }),
    onSuccess: (next) => {
      void client.invalidateQueries({ queryKey: QUERY_REQUESTS })
      setClosing(null)
      toast.show({ title: t('Request moved'), description: t(STATUS_LABEL[next.status]) })
    },
    onError: (error: Error) => toast.show({ title: t('Could not update'), description: refusalText(error, t, rtl), error: true }),
  })

  const rows = requests.data?.rows ?? []

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((r) =>
      [r.subjectLabel, r.detail, r.outcomeNote, TYPE_LABEL[r.type], STATUS_LABEL[r.status]].some((v) =>
        (v ?? '').toLowerCase().includes(needle),
      ),
    )
  }, [rows, query])

  const open = rows.filter((r) => NEXT[r.status].length > 0)
  const stats: Stat[] = [
    { label: 'Open Requests', value: open.length, caption: 'Still being worked on', highlight: true },
    {
      label: 'Awaiting Identity',
      value: open.filter((r) => r.status === 'verifying').length,
      caption: 'Identity being established',
      tone: 'warning',
    },
    {
      label: 'Past Their Due Date',
      value: open.filter((r) => r.dueOn !== null && r.dueOn < new Date().toISOString().slice(0, 10)).length,
      caption: 'Counted only where a period is configured',
      tone: 'warning',
    },
    { label: 'Closed', value: rows.length - open.length, caption: 'Completed, refused or withdrawn', tone: 'info' },
  ]

  /** The buttons a row offers, which is never more than the server allows.
   *
   *  A terminal move opens the note panel instead of sending straight away,
   *  because the server requires a stated outcome for one — sending without it
   *  would be a 400 the operator could not have anticipated. */
  const moves = (r: DataSubjectRequestRow) =>
    NEXT[r.status].map((target) => {
      const terminal = TERMINAL.includes(target)
      const onClick = terminal
        ? () => setClosing({ row: r, target: target as 'completed' | 'refused' })
        : /* `_version` claims the row this screen read, so a queue that has
           * moved under the operator says so instead of failing on the
           * transition. */
          () => advance.mutate({ id: r._id, status: target, _version: r._version })
      return (
        <Button
          key={target}
          size="sm"
          variant="subtle"
          disabled={!mayMove || advance.isPending}
          onClick={onClick}
          aria-label={`${t(MOVE_LABEL[target])}: ${r.subjectLabel ?? t('No name shown')}`}
        >
          {t(MOVE_LABEL[target])}
        </Button>
      )
    })

  const columns: Column<DataSubjectRequestRow>[] = [
    {
      header: 'Data subject',
      cell: (r) => r.subjectLabel ?? <span className="text-muted">{t('No name shown')}</span>,
    },
    { header: 'Asking For', cell: (r) => t(TYPE_LABEL[r.type]) },
    {
      header: 'Status',
      cell: (r) => <Pill tone={STATUS_TONE[r.status]}>{t(STATUS_LABEL[r.status])}</Pill>,
    },
    { header: 'Received', cell: (r) => <IsoDate value={r.receivedAt} /> },
    {
      header: 'Due',
      cell: (r) =>
        r.dueOn === null ? (
          <span className="text-muted">{t('No period set')}</span>
        ) : (
          <IsoDate value={r.dueOn} />
        ),
    },
    { header: 'Handled By', cell: (r) => r.handledByName ?? <span className="text-muted">{'—'}</span> },
    {
      header: 'Outcome',
      cell: (r) => r.outcomeNote ?? <span className="text-muted">{'—'}</span>,
    },
    ...(mayMove
      ? [
          {
            header: 'Actions',
            cell: (r: DataSubjectRequestRow) => (
              <div className="flex flex-wrap items-center gap-2">{moves(r)}</div>
            ),
          },
        ]
      : []),
  ]

  if (pdplAdminApi === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader
          icon="ShieldCheck"
          title={t('Privacy Requests')}
          subtitle={t('Consent on record, and what data subjects have asked for')}
        />
        <ServerTotalsNote endpoint="pdpl/requests" />
      </div>
    )
  }

  if (requests.isError) {
    return (
      <Card className="p-6">
        <ErrorState
          description={(requests.error as Error | null)?.message}
          onRetry={() => void requests.refetch()}
        />
      </Card>
    )
  }

  const table = (
    <DataTable
      caption="Data subject requests"
      columns={columns}
      rows={filtered}
      rowKey={(r) => r._id}
      loading={requests.isLoading}
      mobileCard={(r) => (
        <>
          <MobileCardHeader
            title={t(TYPE_LABEL[r.type])}
            trailing={<Pill tone={STATUS_TONE[r.status]}>{t(STATUS_LABEL[r.status])}</Pill>}
          />
          <MobileCardRow label={t('Subject')} value={r.subjectLabel ?? t('No name shown')} />
          <MobileCardRow label={t('Received')}>
            <IsoDate value={r.receivedAt} />
          </MobileCardRow>
          <MobileCardRow label={t('Due')}>
            {r.dueOn === null ? t('No period set') : <IsoDate value={r.dueOn} />}
          </MobileCardRow>
          {mayMove ? (
            <MobileCardRow>
              <div className="flex flex-wrap gap-2">{moves(r)}</div>
            </MobileCardRow>
          ) : null}
        </>
      )}
      empty={
        <EmptyState
          icon="ShieldCheck"
          title={t(rows.length === 0 ? 'No privacy requests yet' : 'No requests match the search')}
          description={
            rows.length === 0
              ? t('A request appears here when a customer submits one from their portal.')
              : undefined
          }
        />
      }
    />
  )

  const confirmation = closing ? (
    <CloseConfirm
      row={closing.row}
      target={closing.target}
      pending={advance.isPending}
      onCancel={() => setClosing(null)}
      onConfirm={(note) =>
        advance.mutate({
          id: closing.row._id,
          status: closing.target,
          outcomeNote: note,
          _version: closing.row._version,
        })
      }
    />
  ) : null

  const search = (
    <Input
      type="search"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder={t('Subject, request or outcome')}
      aria-label={t('Search privacy requests')}
      inputSize="sm"
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader
          icon="ShieldCheck"
          title={t('Privacy Requests')}
          subtitle={t('Consent on record, and what data subjects have asked for')}
        />
        <ResponsePeriod />
        {confirmation}
        <StatRow stats={stats} />
        {search}
        {table}
        <ConsentRegister />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader
        icon="ShieldCheck"
        title={t('Privacy Requests')}
        subtitle={t('Consent on record, and what data subjects have asked for')}
      />
      <ResponsePeriod />
      {confirmation}
      <StatRow stats={stats} />
      <div className="max-w-sm">{search}</div>
      {table}
      <ConsentRegister />
    </div>
  )
}
