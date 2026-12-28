import type { ReactNode } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import type { CustomerProfile, CustomerServiceReminder } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { customerRegisterApi } from '@/data/repository/apis-customer-register'
import { queryKeys } from '@/data/useCollection'
import { formatDate, formatKm } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** What the customer profile draws from `GET /customer-register/:id`: the
 *  tier, the contact choices and consent, the service suggestion, the car's own chips and the activity lines
 *  that are neither a job card nor an invoice. Private to
 *  `CustomerDetail.tsx`; not a screen.
 *
 *  Live only. The demo build holds none of it, so nothing here is drawn. */
export function useCustomerProfile(id: string | undefined) {
  return useQuery({
    queryKey: [...queryKeys.all('customers'), 'profile', id ?? ''],
    queryFn: () => customerRegisterApi!.profile(id!),
    enabled: customerRegisterApi !== null && Boolean(id),
  })
}

/** Opens WhatsApp on this device at the customer's number, as Call opens the
 *  dialler: the member of staff writes and sends the message themselves. Null
 *  for a Saudi landline, which has no WhatsApp. */
export function whatsAppHref(phone: string | null | undefined): string | null {
  const compact = (phone ?? '').replace(/[^\d+]/g, '')
  if (!/^\+\d{8,15}$/.test(compact)) return null
  if (compact.startsWith('+966') && !/^\+9665\d{8}$/.test(compact)) return null
  return `https://wa.me/${compact.slice(1)}`
}

export interface ProfileActivityLine {
  key: string
  at?: string
  title: ReactNode
  detail: ReactNode
  dot: 'blue' | 'orange' | 'done'
  to?: string
}

/** Work the customer said no to, and the ratings on their record. */
export function useProfileActivity(profile: CustomerProfile | undefined): ProfileActivityLine[] {
  const { t } = usePreferences()
  if (!profile) return []
  return [
    ...(profile.declined ?? []).map(
      (row): ProfileActivityLine => ({
        key: `declined-${row.id}`,
        at: row.declinedAt,
        title: (
          <>
            {t('Declined')}: <bdi>{row.description}</bdi>
          </>
        ),
        detail: (
          <>
            <bdi>{row.vehicleLabel}</bdi>
            {row.valueHalalas != null ? (
              <>
                {' · '}
                <Money halalas={row.valueHalalas} />
              </>
            ) : null}
          </>
        ),
        dot: 'orange',
        to: `/estimate-detail?id=${encodeURIComponent(row.estimateId)}`,
      }),
    ),
    ...(profile.reviews ?? []).map(
      (row): ProfileActivityLine => ({
        key: `review-${row.id}`,
        at: row.createdAt,
        title: (
          <span className="inline-flex items-center gap-1">
            {t('Rating')}
            <span dir="ltr" className="font-mono">{`${row.rating}/5`}</span>
            <Icon name="Star" size={14} />
          </span>
        ),
        detail: row.comment ? <bdi>{row.comment}</bdi> : t('No comment'),
        dot: 'blue',
      }),
    ),
  ]
}

const CHANNEL_NAME = { whatsapp: 'WhatsApp', sms: 'SMS', email: 'Email' } as const

/** The board's «التواصل المفضل · Preferred» line, as the customer set it in
 *  their portal. Nothing when they set nothing, or when it cannot be read. */
export function PreferredContact({ profile }: { profile: CustomerProfile | undefined }) {
  const { t } = usePreferences()
  const contact = profile?.contact
  if (!contact || (contact.channels.length === 0 && !contact.language)) return null
  const said = [
    ...contact.channels.map((channel) => t(CHANNEL_NAME[channel])),
    ...(contact.language ? [t(contact.language === 'ar' ? 'Arabic' : 'English')] : []),
  ]
  return (
    <span className="text-[13px] text-muted">
      {t('Contact preference')}: {said.join(' · ')}
    </span>
  )
}

/** The board's «الموافقات · Consent» panel, to read only: both are the
 *  customer's own choices, made in their portal, and staff cannot change them
 *  here. The board draws service updates as always on; here they are the
 *  channels the customer chose for news about their car. */
export function ConsentPanel({ profile }: { profile: CustomerProfile | undefined }) {
  const { t, language } = usePreferences()
  if (!profile) return null
  return (
    <Card className="flex flex-col gap-3 px-5 py-4">
      <h2 className="m-0 text-[15px] font-bold text-heading">{t('Consent')}</h2>
      {profile.contact ? (
        <span className="flex flex-col">
          <span className="text-sm font-semibold text-heading">{t('Service updates')}</span>
          <span className="text-xs text-muted">
            {profile.contact.channels.length > 0
              ? profile.contact.channels.map((channel) => t(CHANNEL_NAME[channel])).join(' · ')
              : t('No channel chosen')}
          </span>
        </span>
      ) : null}
      <div className="flex flex-col gap-1">
        <h3 className="m-0 text-sm font-semibold text-heading">{t('Marketing')}</h3>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {profile.marketing.map((row) => (
            <li key={row.channel} className="flex items-center gap-3">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[13px] text-body">{t(CHANNEL_NAME[row.channel])}</span>
                {row.decidedAt ? <span className="text-xs text-muted">{formatDate(row.decidedAt, language)}</span> : null}
              </span>
              <StatusChip tone={row.granted ? 'done' : row.granted === false ? 'attention' : 'neutral'}>
                {t(row.granted ? 'Agreed' : row.granted === false ? 'Consent withdrawn' : 'No decision yet')}
              </StatusChip>
            </li>
          ))}
        </ul>
      </div>
      <p className="m-0 text-xs text-muted">
        {t('Only the customer can change these, in their own account. Each marketing decision is kept with its date.')}
      </p>
    </Card>
  )
}

/** The board's chips on a car: in the shop, and its service due or near. */
export function VehicleFlags({ profile, vehicleId }: { profile: CustomerProfile | undefined; vehicleId: string | undefined }) {
  const { t } = usePreferences()
  const facts = profile?.vehicles?.find((row) => row.id === vehicleId)
  if (!facts?.inShop && !facts?.reminder) return null
  return (
    <span className="flex flex-wrap gap-1">
      {facts.inShop ? <StatusChip tone="progress">{t('In shop')}</StatusChip> : null}
      {facts.reminder ? (
        <StatusChip tone="attention">{t(facts.reminder.due ? 'Service due' : 'Service soon')}</StatusChip>
      ) : null}
    </span>
  )
}

interface OwnedVehicle {
  _id?: string
  plate: string
  make: string
}

function Bounds({ reminder }: { reminder: CustomerServiceReminder }) {
  const { t, language } = usePreferences()
  return (
    <span className="flex flex-wrap items-center gap-x-1">
      <bdi>{reminder.serviceType}</bdi>
      {reminder.dueKm != null ? (
        <>
          <span aria-hidden>·</span>
          <span dir="ltr" className="font-mono">{formatKm(reminder.dueKm)}</span>
          {reminder.kmLeft != null && reminder.kmLeft > 0 ? (
            <>
              (<span dir="ltr" className="font-mono">{formatKm(reminder.kmLeft)}</span> {t('left')})
            </>
          ) : null}
        </>
      ) : null}
      {reminder.dueDate ? (
        <>
          <span aria-hidden>·</span>
          <span>{formatDate(reminder.dueDate, language)}</span>
        </>
      ) : null}
    </span>
  )
}

/** The board's «اقتراح فقط · Suggestion only» card: the car whose service is
 *  due, or nearest, with the way to remind its owner. It says why it cannot be
 *  sent when it cannot: the server refuses one that is not due yet, and has
 *  nothing to send with until a provider is set up. */
export function ServiceSuggestion({
  profile,
  vehicles,
  onSent,
}: {
  profile: CustomerProfile | undefined
  vehicles: readonly OwnedVehicle[]
  onSent: () => void
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const send = useMutation({
    mutationFn: (id: string) => customerRegisterApi!.sendReminder(id),
    onSuccess: () => toast.show({ title: t('Reminder sent') }),
    onError: (cause) =>
      toast.show({ title: t('The reminder was not sent'), description: cause.message, error: true }),
    onSettled: onSent,
  })

  const suggested = (profile?.vehicles ?? []).flatMap((row) => {
    const vehicle = vehicles.find((owned) => owned._id === row.id)
    return row.reminder && vehicle ? [{ vehicle, reminder: row.reminder }] : []
  })
  const next = suggested.find((row) => row.reminder.due) ?? suggested[0]
  if (!profile || !next) return null
  const { vehicle, reminder } = next
  const { configured, mock } = profile.messaging
  const note = !reminder.due
    ? 'The reminder can be sent once the service is due.'
    : !configured && !mock
      ? 'Text messages are not set up, so it cannot be sent from here.'
      : mock
        ? 'Messages are only simulated here. Nothing reaches a phone.'
        : null

  return (
    <Card tint="blue" className="flex flex-col gap-2 px-5 py-4">
      <span className="flex items-center gap-2 text-xs font-semibold text-salis-blue-ink">
        <Icon name="Lightbulb" size={14} />
        {t('Suggestion only')}
      </span>
      <h2 className="m-0 text-[15px] font-bold text-heading">
        {t(reminder.due ? 'Service due' : 'Service soon')}: <bdi>{vehicle.make}</bdi>
      </h2>
      <span className="flex flex-wrap items-center gap-2 text-[13px] text-body">
        <PlateTag plate={vehicle.plate} />
        <Bounds reminder={reminder} />
      </span>
      {note ? <p className="m-0 text-xs text-body">{t(note)}</p> : null}
      {reminder.due && (configured || mock) && can('vehicles', 'e') ? (
        <Button
          variant="secondary"
          icon="MessageSquare"
          className="self-start"
          loading={send.isPending}
          onClick={() => send.mutate(reminder.id)}
        >
          {t('Send reminder by text')}
        </Button>
      ) : null}
    </Card>
  )
}
