import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Select } from '@/components/ui/Select'
import { formatSar, parseSar } from '@/components/ui/Money'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { can, canApprove } from '@/data/rbac'
import { lifecycle } from './api'
import { insuranceEn, INSURANCE_ROLE_DENIAL } from './en-labels'

/** NS7 case-layer actions the ClaimDetail renders beside the lifecycle controls.
 *
 *  Three transitions the case layer owns and the claim lifecycle does not:
 *  a repair authorization (ceiling-gated, approved claims only), a supplement
 *  request (open claims), and the insurer's response to a pending supplement.
 *  RBAC gates below are UX only — the server re-checks every one, including the
 *  approval ceiling and which claim statuses may take a supplement.
 */

type Row = Record<string, unknown>

export function RepairAuthorizationsList({ authorizations }: { authorizations: Row[] }) {
  const { t } = usePreferences()
  if (authorizations.length === 0) return null
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
        {t('Repair authorizations')}
      </span>
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
        {authorizations.map((auth, index) => (
          <li key={(auth._id as string | undefined) ?? `${index}`} className="text-[12px] text-body">
            <span className="font-mono" dir="ltr">
              {String(auth.authorizationNumber ?? auth._id ?? '')}
            </span>
            {' · '}
            {formatSar(Number(auth.authorizedHalalas ?? 0) / 100)}
            {' · '}
            {t(insuranceEn(auth.status))}
            {auth.authorizedRepairer ? <span className="text-muted"> · {String(auth.authorizedRepairer)}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function SupplementsList({
  supplements,
  mayRespond,
  onRefresh,
  onError,
}: {
  supplements: Row[]
  mayRespond: boolean
  onRefresh: () => void
  onError: (cause: unknown) => void
}) {
  const { t } = usePreferences()
  if (supplements.length === 0) return null
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
        {t('Supplements')}
      </span>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {supplements.map((supp, index) => (
          <li
            key={(supp._id as string | undefined) ?? `${index}`}
            className="flex flex-col gap-1 border-s-2 border-border ps-2.5"
          >
            <span className="text-[12px] text-body">
              <span className="font-mono" dir="ltr">
                {String(supp.supplementNumber ?? supp._id ?? '')}
              </span>
              {' · '}
              {formatSar(Number(supp.amountHalalas ?? 0) / 100)}
              {' · '}
              {t(insuranceEn(supp.status))}
            </span>
            {supp.description ? (
              <span className="text-[12px] text-muted">{String(supp.description)}</span>
            ) : null}
            {supp.insurerResponse ? (
              <span className="text-[12px] text-muted">
                {t('Insurer')}: {t(insuranceEn(supp.insurerResponse))}
              </span>
            ) : null}
            {String(supp.status) === 'submitted' && mayRespond ? (
              <RespondToSupplement
                supplement={supp}
                onRefreshed={onRefresh}
                onError={onError}
              />
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  )
}

function RespondToSupplement({
  supplement,
  onRefreshed,
  onError,
}: {
  supplement: Row
  onRefreshed: () => void
  onError: (cause: unknown) => void
}) {
  const { t } = usePreferences()
  const { role } = useSession()
  const [response, setResponse] = useState<'approved' | 'rejected' | 'partial'>('approved')
  const [notes, setNotes] = useState('')
  const [amount, setAmount] = useState(formatSar(Number(supplement.amountHalalas ?? 0) / 100, { bare: true }))
  const [busy, setBusy] = useState(false)

  const supplementHalalas = Number(supplement.amountHalalas ?? 0)
  const approvedHalalas = Math.round(parseSar(amount) * 100)
  const partialValid = approvedHalalas > 0 && approvedHalalas <= supplementHalalas
  const mayDecide = can('insurance', 'a', role)

  async function respond() {
    if (!mayDecide) return
    if (response === 'partial' && !partialValid) return
    setBusy(true)
    try {
      await lifecycle.respondToSupplement(String(supplement._id ?? supplement.supplementNumber), {
        insurerResponse: response,
        responseNotes: notes.trim() || undefined,
        approvedAmountHalalas: response === 'partial' ? approvedHalalas : undefined,
      })
      onRefreshed()
    } catch (cause) {
      onError(cause)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-1.5 border border-border bg-inset p-2.5">
      <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
        {t('Insurer response')}
      </span>
      <Select
        value={response}
        disabled={busy || !mayDecide}
        onChange={(e) => setResponse(e.target.value as 'approved' | 'rejected' | 'partial')}
        aria-label={t('Insurer response')}
        className="h-9 w-full bg-card px-2.5 text-sm"
      >
        <option value="approved">{t('approved')}</option>
        <option value="rejected">{t('rejected')}</option>
        <option value="partial">{t('Partial')}</option>
      </Select>
      {response === 'partial' ? (
        <div className="flex flex-col gap-1">
          <label
            htmlFor={`supp-amount-${String(supplement._id ?? '')}`}
            className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted"
          >
            {t('Approved amount (SAR)')}
          </label>
          <Input
            id={`supp-amount-${String(supplement._id ?? '')}`}
            inputSize="sm"
            inputMode="decimal"
            dir="ltr"
            value={amount}
            invalid={!partialValid}
            disabled={busy}
            onChange={(e) => setAmount(e.target.value)}
          />
          {!partialValid ? (
            <span className="text-[11px] text-salis-orange">
              {t('Enter an amount between 0 and the claimed figure.')}
            </span>
          ) : null}
        </div>
      ) : null}
      <Textarea
        rows={2}
        value={notes}
        disabled={busy}
        onChange={(e) => setNotes(e.target.value)}
        placeholder={t('Response notes (optional)')}
        aria-label={t('Response notes')}
      />
      <div className="flex justify-end">
        <Button
          size="sm"
          disabled={busy || !mayDecide || (response === 'partial' && !partialValid)}
          title={mayDecide ? undefined : t(INSURANCE_ROLE_DENIAL.respondToSupplements)}
          onClick={() => void respond()}
        >
          <Icon name="Check" size={13} />
          {t(busy ? 'Saving...' : 'Respond')}
        </Button>
      </div>
    </div>
  )
}

export function AuthorizeRepairForm({
  claimRef,
  onRefreshed,
  onError,
}: {
  claimRef: string
  onRefreshed: () => void
  onError: (cause: unknown) => void
}) {
  const { t } = usePreferences()
  const { role } = useSession()
  const [amount, setAmount] = useState('')
  const [scope, setScope] = useState('')
  const [repairer, setRepairer] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)

  const authorizedHalalas = Math.round(parseSar(amount) * 100)
  const amountValid = authorizedHalalas > 0
  const scopeValid = scope.trim().length > 0
  const mayAuthorize = canApprove(role, authorizedHalalas / 100, 'insurance')

  async function authorize() {
    if (!amountValid || !scopeValid || !mayAuthorize) return
    setBusy(true)
    try {
      await lifecycle.authorize(claimRef, {
        claimId: claimRef,
        authorizedHalalas,
        scopeSummary: scope.trim(),
        authorizedRepairer: repairer.trim() || undefined,
        notes: notes.trim() || undefined,
      })
      onRefreshed()
    } catch (cause) {
      onError(cause)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 border border-salis-blue/[.28] bg-salis-blue/[.06] p-2.5">
      <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
        {t('Authorize repair')}
      </span>
      <p className="text-[11px] text-muted">
        {t('A repair authorization commits the insurer’s money up to the authorized figure.')}
      </p>
      <div className="flex flex-col gap-1">
        <label
          htmlFor="auth-amount"
          className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted"
        >
          {t('Authorized amount (SAR)')}
        </label>
        <Input
          id="auth-amount"
          inputSize="sm"
          inputMode="decimal"
          dir="ltr"
          value={amount}
          invalid={amount !== '' && !amountValid}
          disabled={busy}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.00"
        />
        {amount !== '' && !amountValid ? (
          <span className="text-[11px] text-salis-orange">{t('Enter an amount above zero.')}</span>
        ) : null}
      </div>
      <div className="flex flex-col gap-1">
        <label
          htmlFor="auth-scope"
          className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted"
        >
          {t('Scope')}
        </label>
        <Textarea
          id="auth-scope"
          rows={2}
          value={scope}
          disabled={busy}
          onChange={(e) => setScope(e.target.value)}
          placeholder={t('What the permit covers')}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label
          htmlFor="auth-repairer"
          className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted"
        >
          {t('Repairer')}
        </label>
        <Input
          id="auth-repairer"
          inputSize="sm"
          value={repairer}
          disabled={busy}
          onChange={(e) => setRepairer(e.target.value)}
          placeholder={t('Optional authorized repairer')}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label
          htmlFor="auth-notes"
          className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted"
        >
          {t('Notes')}
        </label>
        <Textarea
          id="auth-notes"
          rows={2}
          value={notes}
          disabled={busy}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <div className="flex justify-end">
        <Button
          size="sm"
          disabled={busy || !amountValid || !scopeValid || !mayAuthorize}
          title={
            mayAuthorize
              ? undefined
              : t(
                  can('insurance', 'a', role)
                    ? 'Above your approval ceiling, or your role cannot approve'
                    : INSURANCE_ROLE_DENIAL.authorizeRepairs,
                )
          }
          onClick={() => void authorize()}
        >
          <Icon name="FilePlus" size={13} />
          {t(busy ? 'Saving...' : 'Authorize repair')}
        </Button>
      </div>
    </div>
  )
}

export function RequestSupplementForm({
  claimRef,
  authorizationId,
  onRefreshed,
  onError,
}: {
  claimRef: string
  authorizationId?: string
  onRefreshed: () => void
  onError: (cause: unknown) => void
}) {
  const { t } = usePreferences()
  const { role } = useSession()
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)

  const amountHalalas = Math.round(parseSar(amount) * 100)
  const amountValid = amountHalalas > 0
  const descriptionValid = description.trim().length > 0
  const mayCreate = can('insurance', 'c', role)

  async function request() {
    if (!amountValid || !descriptionValid || !mayCreate) return
    setBusy(true)
    try {
      await lifecycle.requestSupplement(claimRef, {
        claimId: claimRef,
        description: description.trim(),
        amountHalalas,
        authorizationId,
      })
      onRefreshed()
    } catch (cause) {
      onError(cause)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 border border-border bg-inset p-2.5">
      <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
        {t('Request a supplement')}
      </span>
      <div className="flex flex-col gap-1">
        <label
          htmlFor="supp-new-amount"
          className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted"
        >
          {t('Supplement amount (SAR)')}
        </label>
        <Input
          id="supp-new-amount"
          inputSize="sm"
          inputMode="decimal"
          dir="ltr"
          value={amount}
          invalid={amount !== '' && !amountValid}
          disabled={busy}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.00"
        />
      </div>
      <div className="flex flex-col gap-1">
        <label
          htmlFor="supp-new-desc"
          className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted"
        >
          {t('Description')}
        </label>
        <Textarea
          id="supp-new-desc"
          rows={2}
          value={description}
          disabled={busy}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('Why more cover is needed')}
        />
      </div>
      <div className="flex justify-end">
        <Button
          size="sm"
          disabled={busy || !amountValid || !descriptionValid || !mayCreate}
          title={mayCreate ? undefined : t(INSURANCE_ROLE_DENIAL.requestSupplements)}
          onClick={() => void request()}
        >
          <Icon name="Plus" size={13} />
          {t(busy ? 'Saving...' : 'Request supplement')}
        </Button>
      </div>
    </div>
  )
}
