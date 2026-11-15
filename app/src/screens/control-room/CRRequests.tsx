import { useState } from 'react'
import { AiSuggestionCard } from '@/components/ui/AiSuggestionCard'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { REQUEST_SLA } from '@/data/repository/apis-control-room'
import type {
  CrRequestBoardRow,
  CrRequestFilter,
  CrRequestOutcome,
  CrRequestTrack,
  CrRequestsBoard,
} from '@/data/repository/rows-control-room'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isNotServed, useControlRoomActions, useControlRoomRequestActions, useControlRoomRequests } from './data'
import { crHref } from './nav'
import { CrActionRow, CrFilterCards, CrLinkRow, CrPanel, CrStatRow, useUndoToast, type CrActionRowProps } from './parts'
import { fill, remaining, useCrRequestText, useCrText } from './text'

const TRACKS: readonly CrRequestTrack[] = ['signup', 'plan', 'customization', 'data', 'partners']

function endOfToday(): number {
  const d = new Date()
  d.setHours(23, 59, 59, 999)
  return d.getTime()
}

/** «الطلبات» — every request a tenant or a partner sent the platform
 *  (CRRequests.Web / .iOS): sign-ups, plan changes, customizations, data
 *  jobs and partners, one tab each.
 *
 *  The four cards filter the tab's list (all, mine, due today, passed the
 *  automatic checks). Each line carries its one action, which turns into its
 *  outcome in place and raises the toast with Undo. The suggestion approves
 *  in one go the customizations that change no mandatory invoice field. Beside
 *  it: every request's path, the SLA of each kind, and the next sign-up's
 *  detailed review once that screen is routed.
 *
 *  States and the read/act/undo loop follow `CRHome`. */
export function CRRequests() {
  const { t } = usePreferences()
  const board = useControlRoomRequests()

  if (board.isPending) {
    return (
      <>
        <RequestsHeader />
        <Card className="p-6">
          <Loading label={t('Reading the requests…')} />
        </Card>
      </>
    )
  }

  if (board.isError) {
    return (
      <>
        <RequestsHeader />
        <Card className="p-4">
          {isNotServed(board.error) ? (
            <EmptyState
              icon="Server"
              title={t('This server does not serve the requests queue yet')}
              description={t('Requests, their SLAs and their owners are read from the platform API. Nothing is shown here rather than invented requests.')}
            />
          ) : (
            <ErrorState title={t('Could not read the requests')} onRetry={() => void board.refetch()} />
          )}
        </Card>
      </>
    )
  }

  return <RequestsBody data={board.data} />
}

function RequestsHeader() {
  const { t } = usePreferences()
  return (
    <PageHeader
      title={t('Requests')}
      titleEn="Requests"
      subtitle={t('Subscriptions, upgrades, customizations and data imports · every request has an SLA and an owner')}
    />
  )
}

function RequestsBody({ data }: { data: CrRequestsBoard }) {
  const { t, language } = usePreferences()
  const { userName } = useSession()
  const text = useCrText()
  const words = useCrRequestText()
  const say = useUndoToast()
  const { act } = useControlRoomRequestActions()
  const { approveRequests } = useControlRoomActions()
  const [track, setTrack] = useState<CrRequestTrack>('signup')
  const [filter, setFilter] = useState<CrRequestFilter>('all')
  const [suggestionDismissed, setSuggestionDismissed] = useState(false)
  const [bulkDone, setBulkDone] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  const dayEnd = endOfToday()
  const staffName = (id: string | null) => {
    const member = data.staff.find((s) => s.id === id)
    return member ? text.firstName(member) : ''
  }
  const when = (iso: string) => formatDate(iso, language, { weekday: 'long', hour: 'numeric', minute: '2-digit' })

  const cards = [
    { key: 'all' as const, label: t('All'), value: data.counts.all },
    { key: 'mine' as const, label: t('Mine'), value: data.counts.mine },
    { key: 'due' as const, label: t('SLA ends today'), value: data.counts.due, attention: true },
    { key: 'auto' as const, label: t('Passed the automatic checks'), value: data.counts.auto },
  ]

  const matches = ({ request, tracking }: CrRequestBoardRow) => {
    if (tracking.track !== track) return false
    switch (filter) {
      case 'all':
        return true
      case 'mine':
        return tracking.ownerId !== null && tracking.ownerId === data.viewerId
      case 'due':
        return Date.parse(tracking.dueAt) <= dayEnd
      case 'auto':
        return request.autoChecksPassed
    }
  }

  /** What an action did, in words — the line's outcome and the toast's. */
  function result({ request, tracking }: CrRequestBoardRow, outcome: CrRequestOutcome): string {
    switch (outcome.action) {
      case 'approve':
        switch (tracking.topic) {
          case 'subscription':
            return t('Approved · set-up link sent')
          case 'branch_add':
            return t('Approved · branch added')
          case 'refund':
            return t('Refund approved')
          case 'invoice_template':
            return t('Approved · applied')
          case 'custom_field':
            return t('Approved · the field shows')
          case 'insurer':
            return t('Approved · insurance portal on')
          case 'fleet':
            return t('Approved · fleet portal on')
          default:
            return t('Approved')
        }
      case 'approve_discount':
        return t('Approved · contract sent')
      case 'activate_trial':
        return t('Trial activated')
      case 'request_document':
        if (tracking.findings.includes('needs_authorization')) return t('Authorization requested on WhatsApp')
        if (tracking.topic === 'supplier') return t('Updated certificate requested')
        return t('Document requested')
      case 'reject':
        return t('Rejected · reason and alternative sent')
      case 'refer_success':
        return fill(t('Referred to {name}'), { name: staffName(outcome.assigneeId) })
      case 'review_conversion':
        return t('Comparison opened')
      case 'verify_domain':
        return t('Verification started · DNS record')
      case 'schedule':
        return fill(t('Scheduled for {when}'), { when: outcome.scheduledFor ? when(outcome.scheduledFor) : '' })
      case 'approve_skipping':
        return fill(t('Imported {count} · row report sent'), { count: (outcome.count ?? 0).toLocaleString('en-US') })
      case 'book_session':
        return fill(t('Booked {when}'), { when: outcome.scheduledFor ? when(outcome.scheduledFor) : '' })
      case 'run':
        return request.kind === 'data' ? t('Copied') : t('Done')
    }
  }

  function describe(row: CrRequestBoardRow): Omit<CrActionRowProps, 'action'> {
    const { request: r, tracking: k } = row
    const tenant = text.name({ name: r.tenantName, nameAr: r.tenantNameAr })
    const city = r.city || r.cityAr ? text.name({ name: r.city ?? '', nameAr: r.cityAr }) : null
    const amount = r.amountHalalas !== null ? formatHalalas(r.amountHalalas, { bare: true }) : undefined
    const branches = r.branches !== null ? fill(t('{count} branches'), { count: r.branches }) : null
    const plan = r.plan ? text.plan(r.plan) : null
    const from = k.fromPlan ? text.plan(k.fromPlan) : ''

    let suffix: string | null = city
    let parts: (string | null)[] = []
    let chip: CrActionRowProps['chip']
    let value: string | undefined
    const ready = r.autoChecksPassed && k.findings.every((f) => f === 'cr_vat_format_ok' || f === 'cr_format_ok' || f === 'licence_on_file')

    switch (k.topic) {
      case 'subscription':
        parts = [plan, branches]
        chip = ready ? { label: t('Ready to approve'), tone: 'done' } : { label: t('Needs checking'), tone: 'attention' }
        value = amount
        break
      case 'trial':
        parts = [k.trialDays !== null ? fill(t('{days}-day trial'), { days: k.trialDays }) : null]
        chip = { label: t('Trial period'), tone: 'progress' }
        break
      case 'individual':
        suffix = t('Individual request')
        chip = { label: t('Rejection suggested'), tone: 'attention' }
        break
      case 'plan_upgrade':
        parts = [
          fill(t('{from} → {to}'), { from, to: plan ?? '' }),
          branches,
          r.discountPct ? fill(t('{pct}% discount'), { pct: r.discountPct }) : null,
        ]
        chip = r.discountPct ? { label: t('Discount'), tone: 'attention' } : { label: t('Upgrade'), tone: 'progress' }
        value = amount
        break
      case 'plan_downgrade':
        parts = [fill(t('Downgrade from {from} to {to}'), { from, to: plan ?? '' }), r.detail]
        chip = { label: t('Churn risk'), tone: 'attention' }
        break
      case 'branch_add':
        parts = [t('Add a branch'), r.detail, amount ? fill(t('{amount} a month'), { amount }) : null]
        value = amount
        break
      case 'refund':
        parts = [
          fill(t('Refund {amount}'), { amount: amount ?? '' }),
          r.requestedById ? fill(t('Requested by {name}'), { name: staffName(r.requestedById) }) : null,
          r.needsSecondApproval ? t('Needs a second approval') : null,
        ]
        chip = { label: t('Approval'), tone: 'attention' }
        value = amount
        break
      case 'invoice_template':
        parts = [r.detail]
        chip = { label: t('Invoice template'), tone: 'progress' }
        break
      case 'template_import':
        parts = [r.detail]
        chip = { label: t('Import'), tone: 'progress' }
        break
      case 'custom_domain':
        parts = [r.detail]
        chip = { label: t('Custom domain'), tone: 'progress' }
        break
      case 'custom_field':
        parts = [r.detail]
        chip = { label: t('Custom field'), tone: 'progress' }
        break
      case 'translation':
        parts = [r.detail]
        chip = { label: t('Translation'), tone: 'neutral' }
        break
      case 'customer_import':
        parts = [
          k.quantity !== null ? fill(t('Import {count} customers'), { count: k.quantity.toLocaleString('en-US') }) : null,
          r.detail,
          k.invalidRows ? fill(t('{count} rows without a mobile'), { count: k.invalidRows }) : null,
        ]
        chip = { label: t('Import'), tone: 'progress' }
        break
      case 'migration':
        parts = [r.detail, branches]
        chip = { label: t('Migration'), tone: 'attention' }
        break
      case 'setup_copy':
        parts = [r.detail]
        break
      case 'insurer':
        suffix = t('Insurance company')
        parts = [k.quantity !== null ? fill(t('{count} users'), { count: k.quantity }) : null]
        chip = ready ? { label: t('Ready to approve'), tone: 'done' } : { label: t('Needs checking'), tone: 'attention' }
        break
      case 'fleet':
        suffix = t('Fleet')
        parts = [
          k.quantity !== null ? fill(t('{count} vehicles'), { count: k.quantity }) : null,
          k.linkedWorkshops !== null ? fill(t('linked to {count} workshops on SALIS'), { count: k.linkedWorkshops }) : null,
        ]
        chip = ready ? { label: t('Ready to approve'), tone: 'done' } : { label: t('Needs checking'), tone: 'attention' }
        break
      case 'supplier':
        suffix = t('Supplier')
        chip = { label: t('Needs checking'), tone: 'attention' }
        break
    }

    const open = r.status === 'pending' && !k.outcome
    const due = Date.parse(k.dueAt)
    let clock: string | null = null
    if (open && due <= dayEnd) {
      const left = remaining(due - Date.now())
      clock = left.late
        ? fill(t('{time} overdue'), { time: left.label })
        : left.minutes < 60
          ? fill(t('{minutes} min left'), { minutes: left.minutes })
          : fill(t('{time} left'), { time: left.label })
    }

    return {
      title: suffix ? `${tenant} · ${suffix}` : tenant,
      subtitle: [...parts, ...k.findings.map(words.finding), clock].filter(Boolean).join(' · '),
      chip,
      value,
      outcome: k.outcome ? result(row, k.outcome) : undefined,
    }
  }

  const run = async (row: CrRequestBoardRow, title: string) => {
    setBusy(row.request.id)
    try {
      const done = await act.mutateAsync({ requestId: row.request.id, actor: { name: userName } })
      say(`${title} · ${result(row, done.outcome)}`, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(null)
    }
  }

  const approveAll = async () => {
    const ids = data.bulkApprovable.map((r) => r.id)
    try {
      const done = await approveRequests.mutateAsync(ids)
      setBulkDone(true)
      say(fill(t('{count} requests approved'), { count: ids.length }), async () => {
        await done.undo()
        setBulkDone(false)
      })
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  const rows = data.rows.filter(matches)
  const reviewHref = data.nextSignup ? crHref('review', data.nextSignup.id) : null
  const steps = [
    { key: 'received', label: t('Received'), auto: true },
    { key: 'auto_check', label: t('Automatic check'), auto: true },
    { key: 'review', label: t('Review'), auto: false },
    { key: 'decision', label: t('Decision'), auto: false },
    { key: 'notified', label: t('Tenant informed'), auto: false },
  ]

  return (
    <>
      <RequestsHeader />

      <Tabs value={track} onChange={(id) => setTrack(id as CrRequestTrack)} variant="pill" className="flex flex-col gap-4">
        <TabList label="View">
          {TRACKS.map((key) => (
            <Tab key={key} id={key}>
              {`${words.track(key)} · ${data.counts.byTrack[key]}`}
            </Tab>
          ))}
        </TabList>

        <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />

        <TabPanel id={track} className="flex flex-wrap items-start gap-4 desktop:gap-5">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
            {data.bulkApprovable.length > 0 && !suggestionDismissed ? (
              <AiSuggestionCard
                action={
                  bulkDone
                    ? undefined
                    : { label: fill(t('Approve {count}'), { count: data.bulkApprovable.length }), onClick: () => void approveAll() }
                }
                onDismiss={() => setSuggestionDismissed(true)}
              >
                <span className="flex flex-col gap-1">
                  <span>
                    {fill(t('{count} requests passed every automatic check and need no person’s decision.'), {
                      count: data.bulkApprovable.length,
                    })}
                  </span>
                  {bulkDone ? (
                    <span role="status" className="inline-flex items-center gap-1 text-[13px] font-semibold">
                      <Icon name="Check" size={16} />
                      {t('Done')}
                    </span>
                  ) : null}
                </span>
              </AiSuggestionCard>
            ) : null}

            <CrPanel title={t('Requests')}>
              {rows.length ? (
                rows.map((row) => {
                  const line = describe(row)
                  return (
                    <CrActionRow
                      key={row.request.id}
                      {...line}
                      action={{
                        label: words.action(row.tracking.action),
                        busy: busy === row.request.id,
                        onClick: () => void run(row, line.title),
                      }}
                    />
                  )
                })
              ) : (
                <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
              )}
            </CrPanel>
          </div>

          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
            <CrPanel title={t('Every request’s path')}>
              <ol className="m-0 flex list-none flex-col p-0">
                {steps.map((step, index) => (
                  <li key={step.key} className="flex min-h-10 items-center gap-2.5 border-t border-border text-sm text-body">
                    <span
                      aria-hidden="true"
                      className={
                        step.auto
                          ? 'flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-salis-blue text-white'
                          : 'flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-border bg-card font-mono text-xs font-semibold text-heading'
                      }
                    >
                      {step.auto ? <Icon name="Check" size={14} /> : index + 1}
                    </span>
                    <span>{step.label}</span>
                    {step.auto ? <span className="ms-auto text-xs text-muted">{t('Automatic')}</span> : null}
                  </li>
                ))}
              </ol>
            </CrPanel>

            <CrPanel title={t('SLAs')}>
              <CrStatRow label={words.track('signup')} value={slaLabel(REQUEST_SLA.signup)} />
              <CrStatRow label={words.track('plan')} value={slaLabel(REQUEST_SLA.plan)} />
              <CrStatRow label={words.track('customization')} value={slaLabel(REQUEST_SLA.customization)} />
              <CrStatRow label={t('Data import')} value={slaLabel(REQUEST_SLA.data)} />
            </CrPanel>

            {reviewHref && data.nextSignup ? (
              <CrPanel title={t('Detailed review')}>
                <CrLinkRow
                  to={reviewHref}
                  title={text.name({ name: data.nextSignup.tenantName, nameAr: data.nextSignup.tenantNameAr })}
                  caption={t('Documents, checks and the decision')}
                />
              </CrPanel>
            ) : null}
          </div>
        </TabPanel>
      </Tabs>
    </>
  )

  function slaLabel(spec: { hours: number } | { workingDays: number }): string {
    if ('hours' in spec) return fill(t('{hours} h'), { hours: spec.hours })
    if (spec.workingDays === 1) return t('1 working day')
    if (spec.workingDays === 2) return t('2 working days')
    return fill(t('{days} working days'), { days: spec.workingDays })
  }
}
