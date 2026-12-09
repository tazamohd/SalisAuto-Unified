import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Textarea } from '@/components/ui/Textarea'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { formatDate, DATE_TIME } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { Language } from '@/data/types'
import { refusalText } from '@/lib/refusal-text'
import {
  platformRegistrationApi,
  type RegistrationValue,
  type VerificationStateKey,
  type VerificationStateValue,
  type VerificationStatusKey,
} from '@/data/repository/apis-registration'
import {
  VERIFICATION_STATE_LABEL,
  VERIFICATION_STATUS_LABEL,
} from './BusinessRegistrationFields'

/** The platform's manual approval panel (V5-01), inside the organization
 *  drawer on `Organizations.tsx`.
 *
 *  **Manual, and honest about it.** Every one of the six states is decided
 *  here by a person reading documents, and the row records who, when and why.
 *  The automatic commercial-registry check has a button, and it is disabled
 *  with the server's own reason: no government access is configured, so
 *  nothing is asked and nothing is invented. The day GV-04 registers an
 *  adapter the same button starts working and this screen does not change
 *  (`docs/gov-access/commercial-registry.md`, register row G-05).
 *
 *  **Six states, six decisions.** There is deliberately no "approve
 *  everything" action: the evidence for a VAT registration is not the evidence
 *  for an industry licence, and one button would record six judgements a
 *  person made once. Verifying or rejecting needs a reason — the server
 *  refuses without one, and so does the database — while picking a state up
 *  for review or putting it back in the queue does not.
 *
 *  Blue is the settled, positive state and orange the one needing attention;
 *  the brand carries no green and no red, so each row says what it is in words
 *  and an icon as well as a hue. */
export function RegistrationVerificationPanel({
  orgId,
  canDecide,
}: {
  orgId: string
  canDecide: boolean
}) {
  const { t, rtl } = usePreferences()
  const queue = useQuery({
    queryKey: ['platform-registrations', orgId],
    queryFn: () => platformRegistrationApi!.list({ pageSize: 100 }),
    enabled: platformRegistrationApi !== null,
  })

  if (platformRegistrationApi === null) return null
  if (queue.isLoading) {
    return (
      <section>
        <Heading />
        <Loading label={t('Reading the business registration…')} />
      </section>
    )
  }
  if (queue.error || !queue.data) {
    return (
      <section>
        <Heading />
        <ErrorState
          title={t('Could not read the business registration')}
          description={refusalText(queue.error, t, rtl)}
          onRetry={() => void queue.refetch()}
        />
      </section>
    )
  }

  const row = queue.data.rows.find((candidate) => candidate.orgId === orgId)
  if (!row) {
    return (
      <section>
        <Heading />
        <p className="m-0 text-xs text-muted">
          {t('This organization has not submitted a business registration.')}
        </p>
      </section>
    )
  }
  return <Detail id={row.id} canDecide={canDecide} />
}

function Heading() {
  const { t } = usePreferences()
  return (
    <h3 className="mb-2 text-xs font-bold text-heading">{t('Business registration')}</h3>
  )
}

const STATUS_STYLE: Record<string, { icon: string; ink: string }> = {
  verified: { icon: 'CheckCircle2', ink: 'text-salis-blue' },
  in_review: { icon: 'Eye', ink: 'text-salis-blue' },
  rejected: { icon: 'AlertTriangle', ink: 'text-salis-orange' },
  pending: { icon: 'Clock', ink: 'text-muted' },
}

/** What each status may move to, mirroring `VERIFICATION_STATUS_TRANSITIONS`:
 *  the screen offers only the moves the server would accept, so a disabled
 *  action never becomes a 422 the operator has to interpret. */
const NEXT: Record<string, VerificationStatusKey[]> = {
  pending: ['in_review', 'verified', 'rejected'],
  in_review: ['pending', 'verified', 'rejected'],
  verified: ['in_review', 'rejected'],
  rejected: ['pending', 'in_review', 'verified'],
}

const ACTION_LABEL: Record<VerificationStatusKey, string> = {
  pending: 'Back to the queue',
  in_review: 'Start reviewing',
  verified: 'Verify',
  rejected: 'Reject',
}

function Detail({ id, canDecide }: { id: string; canDecide: boolean }) {
  const { t, language, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [deciding, setDeciding] = useState<{
    state: VerificationStateKey
    status: VerificationStatusKey
  } | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [checking, setChecking] = useState(false)

  const detail = useQuery({
    queryKey: ['platform-registration', id],
    queryFn: () => platformRegistrationApi!.get(id),
    enabled: platformRegistrationApi !== null,
  })

  if (detail.isLoading) {
    return (
      <section>
        <Heading />
        <Loading label={t('Reading the business registration…')} />
      </section>
    )
  }
  if (detail.error || !detail.data) {
    return (
      <section>
        <Heading />
        <ErrorState
          title={t('Could not read the business registration')}
          description={refusalText(detail.error, t, rtl)}
          onRetry={() => void detail.refetch()}
        />
      </section>
    )
  }

  const registration: RegistrationValue = detail.data.registration
  const check = detail.data.registryCheck
  const needsReason = deciding?.status === 'verified' || deciding?.status === 'rejected'

  const decide = async () => {
    if (!platformRegistrationApi || !deciding) return
    if (needsReason && reason.trim().length < 3) return
    setBusy(true)
    try {
      await platformRegistrationApi.decide(id, deciding.state, {
        status: deciding.status,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      })
      await client.invalidateQueries({ queryKey: ['platform-registration', id] })
      await client.invalidateQueries({ queryKey: ['platform-registrations'] })
      setDeciding(null)
      setReason('')
      toast.show({ title: t('Verification state recorded') })
    } catch (cause) {
      toast.show({
        title: t('Could not record the decision'),
        description: refusalText(cause, t, rtl),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const runCheck = async () => {
    if (!platformRegistrationApi) return
    setChecking(true)
    try {
      await platformRegistrationApi.registryCheck(id)
      await client.invalidateQueries({ queryKey: ['platform-registration', id] })
      toast.show({ title: t('The commercial registry answered') })
    } catch (cause) {
      /* The expected path today: the server refuses with the reason in both
       * languages, and that reason is what the operator is shown. */
      toast.show({
        title: t('The automatic check could not be run'),
        description: refusalText(cause, t, rtl),
        error: true,
      })
    } finally {
      setChecking(false)
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <Heading />
      <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-2 text-[13px]">
        <dt className="text-muted">{t('Legal name')}</dt>
        <dd className="m-0 text-heading">{registration.legalName}</dd>
        <dt className="text-muted">{t('Legal form')}</dt>
        <dd className="m-0 text-heading">
          {registration.legalEntityLabel ? t(registration.legalEntityLabel) : '—'}
        </dd>
        <dt className="text-muted">{t('CR Number')}</dt>
        <dd className="m-0 font-mono text-heading" dir="ltr">
          {registration.crNumber ?? '—'}
        </dd>
        <dt className="text-muted">{t('VAT Number')}</dt>
        <dd className="m-0 font-mono text-heading" dir="ltr">
          {registration.vatRequired ? (registration.vatNumber ?? '—') : t('Does not apply')}
        </dd>
        <dt className="text-muted">{t('Submitted')}</dt>
        <dd className="m-0 text-heading">
          {formatDate(registration.submittedAt, language, DATE_TIME)}
        </dd>
      </dl>

      {registration.representative ? (
        <p className="m-0 text-xs text-muted">
          {t('Representative')}: <span className="text-heading">{registration.representative.name}</span>{' '}
          · {registration.representative.position} ·{' '}
          <span dir="ltr">
            {t('ID ending')} {registration.representative.identityLast4}
          </span>
        </p>
      ) : null}

      {registration.licences.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-1 p-0 text-xs">
          {registration.licences.map((licence) => (
            <li key={licence.id} className="text-heading">
              <span className="font-medium">{licence.authority}</span> ·{' '}
              <span dir="ltr" className="font-mono">
                {licence.number}
              </span>
              {licence.expiresOn ? (
                <span className="text-muted">
                  {' '}
                  · {t('expires')} {licence.expiresOn}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {registration.verification.map((state) => (
          <StateRow
            key={state.state}
            state={state}
            canDecide={canDecide}
            language={language}
            onPick={(status) => {
              setDeciding({ state: state.state, status })
              setReason('')
            }}
          />
        ))}
      </ul>

      {deciding ? (
        <div className="flex flex-col gap-2 rounded-lg border border-salis-blue/30 bg-tint-blue p-3">
          <p className="m-0 text-xs font-semibold text-heading">
            {t(ACTION_LABEL[deciding.status])} · {t(VERIFICATION_STATE_LABEL[deciding.state] ?? deciding.state)}
          </p>
          <Textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={2}
            maxLength={500}
            aria-label={t('Reason')}
            placeholder={
              needsReason
                ? t('Required. Say what was checked and what was seen.')
                : t('Optional note.')
            }
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={() => void decide()}
              disabled={busy || (needsReason && reason.trim().length < 3)}
            >
              {busy ? <Loading inline label={t('Recording…')} /> : t('Record the decision')}
            </Button>
            <Button variant="ghost" onClick={() => setDeciding(null)}>
              {t('Cancel')}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-1 border-t border-border/60 pt-2">
        <Button
          variant="outline"
          onClick={() => void runCheck()}
          disabled={!canDecide || !check.available || checking || !registration.crNumber}
        >
          {checking ? (
            <Loading inline label={t('Asking the registry…')} />
          ) : (
            t('Check the commercial registry')
          )}
        </Button>
        {check.reason ? (
          <p className="m-0 flex items-start gap-1.5 text-[11.5px] text-muted">
            <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0 text-salis-orange" />
            {language === 'ar' ? check.reason.ar : check.reason.en}
          </p>
        ) : null}
      </div>
    </section>
  )
}

function StateRow({
  state,
  canDecide,
  language,
  onPick,
}: {
  state: VerificationStateValue
  canDecide: boolean
  language: Language
  onPick: (status: VerificationStatusKey) => void
}) {
  const { t } = usePreferences()
  const style = STATUS_STYLE[state.status] ?? STATUS_STYLE.pending!
  return (
    <li className="flex flex-col gap-1 rounded-lg border border-border px-3 py-2">
      <span className="flex items-center gap-2 text-[12.5px] font-semibold text-heading">
        <Icon name={style.icon} size={14} className={style.ink} />
        {t(VERIFICATION_STATE_LABEL[state.state] ?? state.state)}
        <span className={`font-medium ${style.ink}`}>
          · {t(VERIFICATION_STATUS_LABEL[state.status] ?? state.status)}
        </span>
      </span>
      {state.reason ? <span className="text-[12px] text-muted">{state.reason}</span> : null}
      {state.decidedAt ? (
        <span className="text-[11.5px] text-muted">
          {state.decidedByName ?? t('Unknown')} · {formatDate(state.decidedAt, language, DATE_TIME)}
          {state.source === 'manual' ? ` · ${t('checked by a person')}` : null}
        </span>
      ) : null}
      {canDecide ? (
        <span className="flex flex-wrap gap-1.5 pt-1">
          {(NEXT[state.status] ?? []).map((status) => (
            <Button key={status} variant="ghost" size="sm" onClick={() => onPick(status)}>
              {t(ACTION_LABEL[status])}
            </Button>
          ))}
        </span>
      ) : null}
    </li>
  )
}
