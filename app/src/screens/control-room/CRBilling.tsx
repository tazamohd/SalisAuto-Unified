import { useState } from 'react'
import { AiSuggestionCard } from '@/components/ui/AiSuggestionCard'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Tab, TabList, Tabs } from '@/components/ui/Tabs'
import { controlRoomApi } from '@/data/repository/apis-control-room'
import type { CrBilling as CrBillingData, CrStaffRow } from '@/data/repository/rows-control-room'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { isNotServed, useCrBilling, useCrTenantsActions } from './data'
import { crHref } from './nav'
import { CrFilterCards, CrPanel, CrRecordRow, CrStatRow, useUndoToast, type CrActionRowProps } from './parts'
import { fill, useCrText, useCrTenantsText } from './text'

type BillingTab = 'invoices' | 'collection' | 'approvals' | 'plans'
type BillingFilter = 'all' | 'overdue' | 'approvals' | 'trials'

/** A line, the filter cards it answers to, and the record it opens. */
type BillingLine = CrActionRowProps & { key: string; tags: BillingFilter[]; to?: string | null }

const numbers = (n: number) => n.toLocaleString('en-US')

/** «الاشتراكات والفوترة» — the platform's own subscription billing
 *  (CRBilling.Web / .iOS): recurring revenue, collection, refunds and
 *  discounts, and the plans.
 *
 *  The cards filter the tab's lines, the way the board does (a card and a tab
 *  together). Each line's one action becomes its outcome in place with Undo on
 *  the toast. Refunds and discounts are the same requests the home queue
 *  lists, so approving one here decides it there too.
 *
 *  Display only at the money boundary: nothing here charges a card, issues a
 *  ZATCA invoice or calls a payment provider (register rows G-06 and G-16). A
 *  payment link or a reminder changes the demo store; a live build reads "not
 *  served" until the platform billing routes exist. */
export function CRBilling() {
  const { t } = usePreferences()
  const billing = useCrBilling()

  if (billing.isPending) {
    return (
      <>
        <BillingHeader />
        <Card className="p-6">
          <Loading label={t('Reading the platform billing…')} />
        </Card>
      </>
    )
  }

  if (billing.isError) {
    return (
      <>
        <BillingHeader />
        <Card className="p-4">
          {isNotServed(billing.error) ? (
            <EmptyState
              icon="Server"
              title={t('This server does not serve platform billing yet')}
              description={t('Subscriptions, collection and refunds are read from the platform API. Nothing is shown here rather than invented amounts.')}
            />
          ) : (
            <ErrorState title={t('Could not read the platform billing')} onRetry={() => void billing.refetch()} />
          )}
        </Card>
      </>
    )
  }

  return <BillingBody data={billing.data} />
}

function BillingHeader() {
  const { t } = usePreferences()
  return (
    <PageHeader
      title={t('Subscriptions & billing')}
      titleEn="Subscriptions & billing"
      subtitle={t('Recurring revenue, collection, refunds and plans · every invoice filed with ZATCA')}
    />
  )
}

function BillingBody({ data }: { data: CrBillingData }) {
  const { t, language } = usePreferences()
  const text = useCrText()
  const words = useCrTenantsText()
  const say = useUndoToast()
  const { billingAction, sendReminders } = useCrTenantsActions()
  const [tab, setTab] = useState<BillingTab>('invoices')
  const [filter, setFilter] = useState<BillingFilter>('all')
  const [busy, setBusy] = useState<string | null>(null)
  const [suggestionDismissed, setSuggestionDismissed] = useState(false)
  const [bulkDone, setBulkDone] = useState(false)

  const demo = controlRoomApi.mode === 'demo'
  const money = (halalas: number) => formatHalalas(halalas, { bare: true })
  const staff = (id: string | null): CrStaffRow | undefined => data.staff.find((s) => s.id === id)
  const tenantName = (row: { tenantName: string | null; tenantNameAr: string | null }) =>
    text.name({ name: row.tenantName ?? '', nameAr: row.tenantNameAr })
  const month = (period: string) => formatDate(`${period}-01T12:00:00`, language, { month: 'long' })
  const s = data.summary

  const cards = [
    { key: 'all' as const, label: t('Monthly recurring revenue'), value: money(s.mrrHalalas) },
    { key: 'overdue' as const, label: t('Overdue'), value: numbers(s.overdueSubscriptions), attention: true },
    { key: 'approvals' as const, label: t('To approve'), value: numbers(s.approvalsPending), attention: true },
    { key: 'trials' as const, label: t('Trials ending this week'), value: numbers(s.trialsEndingThisWeek) },
  ]

  const act = (key: string, title: string, result: string) =>
    demo
      ? {
          label: title,
          busy: busy === key,
          onClick: () => void run(key, result),
        }
      : undefined

  const run = async (key: string, result: string) => {
    setBusy(key)
    try {
      const done = await billingAction.mutateAsync(key)
      say(result, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(null)
    }
  }

  const lines: BillingLine[] = (() => {
    switch (tab) {
      case 'invoices':
        return data.invoices.map((inv) => {
          const overdue = inv.status === 'overdue'
          const key = `invoice:${inv.id}`
          const sent = t('Payment link sent')
          return {
            key,
            tags: overdue ? ['overdue'] : [],
            to: crHref('tenant', inv.tenantId),
            title: `${inv.number} · ${tenantName(inv)}`,
            subtitle: [
              month(inv.period),
              text.plan(inv.plan),
              overdue ? fill(t('Payment failed {count} times'), { count: inv.failedAttempts }) : inv.method ? words.method(inv.method) : null,
            ]
              .filter(Boolean)
              .join(' · '),
            value: money(inv.totalHalalas),
            /* «مدفوعة» — the invoice is feminine, not the app-wide 'Paid'. */
            chip: overdue ? { label: t('Overdue'), tone: 'attention' } : { label: t('Paid up'), tone: 'progress' },
            outcome: inv.paymentLinkSentAt ? sent : undefined,
            action: overdue ? act(key, t('Payment link'), `${inv.number} · ${sent}`) : undefined,
          }
        })
      case 'collection':
        return data.dunning.map((d) => {
          const key = `dunning:${d.id}`
          if (d.action === 'call') {
            const holder = staff(d.assigneeId) ?? data.staff.find((x) => x.role === 'billing')
            const result = fill(t('Assigned to {name}'), { name: holder ? text.firstName(holder) : '' })
            return {
              key,
              tags: ['overdue'],
              to: d.tenantId ? crHref('tenant', d.tenantId) : null,
              title: tenantName(d),
              subtitle: [
                fill(t('Attempt {attempt} of {max}'), { attempt: d.attempt, max: d.maxAttempts }),
                d.pausesInDays !== null ? fill(t('paused after {days} days'), { days: d.pausesInDays }) : null,
              ]
                .filter(Boolean)
                .join(' · '),
              value: money(d.amountHalalas),
              chip: { label: t('Overdue'), tone: 'attention' },
              outcome: d.assigneeId ? result : undefined,
              action: act(key, t('Assign a call'), `${tenantName(d)} · ${result}`),
            }
          }
          const title = fill(t('{count} other tenants'), { count: d.tenantCount })
          const result = t('Reminder sent')
          return {
            key,
            tags: ['overdue'],
            title,
            subtitle: fill(t('Up to attempt {attempt} of {max} · automatic'), { attempt: d.attempt, max: d.maxAttempts }),
            value: money(d.amountHalalas),
            chip: { label: t('Overdue'), tone: 'attention' },
            outcome: d.remindedAt ? result : undefined,
            action: act(key, t('Reminder'), `${title} · ${result}`),
          }
        })
      case 'approvals':
        return data.approvals.map((a) => {
          const key = `approval:${a.id}`
          const who = text.name({ name: a.tenantName, nameAr: a.tenantNameAr })
          const kind = a.kind === 'discount' && a.discountPct ? fill(t('{pct}% discount'), { pct: a.discountPct }) : words.approvalKind(a.kind)
          const requester = staff(a.requestedById)
          /* «اعتُمد» — not the app-wide 'Approved' («موافق عليه»). */
          const result = a.kind === 'trial_extension' ? t('Extended') : t('Signed off')
          return {
            key,
            tags: a.kind === 'trial_extension' ? ['approvals', 'trials'] : ['approvals'],
            to: a.tenantId ? crHref('tenant', a.tenantId) : null,
            title: `${kind} · ${who}`,
            subtitle: [
              words.approvalReason(a.reason),
              a.days !== null ? fill(t('{days} more days'), { days: a.days }) : null,
              a.branches !== null ? fill(t('{count} branches'), { count: a.branches }) : null,
              requester ? fill(t('Requested by {name}'), { name: text.firstName(requester) }) : null,
            ]
              .filter(Boolean)
              .join(' · '),
            value: a.amountHalalas !== null ? money(a.amountHalalas) : undefined,
            chip: a.needsSecondApproval ? { label: t('Second approval'), tone: 'attention' } : { label: t('Approval'), tone: 'attention' },
            outcome: a.status === 'approved' ? result : undefined,
            /* The board's button reads «موافقة», like the chip. */
            action: act(key, t('Approval'), `${kind} · ${who} · ${result}`),
          }
        })
      case 'plans':
        return [
          ...data.plans.map(
            (p): BillingLine => ({
              key: p.plan,
              tags: [],
              title: text.plan(p.plan),
              subtitle: [
                p.perBranch ? t('Per branch') : p.branches !== null ? (p.branches === 1 ? t('One branch') : fill(t('{count} branches'), { count: p.branches })) : null,
                p.users !== null ? fill(t('{count} users'), { count: p.users }) : null,
                words.planScope(p.scope),
              ]
                .filter(Boolean)
                .join(' · '),
              value: p.monthlyHalalas !== null ? money(p.monthlyHalalas) : undefined,
              chip: { label: fill(t('{count} tenants'), { count: p.tenants }), tone: 'progress' },
            }),
          ),
          {
            key: 'add-ons',
            tags: [],
            title: t('Add-ons'),
            subtitle: fill(t('Branch {branch} · user {user} · text messages by use'), {
              branch: money(data.addOns.branchHalalas),
              user: money(data.addOns.userHalalas),
            }),
          },
        ]
    }
  })()

  const shown = lines.filter((line) => filter === 'all' || line.tags.includes(filter))

  const remind = async () => {
    try {
      const done = await sendReminders.mutateAsync()
      setBulkDone(true)
      say(fill(t('Payment links sent to {count} tenants'), { count: done.tenants }), async () => {
        await done.undo()
        setBulkDone(false)
      })
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  const tabs: { id: BillingTab; label: string }[] = [
    { id: 'invoices', label: t('Invoices') },
    { id: 'collection', label: t('Collection') },
    { id: 'approvals', label: t('Refunds and discounts') },
    { id: 'plans', label: t('Plans') },
  ]

  return (
    <>
      <BillingHeader />

      <Tabs variant="pill" value={tab} onChange={(id) => setTab(id as BillingTab)}>
        <TabList label={t('View')}>
          {tabs.map((x) => (
            <Tab key={x.id} id={x.id}>
              {x.label}
            </Tab>
          ))}
        </TabList>
      </Tabs>

      <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          {demo && data.unremindedOverdue > 0 && !suggestionDismissed ? (
            <AiSuggestionCard
              action={bulkDone ? undefined : { label: fill(t('Send to {count}'), { count: s.overdueSubscriptions }), onClick: () => void remind() }}
              onDismiss={() => setSuggestionDismissed(true)}
            >
              <span className="flex flex-col gap-1">
                <span>
                  {fill(t('{count} tenants are overdue, {amount} in all. Send each a payment link with a friendly reminder.'), {
                    count: s.overdueSubscriptions,
                    amount: money(s.overdueHalalas),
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

          <CrPanel title={t('Subscriptions & billing')}>
            {shown.length ? (
              shown.map(({ key, tags: _tags, ...row }) => <CrRecordRow key={key} {...row} />)
            ) : (
              <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
            )}
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Revenue by plan')}>
            {data.revenueByPlan.map((r) => (
              <CrStatRow key={r.plan} label={text.plan(r.plan)} value={money(r.mrrHalalas)} mono />
            ))}
          </CrPanel>

          <CrPanel title={t('Collection')}>
            <CrStatRow label={t('Collection rate')} value={`${data.collection.ratePct}%`} mono />
            <CrStatRow
              label={t('Automatic retries')}
              value={fill(t('{count} within {days} days'), { count: data.collection.autoRetries, days: data.collection.retryWindowDays })}
            />
            <CrStatRow
              label={fill(t('Refunds above {amount}'), { amount: money(data.collection.secondApprovalAboveHalalas) })}
              value={t('Two approvals')}
            />
          </CrPanel>

          {data.endingTrials.length ? (
            <CrPanel title={t('Trials ending this week')}>
              {data.endingTrials.map((trial) => (
                <CrStatRow
                  key={trial.tenantId}
                  label={text.name(trial)}
                  value={formatDate(trial.trialEndsAt, language, { weekday: 'long', day: 'numeric', month: 'long' })}
                />
              ))}
            </CrPanel>
          ) : null}
        </div>
      </div>
    </>
  )
}
