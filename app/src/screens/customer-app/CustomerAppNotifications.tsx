import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppListRow, AppSection } from '@/components/shell/CustomerAppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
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

export function CustomerAppNotifications() {
  const { t } = usePreferences()
  const queryClient = useQueryClient()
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
        <p className="m-0 text-[12px] text-muted">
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
          title="No notifications yet"
          description="Messages from the workshop about your service, estimates and invoices appear here."
        />
      ) : (
        notifications.map((note) => (
          <AppListRow
            key={note.id}
            icon={CATEGORY_ICON[note.category]}
            iconTint={note.read ? 'var(--tint-neutral)' : undefined}
            iconColor={note.read ? 'var(--text-muted)' : undefined}
            title={note.title}
            subtitle={note.body}
            onClick={note.read ? undefined : () => markRead.mutate(note.id)}
            trailing={
              note.read ? null : (
                <Badge background="var(--tint-blue)" color="var(--salis-blue)">
                  {t('New')}
                </Badge>
              )
            }
          />
        ))
      )}
      {failure ? (
        <p role="alert" className="m-0 text-[12.5px] text-salis-orange">
          {failure.message}
        </p>
      ) : null}
      {noPush}
    </>
  )
}
