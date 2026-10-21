import { useCallback, useEffect, useState } from 'react'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  documentVerificationApi,
  RepositoryError,
  type VehicleDriverDocumentList,
  type VehicleDriverDocumentRow,
} from '@/data/repository'

/** The paper a workshop holds about one car, and whether anybody has checked it
 *  (GV-02, N01/N03).
 *
 *  Three things this panel is careful about, and they are the whole point of
 *  the task:
 *
 *  1. **"Unverified" is rendered as unverified.** Not as a blank, not as a
 *     tick, not as "valid". A document nobody has looked at is the common case
 *     and it says so, because a pass nobody earned is worse than no answer.
 *  2. **The official check is disabled, with the reason on screen.** The
 *     server decides that — `officialVerification.available` comes from the
 *     adapter registry, and no adapter for an authority is registered. A
 *     disabled control with no explanation reads as a broken button, so the
 *     reason is rendered next to it in the reader's own language, and the
 *     button carries it as its title and its accessible description too.
 *  3. **The manual check requires a note.** The contract and the table's CHECK
 *     both refuse an unexplained verification, so the form does not offer one:
 *     the two outcome buttons stay disabled until a reason is typed.
 *
 *  Colour carries no meaning on its own here (README §7: no green, no red).
 *  Verified is blue with a tick, failed is orange with a warning triangle,
 *  unverified is neutral with an outline circle — the icon and the word are
 *  what a reader goes by, and the hue only agrees with them. */

/** The status vocabulary, and how each state is rendered. `tone` names tokens,
 *  never a hex: blue for an answer that passed, orange for one that did not,
 *  neutral for a document nobody has reached yet. */
const STATUS_STYLE: Record<
  VehicleDriverDocumentRow['verificationStatus'],
  { label: string; icon: string; background: string; color: string }
> = {
  verified: {
    label: 'Verified',
    icon: 'ShieldCheck',
    background: 'var(--tint-blue)',
    color: 'var(--salis-blue)',
  },
  failed: {
    label: 'Check failed',
    icon: 'ShieldAlert',
    background: 'var(--tint-orange)',
    color: 'var(--salis-orange)',
  },
  unverified: {
    label: 'Unverified',
    icon: 'Shield',
    background: 'var(--tint-neutral)',
    color: 'var(--text-muted)',
  },
}

/** The five documents, in the order a counter reads them: the car's three,
 *  then the driver's two. */
const TYPE_LABEL: Record<VehicleDriverDocumentRow['documentType'], string> = {
  registration: 'Vehicle registration',
  insurance: 'Insurance policy',
  inspection: 'Periodic inspection',
  driving_licence: 'Driving licence',
  iqama: 'Iqama',
}

/** Where the source of a check is said in words. `gov_api` is listed because
 *  the column can hold it; nothing writes it today. */
const SOURCE_LABEL: Record<'manual' | 'gov_api', string> = {
  manual: 'Checked by a staff member',
  gov_api: 'Checked against an official source',
}

/** The document's name in words. A type the server sent and this build does
 *  not know falls back to the raw value rather than to an empty label — an
 *  unnamed document is still a document, and a blank row would hide it. */
function typeLabelFor(type: VehicleDriverDocumentRow['documentType']): string {
  return TYPE_LABEL[type] ?? type
}

function sourceLabelFor(source: 'manual' | 'gov_api'): string {
  return SOURCE_LABEL[source] ?? source
}

function StatusBadge({ status }: { status: VehicleDriverDocumentRow['verificationStatus'] }) {
  const { t } = usePreferences()
  const style = STATUS_STYLE[status]
  if (!style) return null
  return (
    <Badge background={style.background} color={style.color} className="gap-1.5">
      <Icon name={style.icon} size={13} />
      {t(style.label)}
    </Badge>
  )
}

/** One document, its badge, and what can be done with it. */
function DocumentRow({
  document: row,
  official,
  canVerify,
  onVerified,
}: {
  document: VehicleDriverDocumentRow
  official: VehicleDriverDocumentList['officialVerification']
  canVerify: boolean
  onVerified: () => void
}) {
  const { t, language } = usePreferences()
  const toast = useToast()
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)

  /* The server sends both languages so this cannot drift from the API's own
   * wording. The reader gets the one they are reading in. */
  const officialReason = language === 'ar' ? official.message.ar : official.message.en

  const record = async (outcome: 'verified' | 'failed') => {
    if (!documentVerificationApi) return
    setBusy(true)
    try {
      await documentVerificationApi.verifyManually(row._id, { outcome, note: note.trim() })
      toast.show({
        title: outcome === 'verified' ? t('Document marked verified') : t('Document marked not verified'),
        description: t(typeLabelFor(row.documentType)),
      })
      setNote('')
      setOpen(false)
      onVerified()
    } catch (cause) {
      toast.show({
        title: t('Could not record the check'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  /** The official check. Guarded on the server's own answer rather than on the
   *  button's disabled state alone, because a disabled attribute is a hint and
   *  this is a refusal: if it somehow fires while no source is configured, it
   *  must not reach the route. The route would refuse it anyway (503,
   *  `external_dependency_unavailable`) — this just does not ask. */
  const runOfficial = async () => {
    if (!documentVerificationApi || !official.available) return
    setBusy(true)
    try {
      await documentVerificationApi.verifyOfficially(row._id)
      onVerified()
    } catch (cause) {
      toast.show({
        title: t('Could not reach the official source'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const typeLabel = t(typeLabelFor(row.documentType))

  return (
    <li className="border-b border-border py-4 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-action text-sm font-semibold text-heading">{typeLabel}</p>
          <p className="mt-0.5 text-xs text-muted">
            {row.referenceNumber
              ? `${t('Reference')}: ${row.referenceNumber}`
              : t('No reference number recorded')}
          </p>
          {row.expiresOn ? (
            <p className="mt-0.5 text-xs text-muted">
              {t('Expires')}: {row.expiresOn}
            </p>
          ) : null}
        </div>
        <StatusBadge status={row.verificationStatus} />
      </div>

      {row.verificationStatus === 'unverified' ? (
        <p className="mt-2 text-xs text-muted">
          {t('Nobody has checked this document yet.')}
        </p>
      ) : (
        <p className="mt-2 text-xs text-muted">
          {row.verificationSource ? t(sourceLabelFor(row.verificationSource)) : t('Source not recorded')}
          {row.verifiedAt ? ` · ${row.verifiedAt.slice(0, 10)}` : ''}
          {row.verificationNote ? ` · ${row.verificationNote}` : ''}
        </p>
      )}

      {canVerify ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setOpen((was) => !was)}
            aria-label={`${t('Record a check by hand')} — ${typeLabel}`}
            aria-expanded={open}
          >
            <Icon name="FileCheck" size={15} />
            {t('Record a check by hand')}
          </Button>

          {/* The seam. Disabled because the server said the official source is
            * not reachable, and the reason it gave is rendered beside it —
            * never a bare greyed-out control.
            *
            * The handler is wired even though it cannot fire today. The day an
            * adapter for an authority is registered, the server answers
            * `available: true` and this button works with no change here —
            * which is the whole claim the task makes. A disabled button with no
            * handler would have made that claim false, and left a dead control
            * behind the moment access was granted. */}
          <Button
            variant="outline"
            size="sm"
            disabled={busy || !official.available}
            title={official.available ? undefined : officialReason}
            aria-describedby={official.available ? undefined : `official-reason-${row._id}`}
            aria-label={`${t('Verify with official source')} — ${typeLabel}`}
            onClick={() => void runOfficial()}
          >
            <Icon name="Lock" size={15} />
            {t('Verify with official source')}
          </Button>
        </div>
      ) : null}

      {!official.available && canVerify ? (
        <p id={`official-reason-${row._id}`} className="mt-2 text-xs text-muted">
          <Icon name="Info" size={13} />{' '}
          {officialReason}
        </p>
      ) : null}

      {open && canVerify ? (
        <div className="mt-3">
          <label
            className="font-action text-xs font-semibold text-heading"
            htmlFor={`note-${row._id}`}
          >
            {t('What did you check, and what did you see?')}
          </label>
          <Textarea
            id={`note-${row._id}`}
            rows={2}
            value={note}
            className="mt-1.5"
            onChange={(event) => setNote(event.target.value)}
            aria-label={`${t('What did you check, and what did you see?')} — ${typeLabel}`}
          />
          <p className="mt-1 text-xs text-muted">
            {t('A reason is required: a verification nobody explained cannot be audited later.')}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={busy || note.trim().length === 0}
              onClick={() => void record('verified')}
              aria-label={`${t('Mark verified')} — ${typeLabel}`}
            >
              <Icon name="ShieldCheck" size={15} />
              {t('Mark verified')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={busy || note.trim().length === 0}
              onClick={() => void record('failed')}
              aria-label={`${t('Mark not verified')} — ${typeLabel}`}
            >
              <Icon name="ShieldAlert" size={15} />
              {t('Mark not verified')}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  )
}

/** The documents on one vehicle.
 *
 *  `vehicleId` is the vehicle's own id. The server resolves it inside the
 *  caller's row-level-security context, so a vehicle in another tenant answers
 *  404 exactly like one that does not exist — this panel never filters by
 *  identity itself. */
export function VehicleDriverDocumentsPanel({
  vehicleId,
  vehicleLabel,
}: {
  vehicleId: string
  /** The plate, for the heading. The row the caller already holds. */
  vehicleLabel?: string
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const [data, setData] = useState<VehicleDriverDocumentList | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!documentVerificationApi) return
    setLoading(true)
    try {
      const loaded = await documentVerificationApi.list({ vehicleId })
      setData(loaded)
      setError(null)
    } catch (cause) {
      setError(cause instanceof RepositoryError ? cause.message : String(cause))
    } finally {
      setLoading(false)
    }
  }, [vehicleId])

  useEffect(() => {
    void load()
  }, [load])

  /* No server, no answer. A fixture build cannot know which documents a car
   * has or whether an authority is reachable, and inventing either is the one
   * thing this panel must not do. */
  if (!documentVerificationApi) {
    return (
      <Card className="p-5">
        <Alert variant="neutral" title={t('Documents need the API')}>
          {t('Connect the API to read the documents on this vehicle and to record a check.')}
        </Alert>
      </Card>
    )
  }

  if (!can('vehicles', 'v')) return null

  const documents = data?.documents ?? []
  const official = data?.officialVerification ?? null

  return (
    <Card className="p-5">
      <CardHeader
        icon="FileText"
        title={
          vehicleLabel
            ? `${t('Documents and verification')} — ${vehicleLabel}`
            : t('Documents and verification')
        }
      />
      {loading ? (
        <Loading label={t('Loading documents...')} />
      ) : error ? (
        <ErrorState description={error} onRetry={() => void load()} />
      ) : documents.length === 0 ? (
        <EmptyState
          icon="FileText"
          title={t('No documents on record')}
          description={t('Registration, insurance and periodic inspection are recorded by hand.')}
        />
      ) : (
        <>
          <p className="mb-2 text-xs text-muted">
            {t('Verified')}: {data?.byStatus.verified ?? 0} · {t('Unverified')}:{' '}
            {data?.byStatus.unverified ?? 0} · {t('Check failed')}: {data?.byStatus.failed ?? 0}
          </p>
          <ul className="list-none p-0">
            {official
              ? documents.map((row) => (
                  <DocumentRow
                    key={row._id}
                    document={row}
                    official={official}
                    canVerify={can('vehicles', 'e')}
                    onVerified={() => void load()}
                  />
                ))
              : null}
          </ul>
        </>
      )}
    </Card>
  )
}
