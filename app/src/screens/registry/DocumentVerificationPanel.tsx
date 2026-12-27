import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import {
  documentVerificationApi,
  type VehicleDriverDocumentRow,
} from '@/data/repository'
import { localeFor } from '@/lib/formatDate'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { EndpointLabel, OpsNote } from '../workshop/ops-notes'

/** Document verification (GV-02, N01 + N03) — the panel a vehicle's and a
 *  driver's papers carry.
 *
 *  The screen's own documents — the registration card, the insurance policy,
 *  the periodic inspection, the driving licence, the residence permit — each
 *  have one question to answer: **has anybody checked this paper, and what
 *  did they find?** The answer is the server's, and it has three states:
 *  `unverified`, `verified`, `failed`. There is no fourth, and a blank never
 *  reads as a pass.
 *
 *  Two ways to answer it, and only one of them works today:
 *
 *  - **By hand.** A staff member looks at the paper and records what they saw.
 *    The note is required — an unexplained verification is the one row nobody
 *    can audit later — and the server keeps the act, the actor and the reason
 *    together.
 *  - **By the official source.** The button is present and **disabled**, and
 *    it says why: this workshop has no government access, so there is no
 *    authority to ask. The reason is the server's own words, in the reader's
 *    language, rather than a client's guess — and the button is disabled
 *    rather than hidden, so the missing capability is visible instead of
 *    looking like a feature nobody built.
 *
 *  Nothing here claims a document is genuine because a date is in the future:
 *  the expiry state and the verification state are different questions, and
 *  only the second one is this panel's.
 */

type DocumentType = VehicleDriverDocumentRow['documentType']

/** The five documents, in the words the rest of the product uses. */
const KIND_LABEL: Record<DocumentType, string> = {
  registration: 'Registration',
  insurance: 'Insurance',
  inspection: 'Periodic Inspection',
  driving_licence: 'Driving Licence',
  iqama: 'Residence Permit',
}

/** The verification state, in the words the rest of the product uses.
 *
 *  Blue for a pass, orange for a failure, neutral for "nobody has looked" —
 *  the product's palette has no green, and a failure is a warning, not a
 *  stop. */
const STATUS_STYLE = {
  verified: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue-ink)', label: 'Verified' },
  failed: { bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)', label: 'Failed' },
  unverified: { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)', label: 'Not checked' },
} as const

export function DocumentVerificationPanel({
  subjectKind,
  subjectId,
}: {
  subjectKind: 'vehicle' | 'driver'
  subjectId: string | null | undefined
}) {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [openKind, setOpenKind] = useState<DocumentType | null>(null)
  const [note, setNote] = useState('')

  const key = ['document-verifications', subjectKind, subjectId]
  const list = useQuery({
    queryKey: key,
    queryFn: () =>
      documentVerificationApi!.list(
        subjectKind === 'vehicle' ? { vehicleId: subjectId! } : { customerId: subjectId! },
      ),
    enabled: documentVerificationApi !== null && Boolean(subjectId),
  })

  const check = useMutation({
    mutationFn: (input: { id: string; outcome: 'verified' | 'failed'; note: string }) =>
      documentVerificationApi!.verifyManually(input.id, {
        outcome: input.outcome,
        note: input.note,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: key })
      setOpenKind(null)
      setNote('')
      toast.show({ title: t('Verification recorded') })
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : t('The verification was not recorded.')
      toast.show({ title: t('Verification failed'), description: message })
    },
  })

  if (documentVerificationApi === null) {
    return (
      <OpsNote title="Verification is recorded by the server">
        {t('Who checked a document, when, and why is a recorded act with an auditor, which this build cannot fake:')}{' '}
        <EndpointLabel path="/vehicle-driver-documents" />
      </OpsNote>
    )
  }

  if (!subjectId) return null

  if (list.isLoading) {
    return <p className="text-muted">{t('Loading the documents…')}</p>
  }

  if (list.isError) {
    return (
      <OpsNote title="The documents could not be read">
        {t('The server did not answer. Nothing here is a statement about the documents.')}
      </OpsNote>
    )
  }

  const availability = list.data?.officialVerification
  /* The server's own reason, in the reader's language. A disabled control
   * with no reason reads as a bug; this one says what is missing. */
  const reason = availability
    ? language === 'ar'
      ? availability.message.ar
      : availability.message.en
    : ''

  const canCheck = can('vehicles', 'e')

  return (
    <div className="space-y-3">
      {reason ? (
        <p id="official-verification-reason" className="m-0 text-[13px] text-muted">
          {reason}
        </p>
      ) : null}

      <ul className="m-0 list-none space-y-2 p-0">
        {(list.data?.documents ?? []).map((doc) => (
          <li
            key={doc.documentType}
            className="rounded-lg border border-border bg-card px-4 py-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-heading">{t(KIND_LABEL[doc.documentType])}</span>
              <VerificationBadge doc={doc} />
            </div>

            {doc.verificationNote ? (
              <p className="mt-1 text-[13px] text-muted">{doc.verificationNote}</p>
            ) : null}
            {doc.verifiedAt ? (
              <p className="mt-1 text-[12px] text-muted">
                {t('Checked on')} {new Date(doc.verifiedAt).toLocaleString(localeFor(language))}
              </p>
            ) : null}

            <div className="mt-2 flex flex-wrap items-center gap-2">
              {canCheck ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setOpenKind(openKind === doc.documentType ? null : doc.documentType)
                    setNote('')
                  }}
                >
                  <Icon name="ShieldCheck" size={14} />
                  {t('Check by hand')}
                </Button>
              ) : null}

              {/* The official check. Disabled, and it says why: no government
               * access is configured, so there is nobody to ask. */}
              <Button
                variant="outline"
                size="sm"
                disabled
                aria-describedby={reason ? 'official-verification-reason' : undefined}
                title={reason || t('Official verification needs government access.')}
              >
                <Icon name="ShieldAlert" size={14} />
                {t('Verify with official source')}
              </Button>
            </div>

            {openKind === doc.documentType ? (
              <div className="mt-2 space-y-2">
                <label className="block text-[13px] text-muted" htmlFor={`note-${doc.documentType}`}>
                  {t('What was checked, and what you saw')}
                </label>
                <Textarea
                  id={`note-${doc.documentType}`}
                  rows={2}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder={t('The note is required — an unexplained verification cannot be audited.')}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={note.trim().length === 0 || check.isPending}
                    onClick={() =>
                      check.mutate({ id: doc._id, outcome: 'verified', note: note.trim() })
                    }
                  >
                    {t('Mark verified')}
                  </Button>
                  <Button
                    variant="subtle"
                    size="sm"
                    disabled={note.trim().length === 0 || check.isPending}
                    onClick={() =>
                      check.mutate({ id: doc._id, outcome: 'failed', note: note.trim() })
                    }
                  >
                    {t('Mark failed')}
                  </Button>
                </div>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The state of one document, in the product's own three states. */
function VerificationBadge({ doc }: { doc: VehicleDriverDocumentRow }) {
  const { t } = usePreferences()
  const style = STATUS_STYLE[doc.verificationStatus]
  return (
    <Badge background={style.bg} color={style.fg}>
      {t(style.label)}
    </Badge>
  )
}
