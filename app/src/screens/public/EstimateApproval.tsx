// Design: project/workshop-flow/CustomerEstimate.dc.html
/** Customer approval — the page the customer lands on from the SMS or email
 *  the advisor sent, or from "Review and approve" in the customer app.
 *
 *  Drawn to `CustomerEstimate{,.Dark}.dc.html`: one phone column with no app
 *  shell — a navy title bar carrying the estimate number, the work as cards,
 *  the price lines, the decision as a radio group, the navy total, and one
 *  "send" action pinned at the foot. On a wide screen the column centres
 *  rather than stretching, because the board is the phone.
 *
 *  This is a real authorisation screen, not a theatre of working controls:
 *
 *  - The estimate, its lines and its totals come from `GET /public/estimates/
 *    :token` and nothing else. The browser never recomputes a money value; a
 *    partial selection is priced by `POST …/quote`.
 *  - Sending a decision needs three things: a verified OTP challenge, a
 *    captured e-signature (drawn OR typed), and the decision itself — Approve,
 *    Decline, or Request changes. The server checks all three atomically; the
 *    client surfaces the server's own message when any fails.
 *  - The signature surface is the customer's choice. The same evidence row
 *    records whichever the customer used, so the audit trail is honest about
 *    which surface was used.
 *  - When the SMS provider is unconfigured the OTP step renders the honest
 *    §40 "SMS not connected" state — never a fake success.
 *
 *  A line added from an inspection shows what was found: how urgent it is, the
 *  photos, any reading taken, and the advisor's words for the customer. A line with no
 *  released finding shows none of that, rather than a guess.
 *
 *  Left out of the board: the gauge (no new or minimum thickness is stored),
 *  the technician's name (the words are the advisor's), the extra time and new
 *  ready-by (no line records its time), and the "expected invoice total" (the
 *  navy total is the selected work's, which is what is being signed for). */
import { useState, type ReactNode } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Money, formatSar as formatRiyals } from '@/components/ui/Money'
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
import { codeStillAnswerable, codeVerdictText, type CodeVerdict } from '@/lib/code-verdict'
import { bilingualReason, refusalText } from '@/lib/refusal-text'
import { isExternalDependency } from '@/screens/workshop/api'
import { EstimateContext } from './estimate-context'
import { FindingBlock } from './estimate-findings'

/** Where the board's back arrow and "Back to tracking" go: the customer app's
 *  service tracking (`CustomerJob.dc.html`). A visitor from an SMS with no
 *  customer session is sent to sign in by that route's own guard. */
const TRACKING_ROUTE = '/customer-app/service-tracking'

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

type Decision = PublicSignInput['action']

type LineUrgency = NonNullable<PublicEstimate['lines'][number]['urgency']>

const URGENCY_TINT: Record<LineUrgency, { bg: string; fg: string; label: string }> = {
  critical: { bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)', label: 'Critical' },
  due: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)', label: 'Due now' },
  advisory: { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)', label: 'Advisory' },
}

/** `unavailable` is the honest §40 state when SMS isn't configured. */
type OtpState =
  | { kind: 'idle' }
  | { kind: 'requesting' }
  | { kind: 'sent'; destination: string }
  | { kind: 'verifying' }
  | { kind: 'verified'; challengeId: string }
  | ({ kind: 'rejected' } & CodeVerdict)
  | { kind: 'unavailable'; message: string }
  | { kind: 'error'; message: string }

type Outcome =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'signed'; result: PublicSignResult }
  | { kind: 'failed'; message: string }

export function EstimateApproval() {
  const { t, rtl } = usePreferences()
  const [params] = useSearchParams()
  const token = params.get('token')

  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set())
  const [decision, setDecision] = useState<Decision | null>(null)
  const [signatureMode, setSignatureMode] = useState<'drawn' | 'typed'>('drawn')
  const [drawnPath, setDrawnPath] = useState('')
  const [typedName, setTypedName] = useState('')
  const [typedConsent, setTypedConsent] = useState(false)
  const [declineReason, setDeclineReason] = useState('')
  const [declineCode, setDeclineCode] = useState<DeclineReasonCode | null>(null)
  const [changesReason, setChangesReason] = useState('')
  const [challengeId, setChallengeId] = useState<string | null>(null)
  /** Counts the codes asked for: a new number starts the code step again. */
  const [codeRound, setCodeRound] = useState(0)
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
    onError: (error) => {
      if (error.field === 'challengeId') {
        /* The link no longer holds the code proven here (another was verified
         * since, in a second tab say). Back to the code step, or the page
         * would keep offering a send that cannot succeed. */
        setChallengeId(null)
        setCodeRound((round) => round + 1)
        setOutcome({ kind: 'failed', message: t('Your code is no longer valid. Send a new one, then send your decision again.') })
        return
      }
      /* The server's reason is what the customer acts on, so it is shown even
       * where it wrote only one language. */
      const reason = error instanceof RepositoryError && error.code !== 'network' ? error.message : undefined
      setOutcome({ kind: 'failed', message: bilingualReason(error, rtl) ?? (reason || refusalText(error, t, rtl)) })
    },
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
    return (
      <Frame>
        <Card className="p-6">
          <EmptyState
            icon="Link"
            title={t('Customer approval not connected')}
            description={t("Approving an estimate needs the workshop's server, which this build is not connected to.")}
          />
        </Card>
      </Frame>
    )
  }
  if (!token) {
    return (
      <Frame>
        <Card className="p-6">
          <EmptyState
            icon="Link"
            title={t('No approval link')}
            description={t('Open the link from your SMS or email. The page needs the token in the URL.')}
          />
        </Card>
      </Frame>
    )
  }
  if (load.isError) {
    return (
      <Frame>
        <LinkStateError error={load.error} onRetry={() => void load.refetch()} />
      </Frame>
    )
  }

  const estimate = load.data
  if (!estimate) {
    return (
      <Frame>
        <Loading inline label="Loading estimate..." />
      </Frame>
    )
  }

  if (outcome.kind === 'signed' || estimate.estimate.status === 'approved' || estimate.estimate.status === 'rejected') {
    return (
      <Frame code={estimate.estimate.code}>
        <SignedView estimate={estimate} result={outcome.kind === 'signed' ? outcome.result : null} selectionTotal={partialIds ? quote.data?.totalHalalas : undefined} />
      </Frame>
    )
  }

  const included = estimate.lines.filter((line) => !excludedIds.has(line.id))
  const submitting = outcome.kind === 'submitting'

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

  /* The first thing still missing, in the order the customer meets it. The
   * same conditions the server's `approvalLinkSign` refine enforces, so the
   * send action is only offered once the request would be accepted. */
  const missing: string | null =
    decision === null
      ? t('Choose approve or decline')
      : decision === 'approve' && included.length === 0
        ? t('Select at least one line to approve')
        : decision === 'reject' && declineCode === null
          ? t('Pick a reason to continue')
          : decision === 'reject' && declineReason.trim().length === 0
            ? t('Add a few words for the workshop')
            : decision === 'request_changes' && changesReason.trim().length === 0
              ? t('What would you like changed?')
              : !signatureReady
                ? t('Sign above to send your decision')
                : challengeId === null
                  ? t('Verify the code sent to your phone')
                  : null

  function handleSend() {
    if (missing !== null || decision === null || challengeId === null) return

    const body: PublicSignInput = {
      action: decision,
      signatureShape: signatureMode,
      challengeId,
      ...(signatureMode === 'drawn' ? { signatureSvgPath: drawnPath } : {}),
      ...(signatureMode === 'typed' ? { fullName: typedName.trim(), consent: typedConsent } : {}),
      ...(decision === 'approve' ? { acceptedLineIds: included.map((line) => line.id) } : {}),
      ...(decision === 'reject' && declineCode !== null
        ? { reason: declineReason.trim(), reasonCategory: declineCode }
        : {}),
      ...(decision === 'request_changes' ? { reason: changesReason.trim() } : {}),
    }

    sign.mutate(body)
  }

  const sendLabel = submitting
    ? t('Saving...')
    : decision === 'approve'
      ? !totals
        ? t('Approve')
        : allSelected
          ? `${t('Approve')} · ${formatSar(totals.totalHalalas)}`
          : t('Approve {accepted} of {total}')
              .replace('{accepted}', formatSar(totals.totalHalalas))
              .replace('{total}', formatSar(estimate.estimate.totalHalalas))
      : decision === 'reject'
        ? t('Send my decline')
        : decision === 'request_changes'
          ? t('Send my request')
          : t('Send decision')

  return (
    <Frame
      code={estimate.estimate.code}
      jobCode={estimate.estimate.jobCode}
      footer={
        <>
          {missing !== null ? <p className="m-0 text-center text-xs text-orange-ink">{missing}</p> : null}
          {outcome.kind === 'failed' ? (
            <p
              role="alert"
              className="m-0 rounded-lg border border-orange-tint-border bg-orange-tint p-2.5 text-xs text-orange-ink"
            >
              {outcome.message}
            </p>
          ) : null}
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            loading={submitting}
            disabled={missing !== null || submitting}
            onClick={handleSend}
          >
            {sendLabel}
          </Button>
        </>
      }
    >
      <EstimateContext estimate={estimate} />

      <LinesList
        token={token as string}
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
            new Set(estimate.lines.filter((line) => line.urgency !== 'critical').map((line) => line.id)),
          )
        }
      />

      <PriceCard estimate={estimate} totals={totals} allSelected={allSelected} quoteFailed={quote.isError} />

      <DecisionGroup
        value={decision}
        onChange={setDecision}
        approveAmount={totals ? `+${formatSar(totals.totalHalalas)}` : '…'}
      />

      {/* Declining takes a reason code and the customer's own words; the send
        * action stays refused until both are there. */}
      {decision === 'reject' ? (
        <Card className="flex flex-col gap-2.5 border-orange-tint-border p-4">
          <span className="text-[13px] font-semibold text-heading">{t('Why are you declining?')}</span>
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
            inputSize="md"
            aria-label={t('Why are you declining?')}
          />
        </Card>
      ) : null}
      {decision === 'request_changes' ? (
        <Card className="flex flex-col gap-2.5 border-blue-tint-border p-4">
          <span className="text-[13px] font-semibold text-heading">{t('What would you like changed?')}</span>
          <Input
            value={changesReason}
            onChange={(event) => setChangesReason(event.target.value)}
            placeholder={t('What would you like changed?')}
            inputSize="md"
            aria-label={t('What would you like changed?')}
          />
        </Card>
      ) : null}

      {decision === 'approve' || decision === null ? (
        <section
          aria-label={t('Total for the selected work')}
          className="flex items-center justify-between gap-3 rounded-xl bg-salis-navy px-4 py-3.5 text-white"
        >
          <span className="flex flex-col">
            <span className="text-[13px] font-semibold">{t('Total for the selected work')}</span>
            <span className="text-[11px] text-white/70">{t('incl. VAT')}</span>
          </span>
          <span dir="ltr" className="font-mono text-xl font-semibold">
            {totals ? formatSar(totals.totalHalalas) : '…'}
          </span>
        </section>
      ) : null}

      <SignatureCard
        mode={signatureMode}
        onModeChange={setSignatureMode}
        onDrawnPathChange={setDrawnPath}
        typedName={typedName}
        onTypedNameChange={setTypedName}
        typedConsent={typedConsent}
        onTypedConsentChange={setTypedConsent}
      />

      <OtpFlow key={codeRound} token={token} onReady={setChallengeId} />
    </Frame>
  )
}

/* ------------------------------------------------------------------ frame */

/** The board's page: a navy title bar with the back arrow and a two-line
 *  heading, one scrolling column, and an optional action bar pinned at the
 *  foot. The page is outside every app shell, so it draws its own. */
function Frame({
  code,
  jobCode,
  footer,
  children,
}: {
  code?: string
  jobCode?: string | null
  footer?: ReactNode
  children: ReactNode
}) {
  const { t, rtl } = usePreferences()
  return (
    <div className="min-h-dvh bg-page text-body">
      <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
        <header className="sticky top-0 z-10 flex items-center gap-2 bg-salis-navy pb-3 pe-4 ps-2 pt-[calc(0.75rem+var(--safe-top,0px))] text-white">
          <Link
            to={TRACKING_ROUTE}
            aria-label={t('Back')}
            className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg text-white no-underline hover:text-white hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright"
          >
            <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={22} />
          </Link>
          <h1 className="m-0 flex min-w-0 flex-1 flex-col text-[17px] font-bold text-on-navy">
            <span className="truncate">{t('Estimate approval')}</span>
            {code ? (
              <span dir="ltr" translate="no" className="max-w-full self-start truncate font-mono text-xs font-normal text-white/70">
                {jobCode ? `${code} · ${jobCode}` : code}
              </span>
            ) : null}
          </h1>
        </header>

        <main className="flex flex-1 animate-fade-up flex-col gap-3.5 p-4 motion-reduce:animate-none">{children}</main>

        {footer ? (
          <div className="sticky bottom-0 flex flex-col gap-1.5 border-t border-border bg-card px-4 pb-[calc(0.75rem+var(--safe-bottom,0px))] pt-3">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ pieces */

function LinkStateError({ error, onRetry }: { error: RepositoryError | null; onRetry: () => void }) {
  const { t, rtl } = usePreferences()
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
    <ErrorState
      title={title}
      /* These three have their own title. */
      description={
        error && !['link_expired', 'link_used', 'not_found'].includes(code)
          ? refusalText(error, t, rtl)
          : t('The link may have been used or revoked. Ask the advisor to issue a fresh one.')
      }
      onRetry={onRetry}
    />
  )
}

function SignedView({ estimate, result, selectionTotal }: { estimate: PublicEstimate; result: PublicSignResult | null; selectionTotal?: number }) {
  const { t } = usePreferences()
  /* A repeated send is answered without the status and total, so the page
   * falls back to what the customer was shown when they decided. */
  const status = result?.estimateStatus ?? (result?.action === 'reject' ? 'rejected' : estimate.estimate.status)
  const action = result?.action ?? (status === 'approved' ? 'approve' : 'reject')
  /* A customer `approve` is the customer's acceptance; the workshop still
   * authorises the work, so the page says "accepted", not "approved", and
   * shows the total of the lines actually accepted. */
  const total = result?.totalHalalas ?? (result?.action === 'approve' ? selectionTotal : undefined) ?? estimate.estimate.totalHalalas
  const title =
    action === 'approve'
      ? t('Estimate accepted')
      : action === 'reject'
        ? t('Estimate declined')
        : t('Change requested')
  const description =
    action === 'approve'
      ? t('Thank you. Your advisor will confirm the work and schedule the repair.')
      : action === 'reject'
        ? t('Your decision has been sent to the workshop. Nothing has been charged.')
        : t('The advisor will be in touch with a revised estimate.')
  const icon = action === 'approve' ? 'Check' : action === 'reject' ? 'X' : 'MessageSquare'
  const tone =
    action === 'approve' ? 'bg-salis-blue text-white' : action === 'reject' ? 'bg-orange-tint text-orange-ink' : 'bg-blue-tint text-blue-ink'

  return (
    <div role="status" className="flex flex-1 flex-col items-center justify-center gap-3 px-2 py-8 text-center">
      <span className={`flex h-16 w-16 items-center justify-center rounded-full ${tone}`}>
        <Icon name={icon} size={32} strokeWidth={2.5} />
      </span>
      <h2 className="m-0 text-xl font-bold text-heading">{title}</h2>
      <p className="m-0 text-sm leading-relaxed text-muted">{description}</p>
      <div className="mt-2 grid w-full grid-cols-2 gap-3 text-start">
        <Stat label={t('Estimate')} value={<span dir="ltr">{estimate.estimate.code}</span>} />
        <Stat label={t('Vehicle')} value={estimate.vehicle.label} />
        <Stat label={t('Total')} value={<Money sar={total / 100} />} />
        <Stat label={t('Status')} value={result?.action === 'approve' ? t('Accepted') : t(status)} />
      </div>
      <Link
        to={TRACKING_ROUTE}
        className="mt-3 flex h-12 w-full items-center justify-center rounded-lg border border-salis-blue text-[15px] font-semibold text-link no-underline hover:bg-blue-tint hover:no-underline"
      >
        {t('Back to tracking')}
      </Link>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <p className="m-0 text-xs text-muted">{label}</p>
      <p className="m-0 mt-0.5 text-[13px] font-semibold text-heading">{value}</p>
    </div>
  )
}

/** The board's item card, once per line: the work, its urgency chip, the
 *  note, and its price. The tick at the start lets the customer defer a line;
 *  with more than one line, "Select all" and "Critical only" sit above. */
function LinesList({
  token,
  estimate,
  excludedIds,
  onToggleLine,
  onSelectAll,
  onSelectCritical,
}: {
  token: string
  estimate: PublicEstimate
  excludedIds: Set<string>
  onToggleLine: (id: string) => void
  onSelectAll: () => void
  onSelectCritical: () => void
}) {
  const { t, rtl } = usePreferences()
  /* Worth offering only when it would keep some work and leave some out. */
  const critical = estimate.lines.filter((line) => line.urgency === 'critical').length
  const canPickCritical = critical > 0 && critical < estimate.lines.length
  return (
    <>
      {estimate.lines.length > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="m-0 text-xs text-muted">{t('Untick anything you would rather defer to a later visit.')}</p>
          <div className="flex gap-1.5">
            <Button variant="secondary" size="sm" onClick={onSelectAll}>
              {t('Select all')}
            </Button>
            {canPickCritical ? (
              <Button variant="secondary" size="sm" onClick={onSelectCritical} className="text-orange-ink">
                {t('Critical only')}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
      {estimate.lines.map((line) => {
        const excluded = excludedIds.has(line.id)
        const tint = line.urgency ? URGENCY_TINT[line.urgency] : null
        return (
          <section
            key={line.id}
            className={
              'flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-opacity ' +
              (excluded ? 'opacity-50' : '')
            }
          >
            <div className="flex items-start gap-3">
              <button
                type="button"
                aria-label={excluded ? t('Include line') : t('Exclude line')}
                aria-pressed={!excluded}
                onClick={() => onToggleLine(line.id)}
                className={
                  'mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md transition-colors ' +
                  (excluded
                    ? 'border-[1.5px] border-border-strong bg-inset text-transparent'
                    : 'border-none bg-salis-blue text-white')
                }
              >
                {!excluded ? <Icon name="Check" size={14} strokeWidth={3} /> : null}
              </button>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <h2 className="m-0 text-[17px] font-bold text-heading">
                  {rtl && line.descriptionAr ? line.descriptionAr : line.description}
                </h2>
                {line.kind === 'labour' ? <span className="text-xs text-muted">{t('Labour')}</span> : null}
              </div>
              {tint ? (
                <Badge background={tint.bg} color={tint.fg}>
                  {t(tint.label)}
                </Badge>
              ) : null}
            </div>
            {(line.findings ?? []).map((finding) => (
              <FindingBlock key={finding.id} token={token} finding={finding} />
            ))}
            <div className="flex items-baseline justify-between gap-3 text-xs text-muted">
              <span dir="ltr">
                {line.qty} × <Money sar={line.unitPriceHalalas / 100} bare className="text-muted" />
              </span>
              <Money sar={line.lineTotalHalalas / 100} className="text-[14px] font-semibold text-heading" />
            </div>
          </section>
        )
      })}
    </>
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
    <Card className="rounded-xl p-4">
      <p className="m-0 mb-1 text-[15px] font-bold text-heading">{t('Your signature')}</p>
      <p className="m-0 mb-3 text-xs leading-relaxed text-muted">
        {t('Signing confirms you authorise the ticked work at the price shown.')}
      </p>
      <Tabs value={mode} onChange={(value) => onModeChange(value as 'drawn' | 'typed')} variant="pill" className="mb-1">
        <TabList>
          <Tab id="drawn">{t('Draw')}</Tab>
          <Tab id="typed">{t('Type your name')}</Tab>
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
            <label className="flex items-start gap-2 text-xs text-body">
              <input
                type="checkbox"
                checked={typedConsent}
                onChange={(event) => onTypedConsentChange(event.target.checked)}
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
    </Card>
  )
}

/** The board's price lines: what the selection costs before VAT, the VAT, and
 *  — when lines are deferred — what is being left for later. Every figure is
 *  the server's. */
function PriceCard({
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
  const money = (halalas: number | undefined) => (halalas === undefined ? '…' : <Money sar={halalas / 100} bare />)

  return (
    <section
      aria-label={t('Price breakdown')}
      className="flex flex-col gap-2 rounded-xl border border-border bg-card px-4 py-3.5"
    >
      {quoteFailed ? (
        <p role="alert" className="m-0 text-xs text-orange-ink">
          {t('The total for this selection could not be calculated. Try again.')}
        </p>
      ) : null}
      <dl className="m-0 flex flex-col gap-2 p-0">
        <Row label={t('Parts & labour')} value={money(totals?.subtotalHalalas)} strong />
        <Row label={`${t('VAT')} 15%`} value={money(totals?.taxHalalas)} />
        {!allSelected ? (
          <Row
            label={t('Deferred')}
            value={money(totals ? estimate.estimate.totalHalalas - totals.totalHalalas : undefined)}
            deferred
          />
        ) : null}
      </dl>
      {!allSelected ? (
        <p className="m-0 flex items-start gap-2 rounded-lg bg-blue-tint p-2.5 text-xs leading-relaxed text-body">
          <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0 text-salis-blue" />
          <span>{t('Deferred items stay on your vehicle record. We will remind you about them at the next service.')}</span>
        </p>
      ) : null}
    </section>
  )
}

function Row({
  label,
  value,
  strong,
  deferred,
}: {
  label: string
  value: ReactNode
  strong?: boolean
  deferred?: boolean
}) {
  return (
    <div className={'flex items-baseline justify-between gap-3 ' + (strong ? 'text-[14px] text-body' : 'text-[14px] text-muted')}>
      <dt>{label}</dt>
      <dd dir="ltr" className={'m-0 font-mono ' + (strong ? 'font-semibold' : '') + (deferred ? ' text-orange-ink' : '')}>
        {value}
      </dd>
    </div>
  )
}

/** The board's decision, as native radios drawn as the board's cards: the
 *  selected one takes the blue tint and a 2px blue border. */
function DecisionGroup({
  value,
  onChange,
  approveAmount,
}: {
  value: Decision | null
  onChange: (decision: Decision) => void
  /** The selection's server total, already formatted. */
  approveAmount: string
}) {
  const { t } = usePreferences()
  const choices: Array<{ id: Decision; title: string; detail: ReactNode }> = [
    {
      id: 'approve',
      title: t('Approve'),
      detail: (
        <>
          <span dir="ltr">{approveAmount}</span> · {t('incl. VAT')}
        </>
      ),
    },
    { id: 'reject', title: t('Decline for now'), detail: t('Nothing will be charged for this work.') },
    { id: 'request_changes', title: t('Request changes'), detail: t('Ask the advisor for a revised estimate.') },
  ]
  return (
    <fieldset className="m-0 flex flex-col gap-2 border-none p-0">
      <legend className="sr-only">{t('Your decision')}</legend>
      {choices.map((choice) => {
        const on = value === choice.id
        return (
          <label
            key={choice.id}
            className={
              'flex min-h-16 cursor-pointer items-center gap-3 rounded-xl px-4 py-2.5 transition-colors ' +
              (on ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink' : 'border border-border bg-card text-body')
            }
          >
            <input
              type="radio"
              name="estimate-decision"
              value={choice.id}
              checked={on}
              onChange={() => onChange(choice.id)}
              className="h-[22px] w-[22px] flex-shrink-0 cursor-pointer accent-salis-blue"
            />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-start">
              <span className="text-[15px] font-semibold">{choice.title}</span>
              <span className="text-xs opacity-80">{choice.detail}</span>
            </span>
          </label>
        )
      })}
    </fieldset>
  )
}

/* ----------------------------------------------------- OTP flow */

function OtpFlow({ token, onReady }: { token: string; onReady: (challengeId: string) => void }) {
  const { t, rtl } = usePreferences()
  const [otp, setOtp] = useState<OtpState>({ kind: 'idle' })
  const [code, setCode] = useState('')
  /* The challenge the request opened. Verification names it: a code is bound
   * to this estimate's challenge, never matched as "newest code for the
   * phone". */
  const [pendingChallengeId, setPendingChallengeId] = useState<string | null>(null)

  async function request() {
    setOtp({ kind: 'requesting' })
    setCode('')
    try {
      const res = await publicEstimateApi!.requestOtp(token)
      setPendingChallengeId(res.challengeId)
      setOtp({ kind: 'sent', destination: res.destination })
    } catch (cause) {
      if (isExternalDependency(cause)) {
        setOtp({
          kind: 'unavailable',
          message:
            bilingualReason(cause, rtl) ??
            t('Codes cannot be sent by text message right now. Ask the workshop to take your answer by phone or in person.'),
        })
      } else {
        setOtp({ kind: 'error', message: refusalText(cause, t, rtl) })
      }
    }
  }

  async function verify() {
    if (!pendingChallengeId) return
    setOtp({ kind: 'verifying' })
    try {
      const res = await publicEstimateApi!.verifyOtp(token, pendingChallengeId, code)
      if (res.verified) {
        setOtp({ kind: 'verified', challengeId: res.challengeId })
        onReady(res.challengeId)
      } else {
        setOtp({ kind: 'rejected', reason: res.reason, attemptsLeft: res.attemptsLeft })
      }
    } catch (cause) {
      setOtp({ kind: 'error', message: refusalText(cause, t, rtl) })
    }
  }

  /* A code that expired or ran out of attempts cannot be typed again: the step
   * goes back to sending one. */
  const deadCode = otp.kind === 'rejected' && !codeStillAnswerable(otp)

  return (
    <Card className="rounded-xl p-4">
      <p className="m-0 mb-1 text-[15px] font-bold text-heading">{t("Confirm it's you")}</p>
      <p className="m-0 mb-3 text-xs leading-relaxed text-muted">
        {otp.kind === 'sent' || otp.kind === 'verifying' || otp.kind === 'verified' || (otp.kind === 'rejected' && !deadCode)
          ? t('Enter the 6-digit code we sent you.')
          : t('We will send a one-time code to the phone on file.')}
      </p>

      {otp.kind === 'idle' || otp.kind === 'requesting' || otp.kind === 'unavailable' || otp.kind === 'error' || deadCode ? (
        <Button
          variant="secondary"
          size="md"
          onClick={() => void request()}
          disabled={otp.kind === 'requesting'}
          className="w-full"
        >
          <Icon name="Smartphone" size={14} />
          {otp.kind === 'requesting' ? t('Sending...') : t('Send one-time code')}
        </Button>
      ) : null}

      {otp.kind === 'sent' ? (
        <p className="m-0 mb-2 text-xs text-muted">
          {t('Code sent to')} <span dir="ltr">{otp.destination}</span>
        </p>
      ) : null}

      {otp.kind === 'sent' || otp.kind === 'verifying' || (otp.kind === 'rejected' && !deadCode) ? (
        <>
          <Input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            aria-label={t('One-time code')}
            placeholder={t('One-time code')}
            inputSize="md"
            className="mb-2 font-mono"
            dir="ltr"
          />
          <Button
            variant="secondary"
            size="md"
            onClick={() => void verify()}
            disabled={otp.kind === 'verifying' || code.length < 4}
            className="w-full"
          >
            <Icon name="Check" size={14} />
            {otp.kind === 'verifying' ? t('Verifying...') : t('Verify and sign')}
          </Button>
        </>
      ) : null}

      {otp.kind === 'rejected' ? (
        <p role="alert" className="m-0 mt-2 text-xs text-orange-ink">
          {codeVerdictText(otp, t)}
        </p>
      ) : null}

      {otp.kind === 'verified' ? (
        <div className="flex items-center gap-2 rounded-lg bg-blue-tint p-2.5 text-xs font-semibold text-blue-ink">
          <Icon name="CheckCircle" size={14} />
          {t('Verified')}
        </div>
      ) : null}

      {otp.kind === 'unavailable' ? (
        <div
          role="note"
          className="mt-2 flex items-start gap-2.5 rounded-lg border border-orange-tint-border bg-orange-tint p-2.5"
        >
          <Icon name="MessageSquare" size={14} className="mt-0.5 flex-shrink-0 text-orange-ink" />
          <div>
            <p className="m-0 text-xs font-bold text-orange-ink">{t('SMS not connected')}</p>
            <p className="m-0 mt-0.5 text-xs text-body">{otp.message}</p>
          </div>
        </div>
      ) : null}

      {otp.kind === 'error' ? (
        <p role="alert" className="m-0 mt-2 text-xs text-orange-ink">
          {otp.message}
        </p>
      ) : null}
    </Card>
  )
}

/* --------------------------------------------------------- helpers */

function formatSar(halalas: number): string {
  return formatRiyals(halalas / 100)
}
