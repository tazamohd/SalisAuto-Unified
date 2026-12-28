import { useState } from 'react'
import { DATE_TIME, formatDate } from '@/lib/format'
import { useSearchParams } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { MonoId } from '@/components/ui/MonoId'
import { Button } from '@/components/ui/Button'
import { ACTION_BAR_CLEARANCE, BottomActionBar } from '@/components/shell/BottomActionBar'
import { MaybeHiddenMoney, Money, SummaryRow } from '@/components/ui/Money'
import { Tabs, Tab, TabList, TabPanel } from '@/components/ui/Tabs'
import { SignaturePad } from '@/components/ui/SignaturePad'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useEntity, type RowOf } from '@/data/useCollection'
import { useQuery } from '@tanstack/react-query'
import { estimateOtp, RepositoryError } from '@/data/repository'
import { bilingualReason } from '@/lib/refusal-text'
import { codeVerdictText } from '@/lib/code-verdict'
import { signingApi } from '@/lib/customerSigning'
import { serverMessage } from './delivery-api'
import { Header, MissingEstimateLink } from './CustomerApprovalFrame'
import { PasskeySigner, PinSigner, SigningMethodPicker, type SigningMethod } from './PasskeyPinSigner'
import { SendApprovalLinkCard } from './SendApprovalLinkCard'
import { SignatureRecord, type SignatureFields } from './SignatureRecord'
import { SignOnBehalfAction } from './SignOnBehalfDialog'
import {
  fetchEstimateLines,
  isExternalDependency,
  transitionFailureMessage,
  type EstimateLineRow,
} from './api'

/** The live estimate row carries the VAT split and the expiry date the
 *  server now exposes (F-029, and `validUntil` wired for this screen); the
 *  fixture row carries only the pre-formatted `amount`, so every added
 *  field is optional and the totals fall back to the grand total alone —
 *  the same degradation `EstimateDetail` uses for the same record. */
type Estimate = RowOf<'estimates'> & SignatureFields & {
  _id?: string
  totalHalalas?: number
  subtotalHalalas?: number
  taxHalalas?: number
  discountHalalas?: number
  validUntil?: string | null
  customerId?: string | null
  customerSignedAt?: string | null
  customerSignatureChannel?: string | null
}

/** The revision and total the customer agrees to when they sign. */
interface ShownEstimate {
  version: number
  totalHalalas: number
}

/** The signing ceremony's state. `unavailable` is the honest §40 state: SMS is
 *  an external dependency and `request-approval-otp` refuses with a 503 until a
 *  provider is configured — the screen says so rather than reporting a code as
 *  sent that was not. `rejected` carries the server's verdict token
 *  (`wrong_code` / `expired` / `exhausted` / `no_challenge`), which is turned
 *  into copy by `codeVerdictText` — the raw token never reaches the page.
 *
 *  A verified code on its own signs nothing (DF-007): `codeVerified` holds the
 *  proven challenge while the customer captures a signature, and only the
 *  Approve press (`POST /estimates/:id/customer-sign`) moves the ceremony to
 *  `signed`. */
type OtpState =
  | { kind: 'idle' }
  | { kind: 'requesting' }
  | { kind: 'sent'; destination: string }
  | { kind: 'verifying' }
  | { kind: 'codeVerified'; challengeId: string }
  | { kind: 'signing'; challengeId: string }
  | { kind: 'signed' }
  | { kind: 'rejected'; reason?: string; attemptsLeft?: number }
  | { kind: 'unavailable'; message: string }
  | { kind: 'error'; message: string }

/** The server's verify body is `z.string().min(4).max(12)`; a shorter code
 *  cannot be right and would only spend an attempt. */
const MIN_CODE_LENGTH = 4

/** Customer approval — the work the customer reviews before authorising it.
 *
 *  Given `?estimate=<id or code>`, this reads the exact estimate an advisor
 *  raised — `GET /estimates/:id` directly (not a search over a paginated
 *  list, which a specific id might not be on), its real line items
 *  (`GET /estimates/:id/lines`) and its real server-computed subtotal/VAT/
 *  total (never re-derived here — §5b). It also reads the expiry
 *  (`validUntil`) and whether it has already been decided, and refuses the
 *  one-time-code step on either rather than taking a signature that would
 *  settle nothing.
 *
 *  The one-time-code e-signature (`POST /estimates/:id/request-approval-otp`
 *  / `/verify-approval-otp`, DF-007) waits for the estimate to load. A
 *  signature covers the version and total on screen when the code was asked
 *  for: both are sent with it, and the server refuses it once the estimate has
 *  moved on, so nobody's name lands on a price they did not see. The panel and
 *  the summary say so when the details could not be read.
 *
 *  The verdicts come back as the server words them: a wrong code (401) keeps
 *  the code input with the attempts left, and a dead challenge (410 —
 *  expired, exhausted, none pending) offers a new code. A build with no API
 *  (`estimateOtp === null`) shows the step disabled with an explicit
 *  "no API configured" note and makes no request — it never pretends to sign.
 *
 *  A link with no estimate behind it — no `?estimate=` at all, or an id the
 *  server does not recognise — renders one missing-link state and stops
 *  (SAL-12). It used to fill the gap with the design bundle's generic
 *  recommended-work lines, so a customer who opened a link with no estimate
 *  was shown somebody else's fixture work next to a note admitting no total
 *  could be shown. There is no work to approve without an estimate, so there
 *  is nothing to show: no customer, no vehicle, no lines, no totals and no
 *  approval controls.
 *
 *  The one-time code is **not** offered for an id the server has already said
 *  does not exist: that is the difference between "the details did not load"
 *  (a stale cache, a slow network — the step is shown, disabled, until they
 *  do) and "there is no such estimate" (nothing to sign). */
export function CustomerApproval() {
  const { t, rtl, language } = usePreferences()
  const { can, role } = useSession()
  const isMobile = useIsMobile()
  const [params] = useSearchParams()
  const estimateId = params.get('estimate') ?? undefined

  const estimateQuery = useEntity('estimates', estimateId)
  const estimate = estimateQuery.data as Estimate | undefined
  /* Whose phone an approval link goes to. A role that may not read customers
   * gets no digits, and the link still sends. */
  const customerQuery = useEntity('customers', estimate?.customerId ?? undefined)
  const ref = estimate?._id ?? estimate?.id

  /* The estimate's reference, as the customer reads it out to an advisor — the
   * `id` of the record that loaded, whichever estimate the link named. A link
   * may carry the record's ULID instead (the portal's approvals list sends
   * that), so the reference is read from the record, never echoed from the
   * URL. Until the record arrives, and if its details fail to arrive, the id
   * the link carried stands in.
   * Both layouts draw this one value, so the phone cannot drift from the wide
   * screen again. */
  const reference = estimate?.id ?? estimateId

  /* The server's own verdict on the id the link carried: "no such estimate"
   * is final, and the link has nothing behind it. Any other failure (a
   * network failure, a 500) is not: the estimate may exist, so the step below
   * is shown, disabled until it loads. */
  const unknownEstimate =
    estimateQuery.isError && estimateQuery.error?.code === 'not_found'

  const lines = useQuery<{ rows: EstimateLineRow[] }, RepositoryError>({
    queryKey: ['estimate-lines', ref],
    queryFn: () => fetchEstimateLines(ref as string),
    enabled: Boolean(ref),
    retry: false,
  })

  /* Shop approval (`status === 'approved'`) and customer signature
   * (`customerSignedAt`) are separate states: the shop may authorize the spend
   * before the customer has signed, and OTP signing must stay open until
   * `customerSignedAt` is recorded (unless the estimate is rejected or expired). */
  const shopApproved = estimate?.status === 'approved'
  const rejected = estimate?.status === 'rejected'
  const customerSigned = Boolean(estimate?.customerSignedAt)
  const expired = Boolean(
    estimate?.status === 'expired' ||
    (estimate?.validUntil && new Date(estimate.validUntil).getTime() < Date.now()),
  )

  /* The id to sign against: the estimate's own id once resolved, else the id
   * the link carried — the OTP endpoints take either (ULID or code) and
   * resolve it server-side themselves. */
  const otpTarget = ref ?? estimateId
  const signable = !rejected && !expired && !customerSigned
  const otpReady = Boolean(estimateOtp) && Boolean(otpTarget) && signable
  /* What the customer has in front of them, which is what they sign. */
  const onScreen: ShownEstimate | null =
    estimate?._version !== undefined && estimate.totalHalalas !== undefined
      ? { version: estimate._version, totalHalalas: estimate.totalHalalas }
      : null
  /* A signed-in customer may sign with a passkey or PIN as well as a code. The
   * public approval link is a different screen (`EstimateApproval`) and offers
   * the code only, which is what the server accepts there. */
  const [method, setMethod] = useState<SigningMethod>('otp')
  const altMethods = role === 'customer' && signingApi !== null
  const [otp, setOtp] = useState<OtpState>({ kind: 'idle' })
  const [code, setCode] = useState('')
  /* The challenge the code answers. The server binds each approval code to
   * this estimate and returns its id; verification must name it (DEF-004).
   * Held only for as long as that challenge can still be answered. */
  const [challengeId, setChallengeId] = useState<string | null>(null)
  /* The version and total on screen when the code was asked for. Kept from
   * then rather than read at the end, so a price that changes underneath the
   * ceremony is refused instead of being signed by someone mid-signature. */
  const [shown, setShown] = useState<ShownEstimate | null>(null)
  /* The signature the customer captures once the code is verified — the two
   * surfaces the approval-link page takes: drawn on the pad, or typed with a
   * consent tick. The sign sends it with the proven challenge. */
  const [signatureMode, setSignatureMode] = useState<'drawn' | 'typed'>('drawn')
  const [drawnPath, setDrawnPath] = useState('')
  const [typedName, setTypedName] = useState('')
  const [typedConsent, setTypedConsent] = useState(false)

  /** The server's reason in the reader's language when it sent both. */
  function refusalMessage(cause: unknown): string {
    return serverMessage(cause, language, transitionFailureMessage(cause, t('Something went wrong.')))
  }

  /** Why no code can be sent. The server's plain English names environment
   *  variables, for the log and not for this screen, so only a reason it wrote
   *  for people — in both languages — is shown. */
  function unavailableMessage(cause: unknown): string {
    return (
      bilingualReason(cause, rtl) ??
      (role === 'customer'
        ? t('Codes cannot be sent by text message right now. Ask the workshop to take your answer by phone or in person.')
        : t("Codes cannot be sent by text message right now. Take the customer's answer in person or by phone, then use “Sign on the customer's behalf”."))
    )
  }

  async function requestCode() {
    if (!estimateOtp || !otpTarget || !onScreen) return
    setOtp({ kind: 'requesting' })
    setChallengeId(null)
    setShown(onScreen)
    /* Each code starts a fresh ceremony: a signature drawn or typed for an
     * earlier one is not carried into it. */
    setCode('')
    setDrawnPath('')
    setTypedName('')
    setTypedConsent(false)
    try {
      const res = await estimateOtp.request(otpTarget)
      setChallengeId(res.challengeId)
      setOtp({ kind: 'sent', destination: res.destination })
    } catch (cause) {
      if (isExternalDependency(cause)) {
        setOtp({ kind: 'unavailable', message: unavailableMessage(cause) })
      } else {
        setOtp({ kind: 'error', message: refusalMessage(cause) })
      }
    }
  }

  async function verifyCode() {
    if (!estimateOtp || !otpTarget || !challengeId) return
    setOtp({ kind: 'verifying' })
    try {
      const res = await estimateOtp.verify(otpTarget, challengeId, code)
      if (res.verified) {
        /* The code is proven, and that is all: nothing is signed yet. The
         * challenge is carried into the signature step, which sends it back
         * with the captured signature. */
        setOtp({ kind: 'codeVerified', challengeId: res.challengeId ?? challengeId })
      } else {
        /* Only a wrong code leaves the challenge answerable; every other
         * reason asks for a new code (see `codeVerdictText`). */
        if (res.reason !== 'wrong_code') setChallengeId(null)
        setOtp({ kind: 'rejected', reason: res.reason, attemptsLeft: res.attemptsLeft })
      }
    } catch (cause) {
      if (isExternalDependency(cause)) {
        setOtp({ kind: 'unavailable', message: unavailableMessage(cause) })
      } else {
        setOtp({ kind: 'error', message: refusalMessage(cause) })
      }
    }
  }

  /** Whether the captured signature is enough to send: a drawn path, or a
   *  typed name with the consent tick — the contract refuses anything less. */
  const signatureReady =
    signatureMode === 'drawn' ? drawnPath.length > 0 : typedName.trim().length > 0 && typedConsent

  async function signEstimate() {
    if (!estimateOtp || !otpTarget || otp.kind !== 'codeVerified' || !signatureReady || !shown) return
    const proven = otp.challengeId
    setOtp({ kind: 'signing', challengeId: proven })
    try {
      await estimateOtp.sign(otpTarget, {
        challengeId: proven,
        ...shown,
        signatureShape: signatureMode,
        ...(signatureMode === 'drawn' ? { signatureSvgPath: drawnPath } : {}),
        ...(signatureMode === 'typed' ? { fullName: typedName.trim(), consent: typedConsent } : {}),
      })
      setChallengeId(null)
      setOtp({ kind: 'signed' })
      /* The signature just landed on the estimate row (customerSignedAt);
       * refetch so this screen shows it without a reload. */
      void estimateQuery.refetch()
    } catch (cause) {
      const error = cause as RepositoryError
      if (error?.code === 'conflict') {
        /* This code already signed the estimate — the signature is on the
         * record, so show it as such. */
        setChallengeId(null)
        setOtp({ kind: 'signed' })
        void estimateQuery.refetch()
      } else if (error?.code === 'version_conflict') {
        /* Repriced or revised since the code was asked for. Nothing was
         * signed; the new figures are read before anything is said, so the
         * total the message points at is the one on screen. */
        setChallengeId(null)
        await estimateQuery.refetch()
        setOtp({
          kind: 'error',
          message: t('This estimate changed while you were signing. Check the new total, then send a new code.'),
        })
      } else if (isExternalDependency(cause)) {
        setOtp({ kind: 'unavailable', message: unavailableMessage(cause) })
      } else {
        /* A proof that no longer counts (the challenge expired between code
         * and signature) comes back 400: ask for a fresh code rather than
         * leaving a dead Approve button. */
        setChallengeId(null)
        setOtp({ kind: 'error', message: refusalMessage(cause) })
      }
    }
  }

  /* ── no estimate behind the link: one missing-link state, and nothing else ─
   *
   *  Either the link never carried an estimate, or it named one the server
   *  does not have. Both are the same situation for the customer — there is
   *  nothing here to approve — so both get the same answer and the same
   *  recovery, and neither gets a line of work that was never theirs. */
  if (!estimateId || unknownEstimate) {
    return <MissingEstimateLink id={estimateId} />
  }

  /* ── an estimate link: the real record, wherever it could be resolved ───── */
  const lineRows = lines.data?.rows ?? []
  /* The screen's one primary action lives in the fixed bottom bar (design):
   * ask for the code, then verify it. Both act on the same OTP state above. */
  const answering =
    otp.kind === 'sent' || otp.kind === 'verifying' || (otp.kind === 'rejected' && otp.reason === 'wrong_code')
  const showBar = otpReady && otp.kind !== 'signed' && method === 'otp'

  /* ── the shared panels ───────────────────────────────────────────────────
   *
   * The summary, the approval step, the expiry notice and the one primary
   * action are the same on both layouts — only the frame around them and the
   * way the lines are listed change. */
  const expiredNotice = expired ? (
    <div
      role="note"
      className="flex items-start gap-2.5 rounded-lg border border-orange-tint-border bg-orange-tint p-3"
    >
      <Icon name="Clock" size={16} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" />
      <div className="min-w-0">
        <p className="text-xs font-bold text-salis-orange-ink">{t('This estimate has expired')}</p>
        <p className="mt-0.5 text-xs text-body">
          {estimate?.validUntil ? (
            <>
              {t('It was valid until')}{' '}
              <span>{formatDate(estimate.validUntil, language)}</span>.{' '}
            </>
          ) : null}
          {t('Ask your advisor for a current estimate before approving.')}
        </p>
      </div>
    </div>
  ) : null

  /* Summary — the real total, computed server-side, when it loaded. */
  const summaryCard = (
    <Card className="p-4">
      <p className="mb-3 font-display text-sm font-bold text-heading">{t('Summary')}</p>
      {estimate ? (
        <div className="flex flex-col gap-2">
          {estimate.subtotalHalalas != null ? (
            <>
              <SummaryRow label={t('Subtotal')} halalas={estimate.subtotalHalalas} muted />
              {estimate.discountHalalas ? (
                <SummaryRow label={t('Discount')} halalas={-estimate.discountHalalas} muted />
              ) : null}
              <SummaryRow label={t('VAT')} halalas={estimate.taxHalalas ?? 0} muted />
            </>
          ) : null}
          <div className="flex items-baseline justify-between border-t border-border pt-2 text-[15px] font-bold text-heading first:border-t-0 first:pt-0">
            <span>{t('Total due')}</span>
            <MaybeHiddenMoney halalas={estimate.totalHalalas} amount={estimate.amount} className="text-[17px] font-bold" />
          </div>
          {estimate.validUntil && !expired ? (
            <p className="mt-1 text-xs text-muted">
              {t('Valid until')}{' '}
              <span>{formatDate(estimate.validUntil, language)}</span>
            </p>
          ) : null}
        </div>
      ) : (
        <p className="rounded-lg bg-inset p-3 text-xs leading-relaxed text-muted">
          {t(
            "This estimate's details could not be loaded, so no total is shown here. The subtotal, VAT and total due are computed by the estimate the server issues — never in the browser."
          )}
        </p>
      )}
    </Card>
  )

  /* Approval — the live OTP e-signature against this exact estimate. Shop
   * approval (`status === 'approved'`) and customer signature
   * (`customerSignedAt`) are shown and gated separately so a shop-approved,
   * unsigned estimate still offers OTP signing rather than claiming the
   * customer already signed. */
  const approvalCard = (
    <Card className="p-4">
      <p className="mb-1 font-display text-[13.5px] font-bold text-heading">{t('Authorise the work')}</p>

      {estimate && !rejected ? (
        <ul className="m-0 mb-3 flex list-none flex-col gap-2 border-0 border-b border-solid border-border p-0 pb-3 pt-1">
          <li className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-heading">{t('Shop approval')}</span>
            {shopApproved ? (
              <StatusChip tone="done" icon={<Icon name="Check" size={12} />}>{t('Approved')}</StatusChip>
            ) : (
              <StatusChip tone="attention" icon={<Icon name="Clock" size={12} />}>{t('Waiting')}</StatusChip>
            )}
          </li>
          <li className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-heading">{t('Customer signature')}</span>
            {customerSigned || otp.kind === 'signed' ? (
              <StatusChip tone="done" icon={<Icon name="Check" size={12} />}>
                {t('Signed')}
                {estimate.customerSignedAt ? (
                  <>
                    {' · '}
                    <span dir="ltr">{formatDate(estimate.customerSignedAt, language, DATE_TIME)}</span>
                  </>
                ) : null}
              </StatusChip>
            ) : (
              <StatusChip tone="attention" icon={<Icon name="Clock" size={12} />}>{t('Waiting')}</StatusChip>
            )}
          </li>
        </ul>
      ) : null}

      {rejected ? (
        <div className="mt-2 flex items-center gap-2 rounded-lg bg-orange-tint p-2.5 text-xs font-semibold text-orange-ink">
          <Icon name="XCircle" size={14} className="flex-shrink-0" />
          <span>{t('This estimate has already been declined.')}</span>
        </div>
      ) : otp.kind === 'signed' ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 rounded-lg bg-blue-tint p-2.5 text-xs font-semibold text-blue-ink">
            <Icon name="CheckCircle" size={14} className="flex-shrink-0" />
            <span>{t('Signed and authorised')}</span>
          </div>
          <p className="m-0 text-xs leading-relaxed text-muted">
            {shopApproved
              ? t('Approved and signed. The job card moves to repair.')
              : t('Repair starts once the shop has approved the estimate and the customer has signed it.')}
          </p>
          <SignatureRecord estimate={estimate ?? {}} className="flex flex-col gap-1 text-xs" />
        </div>
      ) : customerSigned ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 rounded-lg bg-blue-tint p-2.5 text-xs font-semibold text-blue-ink">
            <Icon name="CheckCircle" size={14} className="flex-shrink-0" />
            <span>{t('This estimate has already been signed by the customer.')}</span>
          </div>
          <SignatureRecord estimate={estimate ?? {}} className="flex flex-col gap-1 text-xs" />
          <p className="m-0 text-xs leading-relaxed text-muted">
            {shopApproved
              ? t('Approved and signed. The job card moves to repair.')
              : t('Repair starts once the shop has approved the estimate and the customer has signed it.')}
          </p>
        </div>
      ) : expired ? (
        <p className="text-xs leading-relaxed text-muted">
          {t('An expired estimate cannot be signed. Ask your advisor for a current one.')}
        </p>
      ) : otp.kind === 'codeVerified' || otp.kind === 'signing' ? (
        /* The code is proven; now the signature itself (DF-007). The same two
         * surfaces the approval-link page takes: drawn on the pad, or typed
         * with a consent tick. Approve sends both facts together. */
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2 rounded-lg bg-blue-tint p-2.5 text-xs font-semibold text-blue-ink">
            <Icon name="CheckCircle" size={14} className="flex-shrink-0" />
            <span>{t('Code confirmed. Add your signature, then approve.')}</span>
          </div>
          <Tabs
            value={signatureMode}
            onChange={(value) => setSignatureMode(value as 'drawn' | 'typed')}
            variant="pill"
            className="mb-1"
          >
            <TabList>
              <Tab id="drawn">{t('Draw')}</Tab>
              <Tab id="typed">{t('Type')}</Tab>
            </TabList>
            <TabPanel id="drawn">
              <SignaturePad onChange={setDrawnPath} hint={t('Sign here')} />
            </TabPanel>
            <TabPanel id="typed">
              <div className="flex flex-col gap-3 rounded-xl border border-border-strong bg-inset p-4">
                <Input
                  value={typedName}
                  onChange={(event) => setTypedName(event.target.value)}
                  placeholder={t('Type your full name')}
                  inputSize="md"
                  aria-label={t('Full name')}
                />
                <label className="flex items-start gap-2 text-xs text-body">
                  <input
                    type="checkbox"
                    checked={typedConsent}
                    onChange={(event) => setTypedConsent(event.target.checked)}
                    className="mt-0.5 h-4 w-4 cursor-pointer rounded-sm border-border-strong accent-salis-blue"
                  />
                  <span>{t('I confirm my typed name is my legally binding signature.')}</span>
                </label>
                {typedName.trim() ? (
                  <p
                    className="m-0 rounded-lg bg-card p-3 text-[26px] text-salis-blue"
                    style={{ fontFamily: "'Brush Script MT', cursive" }}
                  >
                    {typedName}
                  </p>
                ) : null}
              </div>
            </TabPanel>
          </Tabs>
        </div>
      ) : otpReady ? (
        <div className="flex flex-col gap-2.5">
          {shopApproved ? (
            <p className="m-0 rounded-lg border border-blue-tint-border bg-blue-tint p-2.5 text-xs text-blue-ink">
              {t('Shop approval is recorded. The customer signature is still required.')}
            </p>
          ) : null}

          {altMethods ? <SigningMethodPicker method={method} onChange={setMethod} /> : null}

          {altMethods && method === 'passkey' && otpTarget ? (
            <PasskeySigner
              estimateId={otpTarget}
              totalHalalas={estimate?.totalHalalas}
              version={estimate?._version}
              onSigned={() => void estimateQuery.refetch()}
            />
          ) : altMethods && method === 'pin' && otpTarget ? (
            <PinSigner
              estimateId={otpTarget}
              totalHalalas={estimate?.totalHalalas}
              version={estimate?._version}
              onSigned={() => void estimateQuery.refetch()}
            />
          ) : (
            <>
              <p className="text-xs leading-relaxed text-muted">
                {t('Enter the one-time code we send you to sign off this estimate.')}
              </p>

              {otp.kind === 'sent' ||
              otp.kind === 'verifying' ||
              (otp.kind === 'rejected' && otp.reason === 'wrong_code') ? (
                <>
                  {otp.kind === 'sent' ? (
                    <p className="text-xs text-muted">
                      {t('Code sent to')} <span dir="ltr">{otp.destination}</span>
                    </p>
                  ) : null}
                  <Input
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    inputMode="numeric"
                    aria-label={t('One-time code')}
                    placeholder={t('One-time code')}
                    inputSize="sm"
                    className="font-mono"
                    dir="ltr"
                  />
                </>
              ) : null}

              {otp.kind === 'rejected' ? (
                <p role="alert" className="text-xs text-salis-orange-ink">
                  {codeVerdictText(otp, t)}
                </p>
              ) : null}

              {otp.kind === 'unavailable' ? (
                <div
                  role="note"
                  className="flex items-start gap-2.5 rounded-lg border border-orange-tint-border bg-orange-tint p-2.5"
                >
                  <Icon name="MessageSquare" size={14} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-salis-orange-ink">{t('SMS not connected')}</p>
                    <p className="mt-0.5 text-xs text-body">{otp.message}</p>
                  </div>
                </div>
              ) : null}

              {!onScreen && !estimateQuery.isLoading ? (
                <p role="note" className="m-0 text-xs text-muted">
                  {t('The estimate has not loaded, so it cannot be signed yet.')}
                </p>
              ) : null}

              {otp.kind === 'error' ? (
                <p role="alert" className="text-xs text-salis-orange-ink">{otp.message}</p>
              ) : null}
            </>
          )}
        </div>
      ) : !estimateOtp ? (
        /* No API in this build: the step is shown, disabled, with the
         * reason — never a button that pretends to send a code. */
        <div className="flex flex-col gap-2.5">
          {shopApproved ? (
            <p className="m-0 rounded-lg border border-blue-tint-border bg-blue-tint p-2.5 text-xs text-blue-ink">
              {t('Shop approval is recorded. Customer signature by one-time code is still required.')}
            </p>
          ) : null}
          <Button size="sm" disabled>
            <Icon name="Smartphone" size={13} />
            {t('Send one-time code')}
          </Button>
          <p role="note" className="text-xs leading-relaxed text-muted">
            {t(
              'This build has no API configured, so no one-time code can be sent and nothing can be signed. Set VITE_API_URL to sign for real.'
            )}
          </p>
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-muted">
          {t(
            'Approving requires a one-time code and a captured e-signature. That step is not connected in this build.'
          )}
        </p>
      )}

      {estimate ? (
        <div className="mt-3 flex flex-col">
          <SignOnBehalfAction estimate={estimate} onSigned={() => void estimateQuery.refetch()} />
        </div>
      ) : null}
    </Card>
  )

  /* Staff with `estimates:e` can send a secure approval link alongside the
   * in-person OTP flow so the customer verifies OTP and signs on their own
   * device. The link-issue endpoint refuses already-approved or rejected
   * estimates, and no link is offered once the estimate is expired or signed. */
  const sendLinkCard =
    can('estimates', 'e') &&
    !shopApproved &&
    !rejected &&
    !expired &&
    !customerSigned &&
    otp.kind !== 'signed' ? (
      <SendApprovalLinkCard
        key={estimateId}
        targetId={otpTarget}
        loadingEstimate={estimateQuery.isLoading}
        draft={estimate?.status === 'draft'}
        customerPhone={customerQuery.data?.phone}
        onIssued={estimate?.status === 'draft' ? () => void estimateQuery.refetch() : undefined}
      />
    ) : null

  /* The screen's one primary action, one per step of the ceremony: ask for
   * the code, verify it, then approve with the captured signature. */
  const primaryAction = otp.kind === 'codeVerified' || otp.kind === 'signing' ? (
    <Button
      variant="primary"
      size="lg"
      className="flex-1"
      onClick={() => void signEstimate()}
      disabled={otp.kind === 'signing' || !signatureReady}
    >
      <Icon name="PenTool" size={18} />
      {t(otp.kind === 'signing' ? 'Signing...' : 'Approve and sign')}
    </Button>
  ) : answering ? (
    <Button
      variant="primary"
      size="lg"
      className="flex-1"
      onClick={() => void verifyCode()}
      disabled={otp.kind === 'verifying' || code.trim().length < MIN_CODE_LENGTH}
    >
      <Icon name="Check" size={18} />
      {t(otp.kind === 'verifying' ? 'Verifying...' : 'Verify code')}
    </Button>
  ) : (
    <Button
      variant="primary"
      size="lg"
      className="flex-1"
      onClick={() => void requestCode()}
      disabled={otp.kind === 'requesting' || !onScreen}
    >
      <Icon name="Smartphone" size={18} />
      {t(otp.kind === 'requesting' ? 'Sending...' : 'Send one-time code')}
    </Button>
  )

  /* ── the phone composition ───────────────────────────────────────────────
   *
   * The shell's app bar is the top of the viewport on a phone, so this screen
   * hands its title to that bar and keeps one visible heading of its own.
   * The line items become a stack of cards — a wide list is a wide list at
   * any width — the summary and the approval step follow, and the primary
   * action moves into the fixed action bar at the foot. */
  if (isMobile) {
    return (
      <PhoneBoard
        title="Estimate Approval"
        /* The reference sits directly under the heading. The phone composition
         * has no "What we found" block to carry it — the line items are a stack
         * of cards — and the customer · vehicle line in `Header` truncates at
         * this width, at its start in Arabic, so a reference appended there is
         * the part that would be cut off. `MonoId` pins it LTR, so an Arabic
         * page cannot reorder its segments. The label is read out, not drawn: a
         * monospaced code under the heading names itself. */
        subtitle={
          <>
            <span className="sr-only">{t('Reference')}</span>
            <MonoId id={reference ?? ''} />
          </>
        }
        actionBar={showBar ? primaryAction : undefined}
      >
        <Header estimate={estimate} />
        {expiredNotice}

        {/* The estimate's status, beside the block the wide layout titles its
         * lines with. The reference is not repeated here: it is drawn once,
         * under the heading above. */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="m-0 font-display text-[15px] font-bold text-heading">{t('What we found')}</h2>
            <p className="mt-1 text-xs text-muted">
              {t('The work your advisor recommends, with the reason for each.')}
            </p>
          </div>
          {estimate ? (
            <StatusChip tone={toneOf(estimate.status)}>
              {shopApproved ? t('Shop approved') : t(estimate.status)}
            </StatusChip>
          ) : null}
        </div>

        {estimateQuery.isLoading ? (
          <div className="p-4">
            <Loading inline label="Loading your estimate..." />
          </div>
        ) : !estimate ? (
          <Card className="p-6">
            <EmptyState
              icon="ReceiptText"
              title={t('Estimate details are not available here')}
              description={
                estimateQuery.error?.message ||
                t(
                  'The line items and total for this estimate could not be loaded. Reload the page before signing.'
                )
              }
            />
          </Card>
        ) : lines.isLoading ? (
          <div className="p-4">
            <Loading inline label="Loading line items..." />
          </div>
        ) : lines.isError && estimateOtp ? (
          /* With a server configured, a failed read is a failure, not the demo build:
           * "connect a live server" would be untrue, and the customer needs a retry.
           * The one-time code below stays live either way. */
          <div className="p-4">
            <ErrorState description={lines.error?.message} onRetry={() => void lines.refetch()} />
          </div>
        ) : lineRows.length ? (
          /* `C07-Approve` in the customer-flow canvas: one card per line, the
           * work on the start side and its price on the end. The board's
           * per-line approve toggles are left out — the server approves or
           * declines the estimate as a whole, behind the one-time code below,
           * so a toggle here would record nothing. */
          <>
            <p className="m-0 text-[13px] leading-5 text-muted">
              {t('Review the work below. Nothing is done until you approve the estimate.')}
            </p>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {lineRows.map((line) => (
                <li key={line.id} className="flex items-start gap-3 rounded-xl border border-border bg-card p-3.5">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-[15px] font-bold text-heading">
                      {rtl ? line.descriptionAr || line.description : line.description}
                    </span>
                    {line.partSku ? (
                      <span className="font-mono text-xs text-muted" dir="ltr">
                        {line.partSku}
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1 self-start rounded-full bg-blue-tint px-2.5 py-0.5 text-[11px] font-semibold text-blue-ink">
                      <Icon name={line.kind === 'labour' ? 'Clock' : 'Package'} size={12} />
                      {t(line.kind === 'labour' ? 'Labour' : 'Part')}
                    </span>
                  </div>
                  <div className="flex flex-shrink-0 flex-col items-end gap-1 text-end">
                    <MaybeHiddenMoney halalas={line.unitPriceHalalas} className="font-mono text-sm font-semibold text-heading" />
                    <span className="text-xs text-muted">
                      {t('Quantity')}{' '}
                      <span dir="ltr" className="font-mono">
                        {line.qty}
                      </span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <Card className="p-6">
            <EmptyState
              icon="ReceiptText"
              title={t('No line items to show')}
              description={
                lines.isError
                  ? t('Line items load from the API. Connect a live server to see them.')
                  : t('This estimate has no line items yet.')
              }
            />
          </Card>
        )}

        {summaryCard}
        {approvalCard}
        {sendLinkCard}
      </PhoneBoard>
    )
  }

  return (
    <div className="mx-auto flex max-w-[1240px] flex-col gap-4">
      {/* A page-level heading was missing entirely — "SALIS AUTO" in `Header`
       * below is the brand mark, not a description of the page, and nothing
       * else named what this screen is. This is the public, customer-facing
       * secure approval link (opened from an SMS/WhatsApp/email link, no
       * account required) — distinct from the advisor-facing internal preview
       * and from the full Customer Portal, which `Header`'s "Secure link"
       * badge exists to say. */}
      <h1 className="sr-only">{t('Estimate Approval')}</h1>
      <Header estimate={estimate} />

      {expiredNotice}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_minmax(290px,330px)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card className="overflow-hidden p-0">
            <div className="flex items-start justify-between gap-3 border-0 border-b border-solid border-border p-3.5">
              <div>
                <p className="font-display text-[15px] font-bold text-heading">{t('What we found')}</p>
                <p className="m-0 mt-0.5"><MonoId id={reference ?? ''} /></p>
                <p className="mt-1 text-xs text-muted">
                  {t('The work your advisor recommends, with the reason for each.')}
                </p>
              </div>
              {estimate ? (
            <StatusChip tone={toneOf(estimate.status)}>
              {shopApproved ? t('Shop approved') : t(estimate.status)}
            </StatusChip>
          ) : null}
            </div>
            {estimateQuery.isLoading ? (
              <div className="p-4">
                <Loading inline label="Loading your estimate..." />
              </div>
            ) : !estimate ? (
              <div className="p-4">
                <EmptyState
                  icon="ReceiptText"
                  title={t('Estimate details are not available here')}
                  description={
                    estimateQuery.error?.message ||
                    t(
                      'The line items and total for this estimate could not be loaded. Reload the page before signing.'
                    )
                  }
                />
              </div>
            ) : lines.isLoading ? (
              <div className="p-4">
                <Loading inline label="Loading line items..." />
              </div>
            ) : lines.isError && estimateOtp ? (
              /* With a server configured, a failed read is a failure, not the demo build:
               * "connect a live server" would be untrue, and the customer needs a retry.
               * The one-time code below stays live either way. */
              <div className="p-4">
                <ErrorState description={lines.error?.message} onRetry={() => void lines.refetch()} />
              </div>
            ) : lineRows.length ? (
              <ul className="m-0 flex list-none flex-col p-0">
                {lineRows.map((line, index) => (
                  <li
                    key={line.id}
                    className={
                      'flex items-start gap-3 p-3.5 ' +
                      (index ? 'border-0 border-t border-solid border-border' : '')
                    }
                  >
                    <span className="mt-0.5 flex flex-shrink-0 rounded-lg bg-blue-tint p-1.5 text-blue-ink">
                      <Icon name={line.kind === 'labour' ? 'Clock' : 'Package'} size={13} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-semibold text-heading">
                        {rtl ? line.descriptionAr || line.description : line.description}
                      </p>
                      {line.partSku ? (
                        <p className="mt-0.5 text-xs text-muted" dir="ltr">
                          {line.partSku}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex-shrink-0 text-end">
                      <p className="text-xs text-muted">
                        {line.qty}
                        {line.unitPriceHalalas === null ? null : (
                          <>
                            {' × '}
                            <Money sar={line.unitPriceHalalas / 100} bare className="text-muted" />
                          </>
                        )}
                      </p>
                      <MaybeHiddenMoney halalas={line.unitPriceHalalas} className="text-xs text-heading" />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-4">
                <EmptyState
                  icon="ReceiptText"
                  title={t('No line items to show')}
                  description={
                    lines.isError
                      ? t('Line items load from the API. Connect a live server to see them.')
                      : t('This estimate has no line items yet.')
                  }
                />
              </div>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-3.5">
          {summaryCard}
          {approvalCard}
          {sendLinkCard}
        </div>
      </div>

      {showBar ? (
        <>
          <div aria-hidden style={{ height: ACTION_BAR_CLEARANCE }} className="desktop:hidden" />
          <BottomActionBar>{primaryAction}</BottomActionBar>
        </>
      ) : null}
    </div>
  )
}
