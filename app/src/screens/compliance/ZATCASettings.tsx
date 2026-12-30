import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ZATCA_CERTIFICATE_WARNING_DAYS, ZATCA_ONBOARDING_STEPS, zatcaStepDone, type ZatcaOnboardingStep } from '@contract'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { isNotFound, organizationApi, RepositoryError, type OrgTaxProfile } from '@/data/repository'
import { zatcaAdminApi, type ZatcaStatusView, type ZatcaSubmissionsView } from '@/data/repository/apis-zatca'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/format'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { VAT_RATE_BPS } from '@/screens/finance/money'
import { ORG_TAX_PROFILE_KEY } from '@/data/query-keys'
import { NoteLine, RecordedValue, TaxRow, percentOfBps } from './taxIdentity'
import { SellerProblemNotes, ZatcaOnboardingPanel } from './ZatcaOnboardingPanel'

/** ZATCA e-invoicing settings, and the Phase 2 onboarding.
 *
 *  ── What it shows ────────────────────────────────────────────────────────
 *
 *  **Onboarding status**, from `GET /zatca/status` (`server/src/routes/
 *  zatca.ts`, `admin:v`): the deployment's `ZATCA_MODE`, whether its ZATCA
 *  configuration is complete (and which keys are missing, by name), and the
 *  EGS unit's progress through the four onboarding steps the server enforces
 *  in order — key and CSR, compliance CSID, compliance checks, production
 *  CSID — with the certificate's expiry and the queue's counts.
 *
 *  **Latest submissions**, from `GET /zatca/submissions` (`invoices:v`,
 *  organization-wide roles only): each row's document type, clearance or
 *  reporting, attempts and deadline, and the stored queue status. A finished
 *  row reads "cleared" or "reported" because that is what the server records
 *  on the document when the authority accepts it. Above the rows, how many
 *  documents wait with under six hours left and how many are past the limit,
 *  the thresholds the inbox warnings use (`zatcaDeadlineStage`). Nothing on this screen is a
 *  certification or a compliance status, and none is claimed
 *  (`VERIFIED_CLAIMS.md` §5).
 *
 *  **Seller details**, from the organization's own row (`GET /organization`) —
 *  the VAT number `POST /invoices/:id/issue` stamps onto an invoice and
 *  refuses to issue without — plus the national address recorded on the EGS
 *  unit when one exists. No tax identification number is recorded anywhere,
 *  so none is shown.
 *
 *  **Onboarding**, for a role holding `admin:e` once the deployment's ZATCA
 *  configuration is complete: `ZatcaOnboardingPanel` shows the one next step
 *  the server accepts — the branch's EGS details, the Fatoora portal OTP, the
 *  compliance checks, the production certificate — and drives
 *  `POST /zatca/onboarding/*`. The seller's VAT and CR numbers are not typed
 *  there: the server reads them from the organization's record, and both this
 *  screen and the server name a missing number or a published sample / demo
 *  number (`zatcaSellerProblems` in the contract) instead of accepting it.
 *
 *  ── What it does not do ──────────────────────────────────────────────────
 *
 *  It does not renew a certificate, send a test submission, retry or drain the
 *  queue, or revoke a unit. The board's ICV counter, its fifth "automatic
 *  submission" step and its regulatory retry sentence stay omitted (register
 *  row G-06; gap list in `project-control/design-port/WAVE-0.md`, section 9). */

const MODE_LABEL: Record<string, string> = {
  off: 'Off',
  mock: 'Mock',
  sandbox: 'Sandbox',
  simulation: 'Simulation',
  production: 'Production',
}

const STEP_LABEL: Record<ZatcaOnboardingStep, string> = {
  csr: 'Key and certificate request (CSR)',
  compliance_csid: 'Compliance certificate (CSID)',
  compliance_checks: 'Compliance checks',
  production_csid: 'Production certificate (PCSID)',
}

const DOC_LABEL: Record<string, string> = { invoice: 'Invoice', credit_note: 'Credit note' }
const SUBMISSION_MODE_LABEL: Record<string, string> = { clearance: 'Clearance submission', reporting: 'Reporting submission' }

const DAY_MS = 86_400_000

const isForbidden = (error: unknown): boolean =>
  error instanceof RepositoryError && (error.code === 'forbidden' || error.status === 403)

type Submission = ZatcaSubmissionsView['rows'][number]

/** The stored queue status, in the words the server records on the document. */
function submissionChip(row: Submission): { label: string; tone: 'blue' | 'tint' | 'warn' } {
  if (row.status === 'done') return { label: row.mode === 'clearance' ? 'Clearance done' : 'Reporting done', tone: 'blue' }
  if (row.status === 'rejected') return { label: 'Rejected', tone: 'warn' }
  return { label: 'Pending', tone: row.attempts > 0 ? 'warn' : 'tint' }
}

const CHIP_CLASS: Record<'blue' | 'tint' | 'warn', string> = {
  blue: 'bg-salis-blue text-white',
  tint: 'bg-tint-blue text-salis-blue',
  warn: 'bg-tint-orange text-salis-orange-ink',
}

function Section({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-2.5 p-5">
      <h2 className="m-0 text-[16px] font-bold text-heading">
        {title}
        {aside ? <span className="ms-2 text-[12px] font-normal text-muted">{aside}</span> : null}
      </h2>
      {children}
    </Card>
  )
}

export function ZATCASettings() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()

  const profile = useQuery<OrgTaxProfile>({
    queryKey: ORG_TAX_PROFILE_KEY,
    queryFn: () => organizationApi!.taxProfile(),
    enabled: organizationApi !== null,
  })
  const status = useQuery<ZatcaStatusView>({
    queryKey: ['zatca', 'status'],
    queryFn: () => zatcaAdminApi!.status(),
    enabled: zatcaAdminApi !== null,
  })
  const submissions = useQuery<ZatcaSubmissionsView>({
    queryKey: ['zatca', 'submissions'],
    queryFn: () => zatcaAdminApi!.submissions(),
    enabled: zatcaAdminApi !== null,
  })

  const unit = status.data?.unit ?? null
  const date = (iso: string) => formatDate(iso, language)
  const ratePercent = percentOfBps(profile.data?.vatRateBps ?? VAT_RATE_BPS)

  /* ── onboarding ─────────────────────────────────────────────────────── */
  const stepNote = (step: ZatcaOnboardingStep, done: boolean): ReactNode => {
    if (!unit || !done) return t('Not done yet')
    if (step === 'csr') return `${t('Created')} ${date(unit.createdAt)}`
    if (step === 'compliance_checks' && unit.complianceChecks) {
      return `${unit.complianceChecks.results.length} ${t('samples checked')} · ${date(unit.complianceChecks.at)}`
    }
    if (step === 'production_csid' && unit.certificate) {
      return `${t('Certificate expires')} ${date(unit.certificate.expiresAt)}`
    }
    return t('Done')
  }

  const certificateDays = unit?.certificate ? (Date.parse(unit.certificate.expiresAt) - Date.now()) / DAY_MS : null
  const daysLeft = certificateDays === null ? null : Math.ceil(certificateDays)

  const onboarding: ReactNode =
    zatcaAdminApi === null ? (
      <NoteLine>{t("The e-invoicing status is read from the workshop's server, which this build is not connected to, so none is shown.")}</NoteLine>
    ) : status.isLoading ? (
      <Loading label={t('Reading the e-invoicing status…')} />
    ) : isForbidden(status.error) ? (
      <NoteLine tone="warn">{t('Reading the e-invoicing status needs the admin permission, which this role does not have.')}</NoteLine>
    ) : status.error || !status.data ? (
      <ErrorState title={t('Could not read the e-invoicing status')} description={status.error?.message} onRetry={() => void status.refetch()} />
    ) : (
      <>
        <TaxRow label={t('Deployment mode')}>
          <span className="text-sm font-semibold text-heading">{t(MODE_LABEL[status.data.mode] ?? status.data.mode)}</span>
        </TaxRow>
        {unit ? (
          <TaxRow label={t('Unit environment')}>
            <span className="text-sm font-semibold text-heading">{t(MODE_LABEL[unit.environment] ?? unit.environment)}</span>
          </TaxRow>
        ) : null}
        {status.data.mode === 'off' ? (
          <NoteLine tone="warn">{t('The ZATCA mode is off in this deployment, so no invoice is submitted to the authority.')}</NoteLine>
        ) : !status.data.configured ? (
          <NoteLine tone="warn">
            {t('This deployment’s ZATCA configuration is incomplete. Missing:')}{' '}
            <span dir="ltr" className="font-mono">{status.data.missing.join(', ')}</span>
          </NoteLine>
        ) : null}
        <ol className="m-0 flex list-none flex-col p-0">
          {ZATCA_ONBOARDING_STEPS.map(({ step }) => {
            const done = zatcaStepDone(unit?.status ?? null, step)
            return (
              <li key={step} className="flex min-h-[52px] items-center gap-3 border-t border-border">
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full',
                    done ? 'bg-salis-blue text-white' : 'border-2 border-muted bg-card text-muted'
                  )}
                >
                  {done ? <Icon name="Check" size={14} /> : null}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-[14px] font-semibold text-heading">{t(STEP_LABEL[step])}</span>
                  <span className="text-[12px] text-muted">{stepNote(step, done)}</span>
                </span>
                <span className="sr-only">{done ? t('Done') : t('Not done yet')}</span>
              </li>
            )
          })}
        </ol>
        {!unit ? <NoteLine>{t('No EGS unit has been onboarded for this organization.')}</NoteLine> : null}
        {can('admin', 'e') ? <ZatcaOnboardingPanel status={status.data} /> : null}
        {daysLeft !== null && daysLeft <= 0 ? (
          <NoteLine tone="warn">{t('The production certificate has expired.')}</NoteLine>
        ) : daysLeft !== null ? (
          <NoteLine tone={certificateDays! < ZATCA_CERTIFICATE_WARNING_DAYS ? 'warn' : 'info'}>
            {t('Days until the certificate expires:')} <span dir="ltr" className="font-mono">{daysLeft}</span>
          </NoteLine>
        ) : null}
        <TaxRow label={t('Submission queue')}>
          <span className="flex flex-wrap gap-3 text-[13px] text-body">
            {(['pending', 'done', 'rejected'] as const).map((k) => (
              <span key={k}>
                {t(k === 'pending' ? 'Pending' : k === 'done' ? 'Finished' : 'Rejected')}{' '}
                <span dir="ltr" className="font-mono font-semibold text-heading">{status.data.queue[k] ?? 0}</span>
              </span>
            ))}
          </span>
        </TaxRow>
      </>
    )

  /* ── submissions ────────────────────────────────────────────────────── */
  /* Either answer carries the counts: an accountant may read the queue and
   * not the status. */
  const deadlines = status.data?.deadlines ?? submissions.data?.deadlines
  const deadlineWarnings: ReactNode = deadlines ? (
    <>
      {deadlines.passed > 0 ? (
        <NoteLine tone="warn">
          {t('Documents still waiting past the time limit:')} <span dir="ltr" className="font-mono">{deadlines.passed}</span>
        </NoteLine>
      ) : null}
      {deadlines.close > 0 ? (
        <NoteLine tone="warn">
          {t('Documents waiting with under 6 hours left:')} <span dir="ltr" className="font-mono">{deadlines.close}</span>
        </NoteLine>
      ) : null}
    </>
  ) : null
  const latest: ReactNode =
    zatcaAdminApi === null ? (
      <NoteLine>{t("Submissions are read from the workshop's server, which this build is not connected to, so none is shown.")}</NoteLine>
    ) : submissions.isLoading ? (
      <Loading label={t('Reading submissions…')} />
    ) : isForbidden(submissions.error) ? (
      <NoteLine tone="warn">{t('The submission queue belongs to the organization; reading it needs an organization-wide role with invoice access.')}</NoteLine>
    ) : submissions.error || !submissions.data ? (
      <ErrorState title={t('Could not read submissions')} description={submissions.error?.message} onRetry={() => void submissions.refetch()} />
    ) : submissions.data.rows.length === 0 ? (
      <EmptyState icon="FileCheck" title={t('No submissions yet')} description={t('A document appears here once it is queued for the authority.')} />
    ) : (
      <ul className="m-0 flex list-none flex-col p-0">
        {submissions.data.rows.slice(0, 8).map((row) => {
          const chip = submissionChip(row)
          return (
            <li key={row.id} className="flex min-h-[48px] flex-wrap items-center gap-x-3 gap-y-1 border-t border-border py-2">
              <span dir="ltr" translate="no" title={row.documentId} className="min-w-0 max-w-[220px] truncate font-mono text-[12px] font-semibold text-heading">
                {row.documentId}
              </span>
              <span className="flex min-w-0 flex-1 flex-col text-[12px] text-muted">
                <span>
                  {t(DOC_LABEL[row.documentType] ?? row.documentType)} · {t(SUBMISSION_MODE_LABEL[row.mode] ?? row.mode)}
                </span>
                {row.status === 'pending' ? (
                  <span>
                    {t('Attempts')} <span dir="ltr" className="font-mono">{row.attempts}</span> · {t('Deadline')} {date(row.deadlineAt)}
                  </span>
                ) : null}
              </span>
              <span className={cn('inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 text-[11px] font-semibold', CHIP_CLASS[chip.tone])}>
                {chip.tone === 'warn' ? <Icon name="AlertTriangle" size={11} className="me-1" /> : null}
                {t(chip.label)}
              </span>
            </li>
          )
        })}
      </ul>
    )

  /* ── seller ─────────────────────────────────────────────────────────── */
  const seller: ReactNode =
    organizationApi === null ? (
      <NoteLine>
        {t(
          'Registration numbers are recorded on the organization’s own record and can only be read from the workshop’s server, which this build is not connected to, so none is shown rather than a stand-in.'
        )}
      </NoteLine>
    ) : profile.isLoading ? (
      <Loading label={t('Reading the organization record…')} />
    ) : isNotFound(profile.error) ? (
      /* `GET /organization` answered 404: no organization row for this
       * account. A retry returns the same answer, so name the absence. */
      <EmptyState
        icon="Building2"
        title="Organization not set up yet"
        description="This account has no organization record, so there is nothing to read here yet."
      />
    ) : profile.error || !profile.data ? (
      <ErrorState title={t('Could not read the organization record')} description={profile.error?.message} onRetry={() => void profile.refetch()} />
    ) : (
      <>
        <div className="grid gap-3">
          <TaxRow label={t('Organization')}>
            <span className="text-sm font-medium text-heading">{profile.data.name}</span>
          </TaxRow>
          <TaxRow label={t('Seller VAT registration number')}>
            <RecordedValue value={profile.data.vatNumber} />
          </TaxRow>
          <TaxRow label={t('Commercial registration')}>
            <RecordedValue value={profile.data.crNumber} />
          </TaxRow>
          {unit ? (
            <TaxRow label={t('National address')}>
              <span className="text-end text-sm font-medium text-heading">
                {[unit.seller.address.city, unit.seller.address.district, `${unit.seller.address.buildingNumber} ${unit.seller.address.street}`].join(' · ')}
              </span>
            </TaxRow>
          ) : null}
          <TaxRow label={t('Invoice VAT rate')}>
            <span className="font-mono text-sm font-medium text-heading" dir="ltr">
              {ratePercent}%
            </span>
          </TaxRow>
        </div>
        {!profile.data.vatNumber && !profile.data.crNumber ? (
          <EmptyState
            icon="FileQuestion"
            title="No registration numbers recorded yet"
            description="Neither a VAT registration number nor a commercial registration is recorded on this organization."
          />
        ) : null}
        {status.data ? <SellerProblemNotes problems={status.data.seller.problems.filter((p) => p === 'vat_test_number' || p === 'vat_invalid' || p === 'cr_invalid' || p === 'cr_test_number')} /> : null}
        {profile.data.vatNumber ? (
          <NoteLine>{t('This is the seller VAT number the server stamps onto every invoice it issues, and into its ZATCA QR payload.')}</NoteLine>
        ) : (
          <NoteLine tone="warn">
            {t('No VAT registration number is recorded, so the server refuses to issue an invoice: it has no seller identity to stamp onto a tax document.')}
          </NoteLine>
        )}
        {can('admin', 'e') ? (
          <Link to="/settings" className="self-start text-[13px] font-semibold text-salis-blue hover:underline">
            {t('Edit in settings')}
          </Link>
        ) : null}
      </>
    )

  const subtitle = unit ? `${t('ZATCA Fatoora')} · EGS ${unit.commonName}` : t('ZATCA Fatoora')

  const sections = (
    <>
      <Section title={t('Onboarding status')}>{onboarding}</Section>
      <Section title={t('Latest submissions')}>
        {deadlineWarnings}
        {latest}
      </Section>
    </>
  )
  const sellerSection = <Section title={t('Seller details on invoices')}>{seller}</Section>

  if (isMobile) {
    /* Under the shell's app bar: `PhoneBoard`'s `h1` over the sections. The
     * phone board has no action bar. */
    return (
      <PhoneBoard title="E-invoicing" subtitle={subtitle}>
        {sections}
        {sellerSection}
      </PhoneBoard>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-[14px] text-muted">
        <Link to="/settings" className="text-salis-blue hover:underline">
          {t('Settings')}
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="text-heading">
          {t('E-invoicing')} · ZATCA
        </span>
      </nav>
      <PageHeader icon="FileCheck" title={t('E-invoicing')} subtitle={subtitle} />
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">{sections}</div>
        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">{sellerSection}</aside>
      </div>
    </div>
  )
}
