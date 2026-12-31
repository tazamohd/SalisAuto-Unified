import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { INBOX_NOTICE_REPEAT_MS, type InboxConversation, type InboxCustomer, type InboxNotice, type InboxNoticeKind } from '@contract'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { PlateTag } from '@/components/ui/PlateTag'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useCollection } from '@/data/useCollection'
import { inboxApi } from '@/data/repository/apis-inbox'
import { fill } from '@/lib/fill'
import { useDateFormat } from '@/lib/formatDate'
import { isNative } from '@/lib/native'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCustomerProfile, whatsAppHref } from '@/screens/registry/customer-profile-parts'
import { repositoryMessage } from '@/screens/registry/writes'
import { STAGE_BADGE } from '@/screens/workshop/stages'
import { KEYS, useInboxCustomer, useWriteFailed } from './shared'

const CHANNEL_NAME = { whatsapp: 'WhatsApp', sms: 'SMS', email: 'Email' } as const

/** Who the customer is to the workshop, what of theirs is in it, and the two
 *  things staff send while answering: what is left to pay, and the inspection
 *  photos. Everything is read by the customer's id. */
export function CustomerAside({ customerId, conversation }: { customerId: string | null; conversation: InboxConversation | undefined }) {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const customer = useInboxCustomer(customerId)
  const data = customer.data
  const canReply = can('crm', 'c') || can('callcenter', 'c')
  const named = conversation?.jobCode && !data?.jobs?.some((job) => job.code === conversation.jobCode) ? conversation.jobCode : null

  return (
    <Card padded dense className="flex flex-col gap-3">
      <Bilingual en="Context" as="h2" inline className="m-0 text-base font-bold text-heading" />
      {!customerId ? (
        <p className="m-0 text-[13px] text-muted">{t('This record is not linked to a customer.')}</p>
      ) : customer.isError ? (
        <ErrorState
          title={t('Could not read the customer')}
          description={repositoryMessage(customer.error, t, rtl)}
          onRetry={() => void customer.refetch()}
        />
      ) : customer.isLoading ? (
        <Loading inline label="Loading…" />
      ) : (
        <Who customerId={customerId} name={data?.name ?? conversation?.customerName ?? '—'} />
      )}

      {named ? <JobLink code={named} /> : null}
      {data?.jobs?.map((job) => (
        <JobLink key={job.id} code={job.code} stage={t(STAGE_BADGE[job.stage])}>
          {job.vehicleLabel ? <bdi>{job.vehicleLabel}</bdi> : null}
          {job.plate ? <PlateTag plate={job.plate} /> : null}
          {job.promisedAt ? <Promised at={job.promisedAt} /> : null}
        </JobLink>
      ))}
      {data?.jobs && data.jobs.length === 0 && !named ? (
        <>
          <p className="m-0 text-[13px] text-muted">{t('No open job card found for this customer.')}</p>
          <Vehicles customerId={data.customerId} />
        </>
      ) : null}

      {data && canReply && can('invoices', 'v') ? (
        <Send kind="pay-link" customer={data} notice={data.payLink} label="Send pay link" nothing="Nothing is left to pay.">
          {data.payLink ? (
            <>
              {t('Left to pay')}: <Money halalas={data.payLink.totalHalalas} />
            </>
          ) : null}
        </Send>
      ) : null}
      {data && canReply && can('jobcards', 'v') ? (
        <Send kind="photos" customer={data} notice={data.photos} label="Send inspection photos" nothing="No inspection photos are released to the customer yet.">
          {data.photos ? (
            <>
              {fill(t('Photos: {count}'), { count: data.photos.photos })} · <bdi className="font-mono">{data.photos.jobCode}</bdi>
            </>
          ) : null}
        </Send>
      ) : null}
      {data && canReply && (data.payLink || data.photos) && !data.hasLogin ? (
        <p className="m-0 text-[13px] text-body">{t('This customer cannot sign in to the app yet, so send it on WhatsApp.')}</p>
      ) : null}
    </Card>
  )
}

/** Name and tier, then visits, balance and the channel they asked for. A part
 *  the role may not see, or the customer never chose, is left out. */
function Who({ customerId, name }: { customerId: string; name: string }) {
  const { t } = usePreferences()
  const facts = useCustomerProfile(customerId).data
  const lines: { key: string; node: ReactNode }[] = []
  if (facts && facts.visits !== null) lines.push({ key: 'visits', node: fill(t('Visits: {count}'), { count: facts.visits }) })
  if (facts && facts.balanceHalalas !== null) lines.push({ key: 'balance', node: <>{t('Balance due')}: <Money halalas={facts.balanceHalalas} /></> })
  const channel = facts?.contact?.channels[0]
  if (channel) lines.push({ key: 'channel', node: fill(t('Prefers {channel}'), { channel: t(CHANNEL_NAME[channel]) }) })
  return (
    <Link to={`/customer-detail?id=${encodeURIComponent(customerId)}`} className="flex min-w-0 flex-col gap-0.5 text-body no-underline hover:underline">
      <span className="text-sm font-semibold text-heading">
        <bdi>{name}</bdi>
        {facts?.loyaltyTier ? (
          <>
            {' · '}
            <bdi>{facts.loyaltyTier}</bdi>
          </>
        ) : null}
      </span>
      {lines.length > 0 ? (
        <span className="text-xs text-muted">
          {lines.map((line, index) => (
            <span key={line.key}>
              {index > 0 ? ' · ' : ''}
              {line.node}
            </span>
          ))}
        </span>
      ) : null}
    </Link>
  )
}

function JobLink({ code, stage, children }: { code: string; stage?: string; children?: ReactNode }) {
  return (
    <Link
      to={`/job-card-detail?id=${encodeURIComponent(code)}`}
      className="flex flex-col gap-1 rounded-md bg-blue-tint px-3 py-2.5 text-body no-underline hover:brightness-[.96]"
    >
      <span className="text-[13px] font-semibold text-blue-ink">
        <span dir="ltr" className="font-mono">
          {code}
        </span>
        {stage ? ` · ${stage}` : ''}
      </span>
      {children ? <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">{children}</span> : null}
    </Link>
  )
}

function Promised({ at }: { at: string }) {
  const { t } = usePreferences()
  const dates = useDateFormat()
  return (
    <span>
      {t('Promised for')} {dates.dateTime(at)}
    </span>
  )
}

/** Shown when nothing of theirs is in the workshop. */
function Vehicles({ customerId }: { customerId: string }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const vehicles = useCollection('vehicles', { filter: { customerId }, pageSize: 10 }, { enabled: can('vehicles', 'v') })
  if (!vehicles.data) return vehicles.error ? <p role="alert" className="m-0 text-[13px] text-orange-ink">{t('Could not load the vehicles.')}</p> : null
  if (vehicles.data.length === 0) return <p className="m-0 text-[13px] text-muted">{t('No vehicle on file for this customer.')}</p>
  return (
    <ul aria-label={t('Vehicles')} className="m-0 flex list-none flex-col gap-2 p-0">
      {vehicles.data.map((vehicle) => (
        <li key={vehicle._id ?? vehicle.plate} className="flex flex-wrap items-center gap-2">
          {vehicle.plate ? <PlateTag plate={vehicle.plate} /> : null}
          <span className="text-[13px] text-body">{vehicle.make}</span>
        </li>
      ))}
    </ul>
  )
}

/** The same words on WhatsApp, for staff to send. The address is added only
 *  for a customer who can sign in, and only from a browser: inside the phone
 *  app the page's own address is not one a customer can open. */
function chatHref(customer: InboxCustomer, notice: InboxNotice): string | null {
  const href = whatsAppHref(customer.phone)
  if (!href) return null
  const text = customer.hasLogin && !isNative() ? `${notice.body}\n${window.location.origin}${notice.link}` : notice.body
  return `${href}?text=${encodeURIComponent(text)}`
}

function Send({
  kind,
  customer,
  notice,
  label,
  nothing,
  children,
}: {
  kind: InboxNoticeKind
  customer: InboxCustomer
  notice: InboxNotice | null
  label: string
  nothing: string
  children: ReactNode
}) {
  const { t } = usePreferences()
  const dates = useDateFormat()
  const client = useQueryClient()
  const toast = useToast()
  const failed = useWriteFailed()
  const send = useMutation({
    mutationFn: () => inboxApi!.send(customer.customerId, kind),
    onSuccess: (next) => {
      client.setQueryData([...KEYS.customer, customer.customerId], next)
      toast.show({ title: t('Sent to the customer’s app') })
    },
    onError: (cause) => {
      failed(cause)
      void client.invalidateQueries({ queryKey: KEYS.customer })
    },
  })
  const recent = notice?.sentAt != null && Date.now() - Date.parse(notice.sentAt) < INBOX_NOTICE_REPEAT_MS
  const chat = notice ? chatHref(customer, notice) : null
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          className="min-h-11 flex-1"
          disabled={!notice || recent || !customer.hasLogin}
          loading={send.isPending}
          onClick={() => send.mutate()}
        >
          <Icon name={recent ? 'Check' : kind === 'photos' ? 'Camera' : 'CreditCard'} size={16} />
          {t(label)}
        </Button>
        {chat ? (
          <a
            href={chat}
            target="_blank"
            rel="noreferrer"
            aria-label={`${t(label)} · ${t('Send on WhatsApp')}`}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded border border-border bg-card px-3 text-sm font-semibold text-heading no-underline hover:text-salis-blue"
          >
            <Icon name="MessageCircle" size={16} />
            {t('WhatsApp')}
          </a>
        ) : null}
      </div>
      <p className="m-0 text-xs text-muted">
        {notice ? children : t(nothing)}
        {notice?.sentAt ? (
          <>
            {' · '}
            {t('Last sent in the app')}: {dates.dateTime(notice.sentAt)}
          </>
        ) : null}
      </p>
    </div>
  )
}
