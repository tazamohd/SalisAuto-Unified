import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { EndpointRef } from '@/components/ui/EndpointRef'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { documentExpiryApi, type VehicleExpiryDocumentRow } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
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
 *  The palette has no green. A paper that is close to its date is **orange**;
 *  one with room to run is **blue**, which is this product's colour for "all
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

export function VehicleExpiryPanel({ vehicleId }: { vehicleId: string | null | undefined }) {
  const { t } = usePreferences()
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
      <OpsNote title="Expiry dates are recorded by the server">
        {t('The day a document runs out is a fact the server holds:')}
        <EndpointRef value="/vehicle-documents" className="ms-1" />
      </OpsNote>
    )
  }

  if (!vehicleId) return null

  const canWrite = can('vehicles', 'e')
  const documents = list.data ?? []

  return (
    <div className="space-y-3">
      {list.isLoading ? <p className="text-muted">{t('Loading the documents…')}</p> : null}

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
              <span className="font-medium text-heading">{t(KIND_LABEL[doc.kind])}</span>
              <ExpiryBadge doc={doc} />
            </div>
            <p className="mt-1 text-[13px] text-muted">
              {t('Expires On')} {doc.expiresOn}
              {doc.referenceNumber ? ` · ${doc.referenceNumber}` : ''}
            </p>
          </li>
        ))}
      </ul>

      {canWrite ? (
        <div>
          {adding ? (
            <div className="space-y-2 rounded-lg border border-border bg-card p-4">
              <div className="flex flex-wrap gap-3">
                <label className="block text-[13px] text-muted">
                  {t('Document')}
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
                <label className="block text-[13px] text-muted">
                  {t('Reference number')}
                  <Input
                    className="mt-1 block"
                    inputSize="sm"
                    value={referenceNumber}
                    onChange={(event) => setReferenceNumber(event.target.value)}
                    placeholder={t('As printed on the document')}
                  />
                </label>
                <label className="block text-[13px] text-muted">
                  {t('Expires On')}
                  <Input
                    className="mt-1 block"
                    inputSize="sm"
                    type="date"
                    value={expiresOn}
                    onChange={(event) => setExpiresOn(event.target.value)}
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={expiresOn.trim().length === 0 || save.isPending}
                  onClick={() => save.mutate()}
                >
                  {t('Save')}
                </Button>
                <Button variant="subtle" size="sm" onClick={() => setAdding(false)}>
                  {t('Cancel')}
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
              <Icon name="CalendarClock" size={14} />
              {t('Record a document')}
            </Button>
          )}
        </div>
      ) : null}
    </div>
  )
}

/** How much room the date has. Orange when it is close, blue when it is not:
 *  the palette has no green, and "close" is a warning rather than a failure. */
function ExpiryBadge({ doc }: { doc: VehicleExpiryDocumentRow }) {
  const { t } = usePreferences()
  const urgent = doc.daysLeft <= 7
  const label = doc.expired
    ? t('Expired')
    : doc.daysLeft === 0
      ? t('Expires Today')
      : doc.daysLeft === 1
        ? t('One Day Left')
        : `${doc.daysLeft} ${t('Days Left')}`
  return (
    <Badge
      background={urgent ? 'var(--tint-orange)' : 'var(--tint-blue)'}
      color={urgent ? 'var(--salis-orange-ink)' : 'var(--salis-blue-ink)'}
    >
      {label}
    </Badge>
  )
}
