import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { StatusChip } from '@/components/ui/StatusChip'
import { Bilingual } from '@/components/ui/Bilingual'
import { Skeleton } from '@/components/ui/States'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { PAPER_EXPIRY_DAYS } from '@contract'
import { documentExpiryApi, type VehicleExpiryDocumentRow } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { DATE_TIME, formatDate } from '@/lib/format'
import { whatsAppHref } from './customer-profile-parts'
import { repositoryMessage } from './writes'
import { OpsNote } from '../workshop/ops-notes'

/** A vehicle's own papers and the day each runs out (MM-02).
 *
 *  The Vehicle 360 panel. A car carries three papers — its registration, its
 *  insurance and its periodic inspection — and each has one date the
 *  workshop cares about: the day it runs out. This panel records that date
 *  and shows it.
 *
 *  **Two questions, kept apart.** The expiry date is *when the paper ends*;
 *  whether the paper is genuine is a different question, and it is answered
 *  in the verification panel next to this one. Nothing here says a document is
 *  valid, current or compliant, and nothing here says what an expired
 *  document permits — this codebase has not been able to answer either
 *  question, and `docs/gov-access/REGISTER.md` G-03 says so where a reader
 *  can find it.
 *
 *  **The days left are the server's.** The panel shows what the server
 *  counted, so the dashboard list, this panel and the notification the daily
 *  job filed cannot disagree about a date.
 *
 *  **Telling the owner is a person's decision.** A paper close to its date, or
 *  past it, offers a text (sent through the workshop's provider, and the panel
 *  then says when) and a WhatsApp message the member of staff sends from their
 *  own device, which this system cannot see and does not record.
 *
 *  The palette has no green. A paper that is close to its date is the
 *  attention tone (orange, with an icon and its days in words); one with room
 *  to run is the in-progress blue, which is this product's colour for "all
 *  right" and not a severity scale.
 */

/** The three papers a car carries, in the words the rest of the product
 *  uses. */
const KIND_LABEL: Record<VehicleExpiryDocumentRow['kind'], string> = {
  registration: 'Registration',
  insurance: 'Insurance',
  periodic_inspection: 'Periodic Inspection',
}

const KINDS: VehicleExpiryDocumentRow['kind'][] = ['registration', 'insurance', 'periodic_inspection']

export function VehicleExpiryPanel({
  vehicleId,
  ownerId,
  ownerPhone,
}: {
  vehicleId: string | null | undefined
  /** The customer the car belongs to; without one there is nobody to text. */
  ownerId?: string | null
  /** Absent for a role that is not shown customers' numbers. */
  ownerPhone?: string | null
}) {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [adding, setAdding] = useState(false)
  const [kind, setKind] = useState<VehicleExpiryDocumentRow['kind']>('registration')
  const [referenceNumber, setReferenceNumber] = useState('')
  const [expiresOn, setExpiresOn] = useState('')

  const key = ['vehicle-documents', vehicleId]
  const list = useQuery({
    queryKey: key,
    queryFn: () => documentExpiryApi!.listVehicleDocuments(vehicleId!),
    enabled: documentExpiryApi !== null && Boolean(vehicleId),
  })

  const save = useMutation({
    mutationFn: () =>
      documentExpiryApi!.createVehicleDocument({
        vehicleId: vehicleId!,
        kind,
        referenceNumber: referenceNumber.trim() || null,
        expiresOn,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: key })
      setAdding(false)
      setReferenceNumber('')
      setExpiresOn('')
      toast.show({ title: t('Document recorded') })
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : t('The document was not recorded.')
      toast.show({ title: t('Document not recorded'), description: message })
    },
  })

  if (documentExpiryApi === null) {
    return (
      <NotAvailable
        level={3}
        title="Expiry dates"
        reason="Document expiry dates are kept on the workshop's server, which this build is not connected to."
      />
    )
  }

  if (!vehicleId) return null

  const canWrite = can('vehicles', 'e')
  const documents = list.data ?? []

  return (
    <div className="flex flex-col gap-3">
      {list.isLoading ? (
        <div aria-busy="true" className="flex flex-col gap-2">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <span className="sr-only" role="status">{t('Loading the documents…')}</span>
        </div>
      ) : null}

      {list.isError ? (
        <OpsNote title="The documents could not be read">
          {t('The server did not answer. Nothing here is a statement about the documents.')}
        </OpsNote>
      ) : null}

      {documents.length === 0 && !list.isLoading ? (
        <p className="m-0 text-[13px] text-muted">{t('No expiry dates recorded for this vehicle.')}</p>
      ) : null}

      <ul className="m-0 list-none space-y-2 p-0">
        {documents.map((doc) => (
          <li key={doc._id} className="rounded-lg border border-border bg-card px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Bilingual en={KIND_LABEL[doc.kind]} />
              <ExpiryBadge doc={doc} />
            </div>
            <p className="m-0 mt-1 text-[13px] text-muted">
              {t('Expires On')} <span className="font-semibold text-heading">{formatDate(doc.expiresOn, language)}</span>
              {doc.referenceNumber ? (
                <>
                  {' · '}
                  <span dir="ltr" className="font-mono">{doc.referenceNumber}</span>
                </>
              ) : null}
            </p>
            {canWrite && ownerId && isClose(doc) ? (
              <RemindOwner doc={doc} ownerPhone={ownerPhone} onSent={() => void queryClient.invalidateQueries({ queryKey: key })} />
            ) : null}
          </li>
        ))}
      </ul>

      {canWrite ? (
        <div>
          {adding ? (
            <div className="space-y-2 rounded-lg border border-border bg-card p-4">
              <div className="flex flex-wrap gap-3">
                <label className="block">
                  <Bilingual en="Document" className="text-sm" />
                  <Select
                    className="mt-1 block"
                    value={kind}
                    onChange={(event) => setKind(event.target.value as VehicleExpiryDocumentRow['kind'])}
                  >
                    {KINDS.map((option) => (
                      <option key={option} value={option}>
                        {t(KIND_LABEL[option])}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="block">
                  <Bilingual en="Reference number" className="text-sm" />
                  <Input
                    className="mt-1 block"
                    dir="ltr"
                    value={referenceNumber}
                    onChange={(event) => setReferenceNumber(event.target.value)}
                    placeholder={t('As printed on the document')}
                  />
                </label>
                <label className="block">
                  <Bilingual en="Expires On" className="text-sm" />
                  <Input
                    className="mt-1 block"
                    type="date"
                    value={expiresOn}
                    onChange={(event) => setExpiresOn(event.target.value)}
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  className="min-h-11"
                  disabled={expiresOn.trim().length === 0 || save.isPending}
                  onClick={() => save.mutate()}
                >
                  {t('Save')}
                </Button>
                <Button variant="subtle" className="min-h-11" onClick={() => setAdding(false)}>
                  {t('Cancel')}
                </Button>
                {expiresOn.trim().length === 0 ? (
                  <span className="self-center text-xs text-muted">{t('Pick the date the document runs out.')}</span>
                ) : null}
              </div>
            </div>
          ) : (
            <Button variant="secondary" onClick={() => setAdding(true)}>
              <Icon name="CalendarClock" size={14} />
              <Bilingual inline en="Record a document" />
            </Button>
          )}
        </div>
      ) : null}
    </div>
  )
}

/** Inside the window the vehicle register counts as expiring, or past it. */
const isClose = (doc: VehicleExpiryDocumentRow) => doc.expired || doc.daysLeft <= PAPER_EXPIRY_DAYS

/** The server refuses a second text about the same date within a day. */
const TEXT_AGAIN_AFTER_MS = 24 * 60 * 60 * 1000

function RemindOwner({
  doc,
  ownerPhone,
  onSent,
}: {
  doc: VehicleExpiryDocumentRow
  ownerPhone?: string | null
  onSent: () => void
}) {
  const { t, language, rtl } = usePreferences()
  const toast = useToast()
  const chat = whatsAppHref(ownerPhone)
  const remind = useMutation({
    mutationFn: () => documentExpiryApi!.remindOwner(doc._id),
    onSuccess: (result) => {
      onSent()
      toast.show(
        result.mock
          ? {
              title: t('Simulated only'),
              description: t('No text was sent: this system has no text message provider connected.'),
            }
          : { title: t('Text sent to the customer') },
      )
    },
    onError: (cause: unknown) =>
      toast.show({
        title: t('Text not sent'),
        description: repositoryMessage(cause, t, rtl) ?? String(cause),
        error: true,
      }),
  })
  const recent =
    doc.lastRemindedAt !== null && Date.now() - Date.parse(doc.lastRemindedAt) < TEXT_AGAIN_AFTER_MS
  const paper = t(KIND_LABEL[doc.kind])
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {recent ? null : (
        <Button
          variant="secondary"
          className="min-h-11"
          aria-label={`${t('Text customer')}: ${paper}`}
          disabled={remind.isPending}
          onClick={() => remind.mutate()}
        >
          <Icon name="MessageSquare" size={14} />
          {remind.isPending ? t('Sending...') : t('Text customer')}
        </Button>
      )}
      {chat ? (
        <a
          href={`${chat}?text=${encodeURIComponent(doc.reminderText)}`}
          target="_blank"
          rel="noreferrer"
          aria-label={`${t('WhatsApp')}: ${paper}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-heading no-underline hover:text-salis-blue"
        >
          <Icon name="MessageCircle" size={14} />
          {t('WhatsApp')}
        </a>
      ) : null}
      {doc.lastRemindedAt ? (
        <span className="flex items-center gap-1 text-xs text-muted">
          <Icon name="Check" size={12} />
          {`${t('Customer texted')} ${formatDate(doc.lastRemindedAt, language, DATE_TIME)}`}
        </span>
      ) : null}
    </div>
  )
}

/** How much room the date has. Attention when it is close or past, the
 *  in-progress blue when it is not: the palette has no green, and "close" is a
 *  warning rather than a failure. The words carry the meaning as well. */
function ExpiryBadge({ doc }: { doc: VehicleExpiryDocumentRow }) {
  const { t } = usePreferences()
  const urgent = isClose(doc)
  const label = doc.expired
    ? t('Expired')
    : doc.daysLeft === 0
      ? t('Expires Today')
      : doc.daysLeft === 1
        ? t('One Day Left')
        : `${doc.daysLeft} ${t('Days Left')}`
  return (
    <StatusChip
      tone={urgent ? 'attention' : 'progress'}
      icon={urgent ? <Icon name="AlertTriangle" size={12} /> : undefined}
    >
      {label}
    </StatusChip>
  )
}
