/** Customer approval — the page the customer lands on from the SMS or email
 *  the advisor sent.
 *
 *  This is a real authorisation screen, not a theatre of working controls:
 *
 *  - The estimate, its lines and its totals come from `GET /public/estimates/
 *    :token` and nothing else. The browser never recomputes a money value.
 *  - Approving needs three things, in order: a verified OTP challenge, a
 *    captured e-signature (drawn OR typed), and a deliberate action — Approve,
 *    Decline, or Request changes. The server checks all three atomically; the
 *    client surfaces the server's own message when any fails.
 *  - The signature surface is the customer's choice. The same evidence row
 *    records whichever the customer used, so the audit trail is honest about
 *    which surface was used.
 *  - When the SMS provider is unconfigured the OTP step renders the honest
 *    §40 "SMS not connected" state — never a fake success. */
import { useState, type ReactNode } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Money } from '@/components/ui/Money'
import { Tabs, Tab, TabList, TabPanel } from '@/components/ui/Tabs'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { SignaturePad } from '@/components/ui/SignaturePad'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  publicEstimateApi,
  RepositoryError,
  type PublicEstimate,
  type PublicQuote,
  type PublicSignInput,
  type PublicSignResult,
} from '@/data/repository'
import { isExternalDependency } from '@/screens/workshop/api'

/** The declined-job reason codes, mirrored from `declinedJobReasonCategory`
 *  (`packages/contract/src/entities/declined-job.ts`) because this layer does
 *  not depend on `@salis/contract` (see `data/useCollection.ts`). The server
 *  refuses a reject without one of them (CC-09 W10): every line of a declined
 *  estimate is filed as a `declined_jobs` row under the code the customer
 *  picked, and that is the column `GET /reports/declined-jobs` groups the
 *  shop's lost revenue by. Free text alone would land all of it in `other`. */
const DECLINE_REASON_CODES = [
  { code: 'cost', label: 'Too expensive' },
  { code: 'timing', label: 'Not a good time' },
  { code: 'second_opinion', label: 'Want a second opinion' },
  { code: 'not_urgent', label: 'Does not feel urgent' },
  { code: 'trust', label: 'Not sure the work is needed' },
  { code: 'other', label: 'Another reason' },
] as const

type DeclineReasonCode = (typeof DECLINE_REASON_CODES)[number]['code']

const URGENCY_TINT: Record<string, { bg: string; fg: string; label: string }> = {
  critical: { bg: 'rgba(249,115,22,.13)', fg: 'var(--salis-orange)', label: 'Critical' },
  due: { bg: 'rgba(11,179,255,.13)', fg: 'var(--salis-blue-bright)', label: 'Due now' },
  advisory: { bg: 'rgba(100,116,139,.13)', fg: 'var(--text-muted)', label: 'Advisory' },
}

/** `unavailable` is the honest §40 state when SMS isn't configured. */
type OtpState =
  | { kind: 'idle' }
  | { kind: 'requesting' }
  | { kind: 'sent'; destination: string }
  | { kind: 'verifying' }
  | { kind: 'verified'; challengeId: string }
  | { kind: 'rejected'; reason: string }
  | { kind: 'unavailable'; message: string }
  | { kind: 'error'; message: string }

type Outcome =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'signed'; result: PublicSignResult }
  | { kind: 'failed'; message: string }

export function EstimateApproval() {
  const { t } = usePreferences()
  const [params] = useSearchParams()
  const token = params.get('token')

  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set())
  const [signatureMode, setSignatureMode] = useState<'drawn' | 'typed'>('drawn')
  const [drawnPath, setDrawnPath] = useState('')
  const [typedName, setTypedName] = useState('')
  const [typedConsent, setTypedConsent] = useState(false)
  const [declineOpen, setDeclineOpen] = useState(false)
  const [declineReason, setDeclineReason] = useState('')
  const [declineCode, setDeclineCode] = useState<DeclineReasonCode | null>(null)
  const [changesOpen, setChangesOpen] = useState(false)
  const [changesReason, setChangesReason] = useState('')
  const [challengeId, setChallengeId] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<Outcome>({ kind: 'idle' })

  const load = useQuery<PublicEstimate, RepositoryError>({
    queryKey: ['public-estimate', token],
    queryFn: () => publicEstimateApi!.load(token as string),
    enabled: Boolean(token) && Boolean(publicEstimateApi),
    retry: false,
  })

  const sign = useMutation<PublicSignResult, RepositoryError, PublicSignInput>({
    mutationFn: async (body) => publicEstimateApi!.sign(token as string, body),
    onMutate: () => setOutcome({ kind: 'submitting' }),
    onSuccess: (result) => setOutcome({ kind: 'signed', result }),
    onError: (error) => setOutcome({ kind: 'failed', message: error.message || t('Something went wrong.') }),
  })

  /* A partial selection is priced by the server (`/quote`), with the same
   * function `/sign` writes back, so the page never sums or scales money. Every
   * line ticked needs no request: the estimate already carries its totals. */
  const partialIds =
    load.data && excludedIds.size > 0
      ? load.data.lines.filter((line) => !excludedIds.has(line.id)).map((line) => line.id).sort()
      : null
  const quote = useQuery<PublicQuote, RepositoryError>({
    queryKey: ['public-estimate-quote', token, partialIds],
    queryFn: () => publicEstimateApi!.quote(token as string, partialIds ?? []),
    enabled: Boolean(token) && Boolean(publicEstimateApi) && Boolean(partialIds && partialIds.length > 0),
    retry: false,
  })

  if (!publicEstimateApi) {
    return <NotConnectedView />
  }
  if (!token) {
    return (
      <div className="mx-auto max-w-[680px] animate-fade-up p-6 motion-reduce:animate-none">
        <Card className="p-6">
          <EmptyState
            icon="Link"
            title={t('No approval link')}
            description={t('Open the link from your SMS or email. The page needs the token in the URL.')}
          />
        </Card>
      </div>
    )
  }
  if (load.isError) {
    return <LinkStateError error={load.error} onRetry={() => void load.refetch()} />
  }

  const estimate = load.data
  if (!estimate) {
    return (
      <div className="mx-auto max-w-[1180px] animate-fade-up p-6 motion-reduce:animate-none">
        <Loading inline label="Loading estimate..." />
      </div>
    )
  }

  if (outcome.kind === 'signed' || estimate.estimate.status === 'approved' || estimate.estimate.status === 'rejected') {
    return <SignedView estimate={estimate} result={outcome.kind === 'signed' ? outcome.result : null} />
  }

  const included = estimate.lines.filter((line) => !excludedIds.has(line.id))

  function handleSign(action: PublicSignInput['action']) {
    /* The same two conditions the server's `approvalLinkSign` refine enforces,
     * so the button is only offered once the request would be accepted. */
    if (action === 'reject' && (!declineReason.trim() || declineCode === null)) return
    if (action === 'request_changes' && !changesReason.trim()) return

    if (signatureMode === 'drawn' && !drawnPath) return
    if (signatureMode === 'typed' && (!typedName.trim() || !typedConsent)) return

    if (!challengeId) return

    const body: PublicSignInput = {
      action,
      signatureShape: signatureMode,
      challengeId,
      ...(signatureMode === 'drawn' ? { signatureSvgPath: drawnPath } : {}),
      ...(signatureMode === 'typed' ? { fullName: typedName.trim(), consent: typedConsent } : {}),
      ...(action === 'approve' ? { acceptedLineIds: included.map((line) => line.id) } : {}),
      ...(action === 'reject' && declineCode !== null
        ? { reason: declineReason.trim(), reasonCategory: declineCode }
        : {}),
      ...(action === 'request_changes' ? { reason: changesReason.trim() } : {}),
    }

    sign.mutate(body)
  }

  const allSelected = excludedIds.size === 0
  const totals: PublicQuote | null = allSelected
    ? {
        subtotalHalalas: estimate.estimate.subtotalHalalas,
        taxHalalas: estimate.estimate.taxHalalas,
        totalHalalas: estimate.estimate.totalHalalas,
      }
    : included.length > 0
      ? (quote.data ?? null)
      : { subtotalHalalas: 0, taxHalalas: 0, totalHalalas: 0 }

  const signatureReady =
    signatureMode === 'drawn' ? drawnPath.length > 0 : typedName.trim().length > 0 && typedConsent
  const approveReady =
    signatureReady && challengeId !== null && excludedIds.size < estimate.lines.length

  return (
    <div className="mx-auto flex max-w-[1180px] animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      <Header estimate={estimate} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_minmax(290px,330px)]">
        <div className="flex min-w-0 flex-col gap-4">
          <LinesCard
            estimate={estimate}
            excludedIds={excludedIds}
            onToggleLine={(lineId) =>
              setExcludedIds((current) => {
                const next = new Set(current)
                if (next.has(lineId)) next.delete(lineId)
                else next.add(lineId)
                return next
              })
            }
            onSelectAll={() => setExcludedIds(new Set())}
            onSelectCritical={() =>
              setExcludedIds(
                new Set(
                  estimate.lines.filter((line) => line.urgency !== 'critical').map((line) => line.id),
                ),
              )
            }
          />
          <SignatureCard
            mode={signatureMode}
            onModeChange={setSignatureMode}
            onDrawnPathChange={setDrawnPath}
            typedName={typedName}
            onTypedNameChange={setTypedName}
            typedConsent={typedConsent}
            onTypedConsentChange={setTypedConsent}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-3.5">
          <SummaryCard estimate={estimate} totals={totals} allSelected={allSelected} quoteFailed={quote.isError} />

          <OtpFlow token={token} onReady={setChallengeId} />

          <Button
            size="lg"
            className="w-full"
            disabled={!approveReady || outcome.kind === 'submitting'}
            onClick={() => handleSign('approve')}
          >
            <Icon name={outcome.kind === 'submitting' ? 'Loader' : 'CheckCircle2'} size={16} />
            {outcome.kind === 'submitting'
              ? t('Saving...')
              : !totals
                ? t('Approve')
                : allSelected
                  ? `${t('Approve')} · ${formatSar(totals.totalHalalas)}`
                  : `${t('Approve')} ${formatSar(totals.totalHalalas)} of ${formatSar(estimate.estimate.totalHalalas)}`}
          </Button>
          <p className="min-h-[15px] text-center text-[11px] text-muted">
            {!signatureReady
              ? t('Sign above to enable approval')
              : challengeId === null
                ? t('Verify the code sent to your phone')
                : excludedIds.size === estimate.lines.length
                  ? t('Select at least one line to approve')
                  : ''}
          </p>

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              size="md"
              disabled={!signatureReady || !challengeId || outcome.kind === 'submitting'}
              onClick={() => {
                setChangesOpen(true)
                setDeclineOpen(false)
              }}
              className="border-salis-blue/40 text-salis-blue hover:bg-salis-blue/[.07]"
            >
              <Icon name="MessageSquare" size={13} />
              {t('Request changes')}
            </Button>
            <Button
              variant="outline"
              size="md"
              className="border-salis-orange/40 text-salis-orange hover:bg-salis-orange/[.07]"
              disabled={!signatureReady || !challengeId || outcome.kind === 'submitting'}
              onClick={() => {
                setDeclineOpen(true)
                setChangesOpen(false)
              }}
            >
              <Icon name="X" size={13} />
              {t('Decline')}
            </Button>
          </div>

          {/* Declining takes a reason code and the customer's own words, and
            * only then offers the button that sends it. Pressing Decline used
            * to reveal this field and nothing else: there was no control that
            * submitted a reject, so the answer the customer typed never left
            * the page. */}
          {declineOpen ? (
            <Card className="flex flex-col gap-2.5 border-salis-orange/30 p-3">
              <span className="font-action text-[11px] font-medium text-heading">
                {t('Why are you declining?')}
              </span>
              <ChipGroup label={t('Why are you declining?')}>
                {DECLINE_REASON_CODES.map((reason) => (
                  <Chip
                    key={reason.code}
                    label={t(reason.label)}
                    selected={declineCode === reason.code}
                    onToggle={() => setDeclineCode(reason.code)}
                  />
                ))}
              </ChipGroup>
              <Input
                value={declineReason}
                onChange={(event) => setDeclineReason(event.target.value)}
                placeholder={t('Tell the workshop a little more')}
                inputSize="sm"
                aria-label={t('Why are you declining?')}
              />
              <Button
                size="md"
                variant="outline"
                className="w-full border-salis-orange/40 text-salis-orange hover:bg-salis-orange/[.07]"
                disabled={
                  declineCode === null ||
                  declineReason.trim().length === 0 ||
                  outcome.kind === 'submitting'
                }
                onClick={() => handleSign('reject')}
              >
                <Icon name={outcome.kind === 'submitting' ? 'Loader' : 'X'} size={13} />
                {t('Send my decline')}
              </Button>
              <p className="min-h-[15px] text-[11px] text-muted">
                {declineCode === null
                  ? t('Pick a reason to continue')
                  : declineReason.trim().length === 0
                    ? t('Add a few words for the workshop')
                    : ''}
              </p>
            </Card>
          ) : null}
          {changesOpen ? (
            <Card className="flex flex-col gap-2.5 border-salis-blue/30 p-3">
              <span className="font-action text-[11px] font-medium text-heading">
                {t('What would you like changed?')}
              </span>
              <Input
                value={changesReason}
                onChange={(event) => setChangesReason(event.target.value)}
                placeholder={t('What would you like changed?')}
                inputSize="sm"
                aria-label={t('What would you like changed?')}
              />
              <Button
                size="md"
                variant="outline"
                className="w-full border-salis-blue/40 text-salis-blue hover:bg-salis-blue/[.07]"
                disabled={changesReason.trim().length === 0 || outcome.kind === 'submitting'}
                onClick={() => handleSign('request_changes')}
              >
                <Icon name={outcome.kind === 'submitting' ? 'Loader' : 'MessageSquare'} size={13} />
                {t('Send my request')}
              </Button>
            </Card>
          ) : null}

          {outcome.kind === 'failed' ? (
            <div
              role="alert"
              className="rounded-lg border border-salis-orange/30 bg-salis-orange/[.07] p-2.5 text-[11.5px] text-salis-orange"
            >
              {outcome.message}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ pieces */

function NotConnectedView() {
  const { t } = usePreferences()
  return (
    <div className="mx-auto max-w-[1180px] animate-fade-up p-6 motion-reduce:animate-none">
      <Card className="p-6">
        <EmptyState
          icon="Link"
          title={t('Customer approval not connected')}
          description={t('Connect VITE_API_URL to enable customer-side approval. The screen renders against the API.')}
        />
      </Card>
    </div>
  )
}

function LinkStateError({ error, onRetry }: { error: RepositoryError | null; onRetry: () => void }) {
  const { t } = usePreferences()
  const code = (error?.code ?? '').toString()
  const title =
    code === 'link_expired'
      ? t('This approval link has expired')
      : code === 'link_used'
        ? t('This approval link has already been used')
        : code === 'not_found'
          ? t('No such approval link')
          : t("Couldn't load this approval")

  return (
    <div className="mx-auto max-w-[1180px] animate-fade-up p-6 motion-reduce:animate-none">
      <ErrorState
        title={title}
        description={error?.message ?? t('The link may have been used or revoked. Ask the advisor to issue a fresh one.')}
        onRetry={onRetry}
      />
    </div>
  )
}

function SignedView({ estimate, result }: { estimate: PublicEstimate; result: PublicSignResult | null }) {
  const { t } = usePreferences()
  const status = result?.estimateStatus ?? estimate.estimate.status
  const action = result?.action ?? (status === 'approved' ? 'approve' : 'reject')
  /* A customer `approve` is the customer's acceptance; the workshop still
   * authorises the work, so the page says "accepted", not "approved", and
   * shows the total of the lines actually accepted. */
  const total = result?.totalHalalas ?? estimate.estimate.totalHalalas
  const title =
    action === 'approve'
      ? t('Estimate accepted')
      : action === 'reject'
        ? t('Estimate declined')
        : t('Change requested')
  const description =
    action === 'approve'
      ? t('Thank you. Your advisor will confirm the work and schedule the repair. A signed PDF will be emailed to you.')
      : action === 'reject'
        ? t('Your vehicle is scheduled for collection. Nothing has been charged.')
        : t('The advisor will be in touch with a revised estimate.')
  const icon = action === 'approve' ? 'CheckCircle2' : action === 'reject' ? 'XCircle' : 'MessageSquare'
  const tone = action === 'approve' ? 'text-salis-blue' : action === 'reject' ? 'text-salis-orange' : 'text-muted'

  return (
    <div className="mx-auto max-w-[680px] animate-fade-up p-6 motion-reduce:animate-none">
      <Card className="p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className={`flex h-14 w-14 items-center justify-center rounded-full bg-current/10 ${tone}`}>
            <Icon name={icon} size={26} />
          </span>
          <p className="font-display text-xl font-bold text-heading">{title}</p>
          <p className="text-[13px] leading-relaxed text-muted">{description}</p>
          <div className="mt-2 grid w-full grid-cols-2 gap-3 text-start">
            <Stat label={t('Estimate')} value={estimate.estimate.code} />
            <Stat label={t('Vehicle')} value={estimate.vehicle.label} />
            <Stat label={t('Total')} value={<Money sar={total / 100} />} />
            <Stat label={t('Status')} value={result?.action === 'approve' ? t('Accepted') : t(status)} />
          </div>
        </div>
      </Card>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg bg-inset p-3">
      <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-0.5 text-[13px] font-semibold text-heading">{value}</p>
    </div>
  )
}

function Header({ estimate }: { estimate: PublicEstimate }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-wrap items-start gap-x-6 gap-y-3 rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="min-w-[180px] flex-1">
        <p className="font-action text-[10.5px] font-semibold uppercase tracking-wide text-muted">{t('Estimate')}</p>
        <p className="mt-1 font-display text-[18px] font-extrabold text-heading" dir="ltr">
          {estimate.estimate.code}
        </p>
        <p className="mt-0.5 text-[12px] text-muted">
          {estimate.estimate.validUntil ? (
            <>
              {t('Valid until')} <span dir="ltr">{new Date(estimate.estimate.validUntil).toLocaleDateString()}</span>
              {' · '}
              <span className="font-semibold text-salis-orange">
                {estimate.hoursLeft > 0 ? t(`${estimate.hoursLeft} hours left`) : t('Expired')}
              </span>
            </>
          ) : (
            <span className="font-semibold text-salis-orange">{t('No expiry set')}</span>
          )}
        </p>
        <p className="mt-1 text-[10.5px] text-muted">
          {t('Version')} {estimate.estimate.version}
          {' · '}
          {t('Link expires')} <span dir="ltr">{new Date(estimate.expiresAt).toLocaleDateString()}</span>
        </p>
      </div>
      <div className="min-w-[150px]">
        <p className="font-action text-[10.5px] font-semibold uppercase tracking-wide text-muted">{t('Vehicle')}</p>
        <p className="mt-1 text-[14px] font-bold text-heading">{estimate.vehicle.label}</p>
        <p className="mt-0.5 font-mono text-[12px] text-muted" dir="ltr">
          {estimate.vehicle.plate ?? '—'}
        </p>
      </div>
      <div className="min-w-[150px]">
        <p className="font-action text-[10.5px] font-semibold uppercase tracking-wide text-muted">{t('Advisor')}</p>
        <p className="mt-1 text-[14px] font-bold text-heading">{estimate.advisor.name}</p>
        <p className="mt-0.5 font-mono text-[12px] text-muted" dir="ltr">
          {estimate.customer.phone ?? '—'}
        </p>
      </div>
    </div>
  )
}

function LinesCard({
  estimate,
  excludedIds,
  onToggleLine,
  onSelectAll,
  onSelectCritical,
}: {
  estimate: PublicEstimate
  excludedIds: Set<string>
  onToggleLine: (id: string) => void
  onSelectAll: () => void
  onSelectCritical: () => void
}) {
  const { t, rtl } = usePreferences()
  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-center justify-between gap-3 border-b border-border p-3.5">
        <div>
          <p className="font-display text-[15px] font-bold text-heading">{t('What we found')}</p>
          <p className="mt-0.5 text-[12px] text-muted">{t('Untick anything you would rather defer to a later visit.')}</p>
        </div>
        <div className="flex gap-1.5">
          <Button variant="outline" size="sm" onClick={onSelectAll}>
            {t('Select all')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onSelectCritical}
            className="text-salis-orange hover:border-salis-orange"
          >
            {t('Critical only')}
          </Button>
        </div>
      </div>
      <ul className="m-0 flex list-none flex-col p-0">
        {estimate.lines.map((line, index) => {
          const excluded = excludedIds.has(line.id)
          const tint = URGENCY_TINT[line.urgency ?? 'advisory'] ?? URGENCY_TINT.advisory
          return (
            <li
              key={line.id}
              className={
                'flex items-start gap-3 p-3.5 ' +
                (index ? 'border-t border-border' : '') +
                (excluded ? ' opacity-50' : '')
              }
            >
              <button
                type="button"
                aria-label={excluded ? t('Include line') : t('Exclude line')}
                aria-pressed={!excluded}
                onClick={() => onToggleLine(line.id)}
                className={
                  'mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md transition-all ' +
                  (excluded
                    ? 'border-[1.5px] border-border-strong bg-inset text-transparent'
                    : 'border-none bg-salis-gradient text-white')
                }
              >
                {!excluded ? <Icon name="Check" size={12} strokeWidth={3} /> : null}
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[13.5px] font-semibold text-heading">
                    {rtl && line.descriptionAr ? line.descriptionAr : line.description}
                  </p>
                  <Badge background={tint.bg} color={tint.fg}>
                    {t(tint.label)}
                  </Badge>
                  {line.kind === 'labour' ? (
                    <span className="rounded-full bg-muted/[.14] px-1.5 py-0.5 font-action text-[10px] font-semibold text-muted">
                      {t('Labour')}
                    </span>
                  ) : null}
                </div>
                {line.note ? <p className="mt-1 text-[12px] text-muted">{line.note}</p> : null}
              </div>
              <div className="flex-shrink-0 text-end">
                <Money sar={line.lineTotalHalalas / 100} className="text-[13px] font-bold text-heading" />
                <p className="mt-0.5 text-[11px] text-muted">
                  {line.qty} × <Money sar={line.unitPriceHalalas / 100} bare className="text-muted" />
                </p>
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function SignatureCard({
  mode,
  onModeChange,
  onDrawnPathChange,
  typedName,
  onTypedNameChange,
  typedConsent,
  onTypedConsentChange,
}: {
  mode: 'drawn' | 'typed'
  onModeChange: (mode: 'drawn' | 'typed') => void
  onDrawnPathChange: (path: string) => void
  typedName: string
  onTypedNameChange: (name: string) => void
  typedConsent: boolean
  onTypedConsentChange: (consent: boolean) => void
}) {
  const { t } = usePreferences()
  return (
    <Card className="p-4">
      <p className="mb-1 font-display text-[14px] font-bold text-heading">{t('Your signature')}</p>
      <p className="mb-3 text-[12px] leading-relaxed text-muted">
        {t(
          'Signing confirms you authorise the ticked work at the price shown. A signed PDF is emailed to you and attached to the job card.',
        )}
      </p>
      <Tabs value={mode} onChange={(value) => onModeChange(value as 'drawn' | 'typed')} variant="pill" className="mb-3">
        <TabList>
          <Tab id="drawn">{t('Draw')}</Tab>
          <Tab id="typed">{t('Type')}</Tab>
        </TabList>
        <TabPanel id="drawn">
          <SignaturePad onChange={onDrawnPathChange} hint={t('Sign here')} />
        </TabPanel>
        <TabPanel id="typed">
          <div className="flex flex-col gap-3 rounded-xl border border-border-strong bg-inset p-4">
            <Input
              value={typedName}
              onChange={(event) => onTypedNameChange(event.target.value)}
              placeholder={t('Type your full name')}
              inputSize="md"
              aria-label={t('Full name')}
            />
            <label className="flex items-start gap-2 text-[12px] text-body">
              <input
                type="checkbox"
                checked={typedConsent}
                onChange={(event) => onTypedConsentChange(event.target.checked)}
                className="mt-0.5 h-4 w-4 cursor-pointer rounded-sm border-border-strong"
              />
              <span>{t('I confirm my typed name is my legally binding signature.')}</span>
            </label>
            {typedName.trim() ? (
              <p
                className="rounded-lg bg-card p-3 text-[26px] text-salis-blue"
                style={{ fontFamily: "'Brush Script MT', cursive" }}
              >
                {typedName}
              </p>
            ) : null}
          </div>
        </TabPanel>
      </Tabs>
    </Card>
  )
}

function SummaryCard({
  estimate,
  totals,
  allSelected,
  quoteFailed,
}: {
  estimate: PublicEstimate
  /** The server's figures for the current selection; null while they load. */
  totals: PublicQuote | null
  allSelected: boolean
  quoteFailed: boolean
}) {
  const { t } = usePreferences()
  const money = (halalas: number | undefined) => (halalas === undefined ? '…' : <Money sar={halalas / 100} />)

  return (
    <Card className="p-4">
      <p className="mb-3 font-display text-[14px] font-bold text-heading">{t('Summary')}</p>
      {quoteFailed ? (
        <p className="mb-2 text-[12px] text-salis-orange-ink">{t('The total for this selection could not be calculated. Try again.')}</p>
      ) : null}
      <dl className="m-0 flex list-none flex-col gap-2 p-0 text-[12.5px]">
        <Row label={t('Subtotal')} value={money(totals?.subtotalHalalas)} />
        <Row label={`${t('VAT')} 15%`} value={money(totals?.taxHalalas)} />
        {!allSelected ? (
          <Row
            label={t('Deferred')}
            value={money(totals ? estimate.estimate.totalHalalas - totals.totalHalalas : undefined)}
            negative
          />
        ) : null}
        <Row label={t('Total due')} value={money(totals?.totalHalalas)} bold />
      </dl>
      {!allSelected ? (
        <div className="mt-3 flex items-start gap-2 rounded-lg bg-salis-blue/[.06] p-2.5 text-[11.5px] leading-relaxed text-body">
          <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0 text-salis-blue" />
          <p>{t('Deferred items stay on your vehicle record. We will remind you about them at the next service.')}</p>
        </div>
      ) : null}
    </Card>
  )
}

function Row({
  label,
  value,
  bold,
  negative,
}: {
  label: string
  value: ReactNode
  bold?: boolean
  negative?: boolean
}) {
  return (
    <div className={'flex items-baseline justify-between ' + (bold ? 'border-t border-border pt-2' : '')}>
      <dt className={'font-medium ' + (bold ? 'text-[13px] font-bold text-heading' : 'text-muted')}>{label}</dt>
      <dd
        className={
          'font-mono ' +
          (bold ? 'text-[14px] font-bold text-salis-blue' : negative ? 'text-salis-orange' : 'text-heading')
        }
      >
        {value}
      </dd>
    </div>
  )
}

/* ----------------------------------------------------- OTP flow */

function OtpFlow({ token, onReady }: { token: string; onReady: (challengeId: string) => void }) {
  const { t } = usePreferences()
  const [otp, setOtp] = useState<OtpState>({ kind: 'idle' })
  const [code, setCode] = useState('')
  /* The challenge the request opened. Verification names it: a code is bound
   * to this estimate's challenge, never matched as "newest code for the
   * phone". */
  const [pendingChallengeId, setPendingChallengeId] = useState<string | null>(null)

  async function request() {
    setOtp({ kind: 'requesting' })
    try {
      const res = await publicEstimateApi!.requestOtp(token)
      setPendingChallengeId(res.challengeId)
      setOtp({ kind: 'sent', destination: res.destination })
    } catch (cause) {
      if (isExternalDependency(cause)) {
        const err = cause as RepositoryError
        setOtp({ kind: 'unavailable', message: err.message })
      } else {
        const message = cause instanceof RepositoryError ? cause.message : t('Something went wrong.')
        setOtp({ kind: 'error', message })
      }
    }
  }

  async function verify() {
    if (!pendingChallengeId) return
    setOtp({ kind: 'verifying' })
    try {
      const res = await publicEstimateApi!.verifyOtp(token, pendingChallengeId, code)
      if ('verified' in res && res.verified) {
        setOtp({ kind: 'verified', challengeId: res.challengeId })
        onReady(res.challengeId)
      } else {
        setOtp({ kind: 'rejected', reason: 'reason' in res ? res.reason : t('The code did not match.') })
      }
    } catch (cause) {
      const message = cause instanceof RepositoryError ? cause.message : t('Something went wrong.')
      setOtp({ kind: 'error', message })
    }
  }

  return (
    <Card className="p-4">
      <p className="mb-1 font-display text-[13px] font-bold text-heading">{t("Confirm it's you")}</p>
      <p className="mb-3 text-[11.5px] leading-relaxed text-muted">
        {otp.kind === 'sent' || otp.kind === 'verifying' || otp.kind === 'verified' || otp.kind === 'rejected'
          ? t('Enter the 6-digit code we sent you.')
          : t('We will send a one-time code to the phone on file.')}
      </p>

      {otp.kind === 'idle' || otp.kind === 'requesting' || otp.kind === 'unavailable' || otp.kind === 'error' ? (
        <Button size="sm" onClick={() => void request()} disabled={otp.kind === 'requesting'} className="w-full">
          <Icon name="Smartphone" size={13} />
          {otp.kind === 'requesting' ? t('Sending...') : t('Send one-time code')}
        </Button>
      ) : null}

      {otp.kind === 'sent' ? (
        <p className="mb-2 text-[11.5px] text-muted">
          {t('Code sent to')} <span dir="ltr">{otp.destination}</span>
        </p>
      ) : null}

      {otp.kind === 'sent' || otp.kind === 'verifying' || otp.kind === 'rejected' ? (
        <>
          <Input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            aria-label={t('One-time code')}
            placeholder={t('One-time code')}
            inputSize="sm"
            className="mb-2 font-mono"
            dir="ltr"
          />
          <Button
            size="sm"
            onClick={() => void verify()}
            disabled={otp.kind === 'verifying' || code.length < 4}
            className="w-full"
          >
            <Icon name="Check" size={13} />
            {otp.kind === 'verifying' ? t('Verifying...') : t('Verify and sign')}
          </Button>
          {otp.kind === 'rejected' ? <p className="mt-2 text-[11.5px] text-salis-orange">{otp.reason}</p> : null}
        </>
      ) : null}

      {otp.kind === 'verified' ? (
        <div className="flex items-center gap-2 rounded-lg bg-salis-blue/[.08] p-2.5 text-[12px] font-semibold text-salis-blue">
          <Icon name="CheckCircle" size={14} />
          {t('Verified')}
        </div>
      ) : null}

      {otp.kind === 'unavailable' ? (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-lg border border-salis-orange/[.28] bg-salis-orange/[.07] p-2.5"
        >
          <Icon name="MessageSquare" size={14} className="mt-0.5 flex-shrink-0 text-salis-orange" />
          <div>
            <p className="text-[12px] font-bold text-salis-orange">{t('SMS not connected')}</p>
            <p className="mt-0.5 text-[11.5px] text-body">{otp.message}</p>
          </div>
        </div>
      ) : null}

      {otp.kind === 'error' ? (
        <p role="alert" className="mt-2 text-[11.5px] text-salis-orange">
          {otp.message}
        </p>
      ) : null}
    </Card>
  )
}

/* --------------------------------------------------------- helpers */

function formatSar(halalas: number): string {
  return `SAR ${(halalas / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}
