import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MobileCard, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { isNotFound, orgDecisionsEditor, organizationApi, type OrgTaxProfile } from '@/data/repository'
import { useCollection, type RowOf } from '@/data/useCollection'
import { rowId } from '@/screens/registry/writes'
import { HALALAS_PER_SAR } from '@/screens/finance/money'
import { ModuleSettingsSection } from '@/screens/admin/OrgDecisions'
import { formatDate } from '@/lib/formatDate'
import { apiMessage } from '@/lib/errorMessage'
import { computeDueDate } from '@contract/payment-term'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'

const ORG_TAX_PROFILE_KEY = ['organization'] as const

/** The catalog key that names the organization's default payment term (D-002). */
const DEFAULT_TERMS_KEY = 'finance.defaultPaymentTermId'

/** One of the organization's payment terms, as the picker and preview read it. */
type PaymentTerm = RowOf<'paymentTerms'>

/** Seven hand-picked values used to sit here: `Default Currency: 'SAR'`,
 *  `Fiscal Year Start: 'January 1'`, `Invoice Prefix: 'INV-'`, `Invoice
 *  Numbering: 'Sequential'`, `Payment Terms: 'Net 30'`, `Tax Rate: '15%'` and
 *  `Rounding: '2 decimal places'`. `Tax Rate` was the same hardcoded literal
 *  the tax-compliance screens carried before their own fix landed — now read from
 *  `organizationApi.taxProfile()`, the exact accessor those screens already
 *  use, rather than a second copy of the mistake it fixed there. `Currency`
 *  and the invoice-numbering scheme (`INV-<year>-<sequence>`, assigned by
 *  `routes/invoices.ts`'s `nextCode`) are real, code-enforced facts — not
 *  per-org settings, so shown as facts rather than as an editable row.
 *  `Fiscal Year Start` and `Payment Terms` are dropped outright: no fiscal
 *  year exists anywhere in this schema, and `dueDate` is required per
 *  invoice precisely because there is no default term to fall back on
 *  (`routes/invoices.ts`'s own comment: "payment terms are a commercial
 *  decision"). `Rounding` was never its own setting — it was always just
 *  `HALALAS_PER_SAR`'s two decimal places restated as a different label.
 *
 *  The default payment term (D-002) is a real setting now, kept in
 *  `org_decisions` and governed by `settings`: the section below reads it
 *  through `orgDecisionsEditor`, lets a role holding `settings:e` choose one
 *  of the organization's existing payment terms, and previews the due date it
 *  gives an invoice raised today — computed from the term's own lines with the
 *  contract's `computeDueDate`, in the session's language. The day is the
 *  workshop's own time zone, read through the shared `useWorkshopTimeZone`
 *  helper (Asia/Riyadh only as the default). Nothing is shown when the live API is absent: a fixture build
 *  has no stored decision to read and must not invent one. */
export function FinancialSettings() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  const profile = useQuery<OrgTaxProfile>({
    queryKey: ORG_TAX_PROFILE_KEY,
    queryFn: () => organizationApi!.taxProfile(),
    enabled: organizationApi !== null,
  })

  const ratePercent = profile.data ? (profile.data.vatRateBps / 100).toFixed(2) : null

  const Body =
    organizationApi === null ? (
      <p className="flex items-start gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        <span>{t('The enforced VAT rate can only be read from the API. This build has none, so nothing is shown in its place.')}</span>
      </p>
    ) : profile.isLoading ? (
      <Loading label={t('Reading the enforced tax rate…')} />
    ) : isNotFound(profile.error) ? (
      /* `GET /organization` answered 404: this account's organization row
       * does not exist (or was removed). Retrying returns the same answer, so
       * this names the absence rather than offering a retry that cannot help. */
      <EmptyState
        icon="Building2"
        title="Organization not set up yet"
        description="This account has no organization record, so there is nothing to read here yet."
      />
    ) : profile.error || !profile.data ? (
      <ErrorState
        title={t('Could not read the tax rate')}
        description={profile.error?.message}
        onRetry={() => void profile.refetch()}
      />
    ) : (
      <div className="grid gap-4">
        <Row label={t('Invoice VAT Rate')} value={`${ratePercent}%`} />
        <Row label={t('Currency')} value={t(`SAR, tracked as halalas (${HALALAS_PER_SAR} to the riyal)`)} />
        <Row label={t('Invoice Numbering')} value={t('INV-<year>-<sequence>, assigned by the server')} />
      </div>
    )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Landmark" title={t('Financial Settings')} subtitle={t('Enforced financial configuration')} />
        <MobileCard>
          {organizationApi === null || profile.isLoading || profile.error || !profile.data ? (
            <div className="p-3">{Body}</div>
          ) : (
            <>
              <MobileCardRow label={t('Invoice VAT Rate')} value={<span dir="ltr">{`${ratePercent}%`}</span>} />
              <MobileCardRow label={t('Currency')} value={t(`SAR, tracked as halalas (${HALALAS_PER_SAR} to the riyal)`)} />
              <MobileCardRow label={t('Invoice Numbering')} value={<span dir="ltr">{t('INV-<year>-<sequence>, assigned by the server')}</span>} />
            </>
          )}
        </MobileCard>
        <DefaultPaymentTerms />
        <ModuleSettingsSection modules={['accounting']} title="Accounting decisions" />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Landmark" title={t('Financial Settings')} subtitle={t('Enforced financial configuration')} />

      <Card className="rounded-2xl p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden>
            <Icon name="Landmark" size={16} />
          </span>
          <h2 className="text-sm font-semibold text-heading">{t('Configuration')}</h2>
        </div>
        {Body}
      </Card>
      <DefaultPaymentTerms />
      <ModuleSettingsSection modules={['accounting']} title="Accounting decisions" />
    </div>
  )
}

/** D-002 — the payment term the organization's invoices take their due date
 *  from. Shows the chosen term, a picker over the organization's existing
 *  payment terms where the caller holds `settings:e`, and the due date the
 *  chosen term gives an invoice raised today (the workshop's day, Riyadh). The
 *  preview is computed with the contract's `computeDueDate` on the term's own
 *  lines and formatted in the session's language, so an Arabic reader reads the
 *  sentence and the date in Arabic and an English reader in English. */
function DefaultPaymentTerms() {
  const { t, language } = usePreferences()
  const client = useQueryClient()
  const decisions = useQuery({
    queryKey: ['org-decisions', 'financial-terms'],
    queryFn: () => orgDecisionsEditor!.list(),
    enabled: orgDecisionsEditor !== null,
  })
  const row = decisions.data?.rows.find((r) => r.key === DEFAULT_TERMS_KEY)
  const terms = useCollection('paymentTerms', { pageSize: 200 }, { enabled: row !== undefined })
  const termRows = terms.data ?? []
  const [choice, setChoice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const timeZone = useWorkshopTimeZone()

  const editor = orgDecisionsEditor
  if (editor === null || !row) return null

  const chosenId = choice ?? (typeof row.value === 'string' ? row.value : '')
  const chosen = termRows.find((term) => rowId(term) === chosenId)
  const today = workshopToday(timeZone)
  const dueDate = chosen ? computeDueDate(today, chosen) : null
  const termName = (term: PaymentTerm) => (language === 'ar' && term.nameAr ? term.nameAr : term.name)
  /* A retired term is not offered for a new choice; the one already chosen is
   * still shown above so the reader sees what the setting points at. */
  const offered = termRows.filter((term) => term.active !== false)

  const save = async () => {
    if (!chosen) return
    setBusy(true)
    setProblem(null)
    try {
      await editor.set(DEFAULT_TERMS_KEY, chosenId)
      await client.invalidateQueries()
      setChoice(null)
    } catch (cause) {
      const raw = cause instanceof Error ? cause.message : String(cause)
      setProblem(apiMessage(raw, language))
      await client.invalidateQueries()
    } finally {
      setBusy(false)
    }
  }

  const clear = async () => {
    setBusy(true)
    setProblem(null)
    try {
      await editor.clear(DEFAULT_TERMS_KEY)
      await client.invalidateQueries()
      setChoice(null)
    } catch (cause) {
      const raw = cause instanceof Error ? cause.message : String(cause)
      setProblem(apiMessage(raw, language))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <Card className="flex flex-col gap-3 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-0">
            <h2 className="m-0 text-sm font-semibold text-heading">{t('Default payment terms')}</h2>
            <p className="m-0 mt-0.5 text-[12.5px] leading-relaxed text-body">
              {t('The payment term that sets the due date of the invoices raised. Unset, each invoice carries the due date it was raised with.')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
          <span className="text-muted">{t('Current value')}:</span>
          {row.configured && chosen ? (
            <span className="font-medium text-heading">{termName(chosen)}</span>
          ) : row.configured ? (
            <span dir="ltr" className="font-mono">{String(row.value)}</span>
          ) : (
            <span className="text-muted">{t('Not configured')}</span>
          )}
        </div>

        {dueDate ? (
          <p className="m-0 text-[12.5px] text-body" data-testid="default-terms-preview">
            {t('An invoice raised today would be due on')}{' '}
            <span dir="ltr" className="font-medium text-heading">{formatDate(dueDate, language)}</span>
          </p>
        ) : (
          <p className="m-0 flex items-start gap-1.5 text-[12px] text-muted">
            <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0 text-salis-blue" />
            <span>{t('No default payment term: each invoice carries the due date it was raised with.')}</span>
          </p>
        )}

        {row.editable ? (
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={chosenId}
              onChange={(e) => setChoice(e.target.value)}
              aria-label={t('Default payment terms')}
              className="max-w-[300px]"
            >
              <option value="">{t('Choose a payment term')}</option>
              {offered.map((term) => {
                const id = rowId(term)
                return (
                  <option key={id} value={id}>
                    {termName(term)}
                  </option>
                )
              })}
            </Select>
            <Button size="sm" onClick={() => void save()} disabled={busy || !chosen}>
              {busy ? t('Saving…') : t('Save')}
            </Button>
            {row.configured ? (
              <Button size="sm" variant="ghost" onClick={() => void clear()} disabled={busy}>
                {t('Clear to not configured')}
              </Button>
            ) : null}
          </div>
        ) : (
          <p className="m-0 flex items-center gap-1.5 text-[12px] text-muted">
            <Icon name="Lock" size={13} className="flex-shrink-0" />
            {t('View only: changing this needs edit permission on')}{' '}
            <span dir="ltr" translate="no" className="font-mono">
              {(row.modules ?? [row.module]).join(' or ')}
            </span>
          </p>
        )}

        {problem ? (
          <p role="alert" className="m-0 text-[12px] font-medium text-salis-orange">
            {problem}
          </p>
        ) : null}
      </Card>
    </section>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-center justify-between border-b border-border/50 pb-3 last:border-0 last:pb-0">
      <span className="text-sm text-muted">{t(label)}</span>
      <span dir="ltr" className="font-mono text-sm font-medium text-heading">
        {value}
      </span>
    </div>
  )
}
