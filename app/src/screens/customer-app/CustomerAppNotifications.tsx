import { useNavigate } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppListRow, AppSection } from '@/components/shell/CustomerAppShell'
import { MobileCard, MobileCardHeader, MobileList, MobilePageHeader } from '@/components/shell/MobileShell'
import { StatusChip } from '@/components/ui/StatusChip'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { customerInboxApi, type CustomerInbox, type CustomerNotificationView } from '@/data/repository'
import { AppNotice, LiveOnlyNotice, failureText } from './bits'

/** Customer app · Notifications (BLK-013).
 *
 *  Was an honest empty state for a precise reason: the `notifications` table is
 *  the shop's *staff* feed, denied to the `self` scope outright, with nothing on
 *  a row saying which customer it is addressed to. This reads the customer's own
 *  inbox instead — `customer_notifications`, a separate table with a
 *  `customer_id` and an `r_self` predicate (`GET /customer-app/notifications`),
 *  filed by the workshop through `POST /customer-app/notifications`. The staff
 *  feed is untouched and still invisible here.
 *
 *  Unread and total counts come from the server over the whole inbox, not from
 *  the rows on screen (§A10).
 *
 *  **What is absent, and named.** Push notifications: no push transport exists
 *  (`server/src/notifications/customer-inbox.ts` is the seam one will attach
 *  to), so these reach the customer only when they open the app — and the
 *  screen says so. */

const CATEGORY_ICON: Record<CustomerNotificationView['category'], string> = {
  service: 'Wrench',
  estimate: 'FileText',
  invoice: 'Receipt',
  appointment: 'Calendar',
  message: 'MessageSquare',
}

/** The pages of the customer's own app a notice may open. */
const OPENABLE = /^\/(customer-app\/|customer-app-payments(\?|$)|fleet-portal$)/

export function CustomerAppNotifications() {
  const { t } = usePreferences()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const inbox = useQuery<CustomerInbox>({
    queryKey: ['customer-app', 'inbox'],
    queryFn: () => customerInboxApi!.list(),
    enabled: customerInboxApi !== null,
  })
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['customer-app', 'inbox'] })
  const markRead = useMutation({
    mutationFn: (id: string) => customerInboxApi!.markRead(id),
    onSuccess: refresh,
  })
  /** A notice about a page of this app opens it; any other is only marked read. */
  const openerOf = (note: CustomerNotificationView): (() => void) | undefined => {
    const page = note.link && OPENABLE.test(note.link) ? note.link : null
    if (note.read && !page) return undefined
    return () => {
      if (!note.read) markRead.mutate(note.id)
      if (page) void navigate(page)
    }
  }
  const markAll = useMutation({
    mutationFn: () => customerInboxApi!.markAllRead(),
    onSuccess: refresh,
  })

  const noPush = (
    <AppNotice icon="BellOff">
      {t('Notifications arrive here when you open the app. Push alerts to your phone are not set up yet.')}
    </AppNotice>
  )

  if (customerInboxApi === null) {
    if (isMobile) {
      return (
        <div className="flex flex-col gap-3.5">
          <MobilePageHeader icon="Bell" title="Notifications" />
          <LiveOnlyNotice endpoint="customer-app/notifications" />
          {noPush}
        </div>
      )
    }
    return (
      <>
        <AppSection title={t('Notifications')} />
        <LiveOnlyNotice endpoint="customer-app/notifications" />
        {noPush}
      </>
    )
  }
  if (inbox.isLoading) return <Loading label="Loading..." />
  if (inbox.isError || !inbox.data) {
    return <ErrorState description={failureText(inbox.error, t)} onRetry={() => void inbox.refetch()} />
  }

  const { notifications, unread, total } = inbox.data
  const failure = markRead.error ?? markAll.error

  /* The phone composition: the page's own title, the server's counts with the
   * mark-all action beside them, and one card per notification — the wide row
   * of the desktop list, laid out as a stack the finger can read. */
  if (isMobile) {
    return (
      <div className="flex flex-col gap-3.5">
        <MobilePageHeader icon="Bell" title="Notifications" />

        {total > 0 ? (
          <div className="flex items-center justify-between gap-2">
            <p className="m-0 text-xs text-muted">
              <span dir="ltr" className="font-mono">
                {unread}
              </span>{' '}
              {t('unread of')}{' '}
              <span dir="ltr" className="font-mono">
                {total}
              </span>
            </p>
            {unread > 0 ? (
              <Button size="sm" variant="ghost" onClick={() => markAll.mutate()} disabled={markAll.isPending}>
                {t('Mark all read')}
              </Button>
            ) : null}
          </div>
        ) : null}

        {notifications.length === 0 ? (
          <EmptyState
            icon="Bell"
            title="No notifications yet"
            description="Messages from the workshop about your service, estimates and invoices appear here."
          />
        ) : (
          <MobileList>
            {notifications.map((note) => (
              <MobileCard key={note.id} onClick={openerOf(note)}>
                <MobileCardHeader
                  leading={
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-blue-tint text-blue-ink">
                        <Icon name={CATEGORY_ICON[note.category]} size={16} />
                      </span>
                      <span className="truncate text-[13px] font-semibold text-heading">{note.title}</span>
                    </div>
                  }
                  trailing={note.read ? null : <StatusChip tone="attention">{t('New')}</StatusChip>}
                />
                <p className="m-0 text-[13px] text-body">{note.body}</p>
              </MobileCard>
            ))}
          </MobileList>
        )}

        {failure ? (
          <p role="alert" className="m-0 text-xs text-orange-ink">
            {failure.message}
          </p>
        ) : null}
        {noPush}
      </div>
    )
  }

  return (
    <>
      <AppSection
        title={t('Notifications')}
        action={
          unread > 0 ? (
            <Button size="sm" variant="ghost" onClick={() => markAll.mutate()} disabled={markAll.isPending}>
              {t('Mark all read')}
            </Button>
          ) : null
        }
      />
      {total > 0 ? (
        <p className="m-0 text-xs text-muted">
          <span dir="ltr" className="font-mono">
            {unread}
          </span>{' '}
          {t('unread of')}{' '}
          <span dir="ltr" className="font-mono">
            {total}
          </span>
        </p>
      ) : null}

      {notifications.length === 0 ? (
        <EmptyState
          icon="Bell"
          title={t('No notifications yet')}
          description={t('Messages from the workshop about your service, estimates and invoices appear here.')}
        />
      ) : (
        notifications.map((note) => (
          <AppListRow
            key={note.id}
            icon={CATEGORY_ICON[note.category]}
            tone={note.read ? undefined : 'orange'}
            title={note.title}
            subtitle={note.body}
            onClick={openerOf(note)}
            trailing={
              note.read ? null : (
                <StatusChip tone="attention">{t('New')}</StatusChip>
              )
            }
          />
        ))
      )}
      {failure ? (
        <p role="alert" className="m-0 text-xs text-orange-ink">
          {failure.message}
        </p>
      ) : null}
      {noPush}
    </>
  )
}
