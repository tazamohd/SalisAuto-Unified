import { useId } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { customerWorkApi, type CustomerWorkCard, type CustomerWorkTracking } from '@/data/repository'
import { dateLocale } from '@/lib/format'
import { DEFAULT_WORKSHOP_TIME_ZONE, workshopDayOf } from '@/lib/workshopTimeZone'
import { isDone } from '@/screens/portals/portal-data'
import type { JobRow } from '@/screens/workshop/stages'
import { failureText } from './bits'

/** The customer's own work cards, `GET /customer-app/work`, shared by the
 *  screens that show a slice of it: Home and Service tracking show the
 *  approval waiting on the customer, Orders shows the whole card. One query
 *  key, so the three read one cached answer rather than three requests.
 *
 *  Live-only: a build with no API has no `customerWorkApi`, the query never
 *  runs, and each caller renders nothing in its place. */
export function useCustomerWork() {
  return useQuery({
    queryKey: ['customer-app', 'work'],
    queryFn: () => customerWorkApi!.list(),
    enabled: customerWorkApi !== null,
  })
}

/** The first card the server marked as waiting on this customer's approval. */
export function cardAwaitingApproval(cards: readonly CustomerWorkCard[] | undefined): CustomerWorkCard | undefined {
  return cards?.find((card) => card.approval !== null)
}

/** Ask the server for a fresh approval link and go to it. Only the hash of a
 *  link is stored, so an old link cannot be re-opened; a new one is minted. */
export function useOpenApproval(card: CustomerWorkCard | undefined) {
  const navigate = useNavigate()
  return useMutation({
    mutationFn: () => customerWorkApi!.openApproval(card!.jobCardId),
    onSuccess: (link) => navigate(link.path),
  })
}

/** A job the customer can still follow: a car that is ready but not yet
 *  collected counts, which the status alone calls finished. */
export function isWithWorkshop(job: JobRow): boolean {
  return job.stage ? job.stage !== 'closed' && job.st !== 'cancelled' : !isDone(job)
}

/** An instant on the workshop's clock: the time today, the date with it on any
 *  other day. */
export function useWhen(): (instant: string) => string {
  const { language } = usePreferences()
  return (instant) => {
    const date = new Date(instant)
    const timeZone = DEFAULT_WORKSHOP_TIME_ZONE
    const today = workshopDayOf(date, timeZone) === workshopDayOf(new Date(), timeZone)
    return new Intl.DateTimeFormat(dateLocale(language), {
      ...(today ? {} : { day: 'numeric', month: 'short' }),
      hour: 'numeric',
      minute: '2-digit',
      timeZone,
    }).format(date)
  }
}

/** The job timer's live estimate first; with none, the time the customer was
 *  told. A paused job has neither, because the promise no longer holds. */
export function expectedReady(job: JobRow, record?: CustomerWorkTracking): { at: string | null; paused: boolean } {
  const { etaAt, etaPaused, promisedAt } = record ?? job
  return { at: etaPaused ? null : (etaAt ?? promisedAt ?? null), paused: etaPaused ?? false }
}

/** How many items wait for an answer, in the words each language counts with:
 *  Arabic has its own form for one, for two, for 3-10 and for more. */
function useItemsWaiting(): (count: number) => string {
  const { t, rtl } = usePreferences()
  return (count) => {
    if (count === 0) return t('An estimate needs your approval')
    if (count === 1) return t('1 item needs your approval')
    if (count === 2) return t('2 items need your approval')
    const singular = rtl && new Intl.PluralRules('ar').select(count) !== 'few'
    return (singular ? t('{n} items need your approval, in the singular count form') : t('{n} items need your approval')).replace(
      '{n}',
      String(count)
    )
  }
}

/** The orange card under the active job (`CustomerHome.dc.html`): how many
 *  items wait on the customer, their names, and the way to answer. Rendered
 *  only when the server says an estimate is waiting; there is no fixture
 *  version of it. An estimate with no lines is named by its number. */
export function ApprovalPrompt({ card }: { card: CustomerWorkCard }) {
  const { t, language } = usePreferences()
  const open = useOpenApproval(card)
  const waiting = useItemsWaiting()
  const heading = useId()
  const items = card.approval?.items ?? []
  return (
    <section
      aria-labelledby={heading}
      className="flex flex-col gap-2.5 rounded-xl border border-orange-tint-border bg-orange-tint px-4 py-3.5"
    >
      <div className="flex items-start gap-2 text-orange-ink">
        <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
        <div className="min-w-0">
          <h2 id={heading} className="m-0 text-[15px] font-bold">
            {waiting(items.length)}
          </h2>
          <p className="m-0 line-clamp-2 text-xs">
            {items.length > 0 ? (
              items.map((item) => (language === 'ar' && item.descriptionAr) || item.description).join(language === 'ar' ? '، ' : ', ')
            ) : (
              <span dir="ltr" className="font-mono">
                {card.approval?.estimateCode}
              </span>
            )}
          </p>
        </div>
      </div>
      <Button variant="primary" size="lg" onClick={() => open.mutate()} loading={open.isPending}>
        {t('Review and respond')}
      </Button>
      {open.isError ? (
        <p role="alert" className="m-0 text-xs text-orange-ink">
          {failureText(open.error, t) ?? t('The approval page could not be opened.')}
        </p>
      ) : null}
    </section>
  )
}
