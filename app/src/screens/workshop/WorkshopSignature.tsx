import { useState } from 'react'
import { DATE_TIME, formatDate } from '@/lib/format'
import { useNavigate, useSearchParams } from 'react-router'
import { cn } from '@/lib/cn'
import { Bilingual } from '@/components/ui/Bilingual'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { formatSar, parseSar } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { ClearSignature, HandoverStatement, SignatureField, useHandoverSignature } from './HandoverSignature'
import { useJobStage } from './useJobStage'
import { ChosenJob } from './ChosenJob'
import { StageNotice } from './StageNotice'
import { InfoField, StageActions, StageHeader, StagePanel } from './StageFrame'

/** The live invoice row carries the total the server computed (F-029); the
 *  fixture row carries only the pre-formatted `amount`. */
type Invoice = RowOf<'invoices'> & { _id?: string; totalHalalas?: number }

/** The customer's signature for the car, on a page of its own.
 *
 *  The delivery desk captures it in place now; this page stays for links that
 *  already point here, with the same pad, upload and sentence
 *  (`HandoverSignature.tsx`), so a signature means the same wherever it was
 *  given. A second signature for a card is refused by the server and the first
 *  is kept, and either way the reader goes on to `/workshop-delivery`. */
export function WorkshopSignature() {
  const [params] = useSearchParams()
  /* Opening another card through the address bar keeps the route mounted; the
   * key keeps one customer's ink off another customer's card. */
  return (
    <ChosenJob screen="signature">
      <SignatureForJob key={params.get('id') ?? ''} />
    </ChosenJob>
  )
}

function SignatureForJob() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const stage = useJobStage()
  const [agreed, setAgreed] = useState(false)
  const signature = useHandoverSignature(stage, (jobId) =>
    navigate(`/workshop-delivery?id=${encodeURIComponent(jobId)}`),
  )

  const jobCardId = stage.job?._id ?? ''
  const invoices = useCollection('invoices', { filter: { jobCardId } }, { enabled: Boolean(jobCardId) })
  const invoice = ((invoices.data ?? []) as readonly Invoice[])[0]
  /* The read waits for the card, so while the card loads it is not an answer. */
  const invoiceLoading = stage.loading || invoices.isLoading
  const totalSar = invoice
    ? invoice.totalHalalas != null
      ? invoice.totalHalalas / 100
      : parseSar(invoice.amount)
    : null
  const signedAt = formatDate(new Date(), language, DATE_TIME)

  const ready = signature.mayConfirm && signature.pad.hasInk && agreed && !signature.submitting

  return (
    <div className="flex flex-col gap-6">
      <StageHeader stage="Delivery" title="Customer Signature" titleEn="Customer Signature" job={stage.job} />

      <StageNotice stage={stage} />

      <StagePanel icon="FileText" title="Job Summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <InfoField label={t('Service')} value={stage.job?.svc ? t(stage.job.svc) : '—'} />
          {/* An unfinished or failed read must not read as "No invoice yet". */}
          <InfoField
            label={t('Total Amount')}
            value={
              invoiceLoading
                ? t('Loading...')
                : invoices.isError
                  ? '—'
                  : totalSar != null
                    ? formatSar(totalSar)
                    : t('No invoice yet')
            }
            code={totalSar != null && !invoiceLoading && !invoices.isError}
          />
          <InfoField label={t('Date & Time')} value={signedAt} code />
        </div>
        {/* The invoice read's own states (BLK-013 pack U). A failed read used
          * to print "No invoice yet" — a claim about the job the screen could
          * not make — and a job with no invoice now says what that means for
          * the signature. */}
        {invoiceLoading ? (
          <Loading inline label="Loading invoice..." className="mt-3" />
        ) : invoices.isError ? (
          <ErrorState
            title={t('The invoice could not be loaded')}
            description={invoices.error?.message}
            onRetry={() => void invoices.refetch()}
          />
        ) : !invoice && stage.job ? (
          <EmptyState
            icon="ReceiptText"
            title={t('No invoice raised for this job yet')}
            description={t('The customer can still sign for the vehicle; the total appears here once an invoice is raised.')}
          />
        ) : null}
      </StagePanel>

      <StagePanel
        icon="PenTool"
        title="Sign Below"
        action={<ClearSignature signature={signature} />}
      >
        <SignatureField signature={signature} className={isMobile ? 'h-[160px]' : 'h-[220px]'}>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={agreed}
            onChange={() => setAgreed((v) => !v)}
            className="peer sr-only"
          />
          <span
            aria-hidden
            className={cn(
              'flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md transition-colors duration-200 motion-reduce:transition-none',
              'peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-salis-blue',
              agreed
                ? 'border-none bg-salis-blue text-white'
                : 'border-2 border-border-strong bg-inset text-transparent'
            )}
          >
            <Icon name="Check" size={14} strokeWidth={3} />
          </span>
          <HandoverStatement />
        </label>
        </SignatureField>
      </StagePanel>

      <StageActions
        primary={
          <Button
            size="lg"
            className={isMobile ? 'flex-1' : 'min-w-[240px]'}
            onClick={() => void signature.confirm()}
            loading={signature.submitting}
            disabled={!ready && !signature.submitting}
          >
            <Icon name="CheckCircle" size={18} />
            <Bilingual en="Confirm Signature" ar="تأكيد التوقيع" inline />
          </Button>
        }
      />
    </div>
  )
}
