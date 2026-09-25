import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { aiReports, type AiUsageMonth } from '@/data/repository'
import { useAiUsageSummary } from './useAiReports'

/** AI Analytics (BLK-013). Showed an honest GAP state naming a collection
 *  called `aiAnalytics` that does not exist — and two of the four figures its
 *  design wanted still have nothing behind them. The other two were recorded
 *  all along and simply never read here.
 *
 *  `conversations` (`GET /ai/conversations`, module `ai`) is real and carries a
 *  title, the person, a message count and a date; `aiAgents` carries a status
 *  and a task count. Both are already read by `Crm.tsx`'s AI panels. So this
 *  reports usage in the narrow sense the data supports: how many conversations
 *  exist, how many messages they hold, how that splits by month, and how the
 *  configured agents divide by status.
 *
 *  **What is absent, and why it is stated rather than zeroed.** Response time
 *  and satisfaction are measured nowhere: no column times a reply and nothing
 *  records a rating of one, so a "0 ms" or "0%" tile would read as a
 *  measurement rather than an absence. The old screen's "2.4M tokens" is
 *  likewise not restored — `conversations.tokens_label` is a display string
 *  (`varchar(24)`, values like `2.4k`), so the rows show it verbatim and no
 *  total is computed from it. The endpoint carries all three as flags
 *  (`responseTimeTracked`, `satisfactionTracked`, `tokensAggregated`) and this
 *  screen says so in words.
 *
 *  **The totals come from the server (§A10).** `GET /ai/reports/usage-summary`
 *  counts over every row in the tenant; the list caps `pageSize` at 200, so a
 *  sum taken here would be one page's sum wearing the platform's label. The
 *  month grouping is the server's for a second reason: the collection presents
 *  `conversationDate` through `dateUS()`, a display string, so only the column
 *  itself can be grouped. On a build with no API the tiles are replaced by a
 *  note saying so, and the conversation list below stays real either way. */
type Conversation = RowOf<'conversations'> & { _id?: string }

/** Why the tiles are absent, rather than showing figures summed in the browser. */
function TotalsNote() {
  const { t } = usePreferences()
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-salis-blue/[.05] px-4 py-3">
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name="Info" size={16} />
      </span>
      <div className="min-w-0 text-[13px]">
        <p className="font-semibold text-heading">{t('Usage totals are computed by the server')}</p>
        <p className="mt-0.5 text-muted">
          {t(
            'The conversation and message counts cover every conversation, so they need a server aggregate this build has no API for:',
          )}{' '}
          <span dir="ltr" translate="no" className="font-mono text-[11px] text-body">ai/reports/usage-summary</span>
          {'. '}
          {t('The conversations below are real; they are one page of them, not every one.')}
        </p>
      </div>
    </div>
  )
}

function MonthlyUsage({ months }: { months: readonly AiUsageMonth[] }) {
  const { t } = usePreferences()
  const columns: Column<AiUsageMonth>[] = [
    { header: 'Month', cell: (m) => m.month, code: true },
    { header: 'Conversations', cell: (m) => String(m.conversations), className: 'text-end' },
    { header: 'Messages', cell: (m) => String(m.messages), className: 'text-end' },
  ]
  return (
    <Card className="p-0">
      <DataTable
        caption="AI conversations by month"
        columns={columns}
        rows={months}
        rowKey={(m) => m.month}
        empty={<EmptyState icon="Calendar" title={t('No dated conversations yet')} />}
        mobileCard={(m) => (
          <>
            <MobileCardHeader title={m.month} />
            <MobileCardRow label={t('Conversations')} value={String(m.conversations)} />
            <MobileCardRow label={t('Messages')} value={String(m.messages)} />
          </>
        )}
      />
    </Card>
  )
}

export function AIAnalytics() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: rows = [], isLoading, isError, error, refetch } = useCollection('conversations')
  const summary = useAiUsageSummary()

  const kpis = summary.data
    ? [
        { label: t('Conversations'), value: String(summary.data.conversations.total), icon: 'MessageSquare' },
        { label: t('Messages'), value: String(summary.data.conversations.messages), icon: 'Activity' },
        { label: t('Agents'), value: String(summary.data.agents.total), icon: 'Bot' },
        { label: t('Agent Tasks'), value: String(summary.data.agents.tasks), icon: 'ListChecks' },
      ]
    : []

  const columns: Column<Conversation>[] = [
    { header: 'Conversation', cell: (c) => c.title },
    /* `present()` serves an absent user, date and token label as `''` rather
     * than null, so these test truthiness — `?? '—'` would leave a blank cell. */
    { header: 'User', cell: (c) => c.user || <span className="text-muted">—</span> },
    { header: 'Messages', cell: (c) => String(c.msgs), className: 'text-end' },
    { header: 'Date', cell: (c) => c.date || <span className="text-muted">—</span> },
    /* Displayed verbatim: it is the label the column stores, not a number. */
    { header: 'Tokens', cell: (c) => c.tokens || <span className="text-muted">—</span>, code: true },
  ]

  if (isError) {
    return (
      <Card className="p-6">
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      </Card>
    )
  }

  const totals = aiReports === null ? <TotalsNote /> : null

  const notMeasured = summary.data ? (
    <p className="m-0 text-[12.5px] text-muted">
      {t(
        'Response time and satisfaction are not measured anywhere yet, and the token figure each conversation carries is a stored label rather than a number, so none of the three is totalled here.',
      )}
      {summary.data.conversations.undated > 0
        ? ` ${t('Conversations with no date are counted in the total but cannot appear in the monthly split:')} ${summary.data.conversations.undated}.`
        : ''}
    </p>
  ) : null

  const table = isLoading ? (
    <Loading />
  ) : rows.length === 0 ? (
    <Card className="p-4">
      <EmptyState
        icon="MessageSquare"
        title={t('No conversations yet')}
        description={t('Conversations appear here once the assistant records them.')}
      />
    </Card>
  ) : (
    <DataTable
      caption="AI conversations"
      columns={columns}
      rows={rows}
      rowKey={(c, index) => c._id ?? `${c.title}-${index}`}
      mobileCard={(c) => (
        <>
          <MobileCardHeader title={c.title} trailing={<span className="font-mono text-xs text-muted" dir="ltr">{c.msgs}</span>} />
          <MobileCardRow label={t('User')} value={c.user || '—'} />
          <MobileCardRow label={t('Date')} value={c.date || '—'} />
        </>
      )}
    />
  )

  const monthly = summary.data ? <MonthlyUsage months={summary.data.byMonth} /> : null

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Activity" title={t('AI Analytics')} subtitle={t('AI Platform')} />
        {totals}
        {kpis.length > 0 ? (
          <div className="grid grid-cols-2 gap-3">
            {kpis.map((k) => (
              <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" />
            ))}
          </div>
        ) : null}
        {notMeasured}
        {monthly}
        {table}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Activity" title={t('AI Analytics')} subtitle={t('Recorded assistant usage')} />
      {totals}
      {kpis.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {kpis.map((k) => (
            <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" />
          ))}
        </div>
      ) : null}
      {notMeasured}
      {monthly}
      {table}
    </div>
  )
}
