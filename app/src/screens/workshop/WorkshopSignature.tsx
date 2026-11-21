import { useId, useState } from 'react'
import { DATE_TIME, formatDate } from '@/lib/format'
import { useNavigate } from 'react-router'
import { cn } from '@/lib/cn'
import { Bilingual } from '@/components/ui/Bilingual'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { formatSar, parseSar } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { RepositoryError } from '@/data/repository'
import { useSignaturePad } from '@/components/ui/signature-canvas'
import { uploadDeliverySignature } from './delivery-api'
import { useJobStage } from './useJobStage'
import { StageNotice } from './StageNotice'
import { InfoField, StageActions, StageHeader, StagePanel } from './StageFrame'

/** The live invoice row carries the total the server computed (F-029); the
 *  fixture row carries only the pre-formatted `amount`. */
type Invoice = RowOf<'invoices'> & { _id?: string; totalHalalas?: number }

/** Customer e-signature on handover (Sprint 2, P0 backlog item 4).
 *
 *  The design showed a "tap to sign" placeholder; this captures an actual
 *  signature on a canvas and uploads it as a real PNG through
 *  `POST /job-cards/:id/delivery-signoff` — a handover record with no
 *  signature in it isn't a handover record. A second signature for the same
 *  job is refused by the server (already captured), which this screen
 *  treats as success rather than an error: the record exists either way, so
 *  the customer moves on to `WorkshopDelivery` exactly as if this were the
 *  first submission. The job summary above it is real: the job card,
 *  customer, vehicle and service come from `jobs`, and the total from the
 *  invoice raised for this job card, same as `WorkshopDelivery` reads it. */
export function WorkshopSignature() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const stage = useJobStage()
  const instructionsId = useId()
  const [agreed, setAgreed] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  /* The pad draws and captures the signature; the screen uploads the canvas
   * as a PNG. The pad is the shared one — the same sizing, the same device
   * pixel ratio, the same resize behaviour and the same keyboard path as the
   * customer's own approval screen — so a signature captured at the counter
   * is the same artefact as one signed at home. */
  const pad = useSignaturePad({
    onChange: () => {
      /* The image is read on commit; the path is the pad's own record. */
    },
    disabled: submitting,
  })
  const hasSignature = pad.hasInk

  const invoices = useCollection('invoices', { filter: { jobCardId: stage.job?._id ?? '' } })
  const invoice = ((invoices.data ?? []) as readonly Invoice[])[0]
  const totalSar = invoice
    ? invoice.totalHalalas != null
      ? invoice.totalHalalas / 100
      : parseSar(invoice.amount)
    : null
  const signedAt = formatDate(new Date(), language, DATE_TIME)

  const ready = hasSignature && agreed && !submitting

  function canvasToPng(): Promise<Blob | null> {
    return new Promise((resolve) => {
      const canvas = pad.canvasRef.current
      if (!canvas) {
        resolve(null)
        return
      }
      canvas.toBlob((blob) => resolve(blob), 'image/png')
    })
  }

  async function confirm() {
    if (!ready || !stage.job) return
    const jobId = stage.job.id
    setSubmitting(true)
    try {
      const blob = await canvasToPng()
      if (!blob) throw new Error('Could not read the signature canvas.')
      await uploadDeliverySignature(jobId, blob)
      toast.show({ title: t('Signature captured'), description: t('Ready for Delivery') })
      navigate(`/workshop-delivery?id=${encodeURIComponent(jobId)}`)
    } catch (cause) {
      if (cause instanceof RepositoryError && cause.code === 'conflict') {
        /* A signature already exists for this job — the record is there
         * either way, so this is not a failure from the customer's side. */
        toast.show({ title: t('Signature captured'), description: t('Ready for Delivery') })
        navigate(`/workshop-delivery?id=${encodeURIComponent(jobId)}`)
        return
      }
      const message = cause instanceof RepositoryError ? cause.message : t('The signature could not be saved.')
      toast.show({ title: t('Signature not saved'), description: message, error: true })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <StageHeader stage="Delivery" title="Customer Signature" titleEn="Customer Signature" job={stage.job} />

      <StageNotice stage={stage} />

      <StagePanel icon="FileText" title="Job Summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <InfoField label={t('Service')} value={stage.job?.svc ? t(stage.job.svc) : '—'} />
          {/* The customer is asked to accept this total, so an unfinished or
            * failed read must not read as "No invoice yet". */}
          <InfoField
            label={t('Total Amount')}
            value={
              invoices.isLoading
                ? t('Loading...')
                : invoices.isError
                  ? '—'
                  : totalSar != null
                    ? formatSar(totalSar)
                    : t('No invoice yet')
            }
            code={totalSar != null && !invoices.isLoading && !invoices.isError}
          />
          <InfoField label={t('Date & Time')} value={signedAt} code />
        </div>
        {/* The invoice read's own states (BLK-013 pack U). A failed read used
          * to print "No invoice yet" — a claim about the job the screen could
          * not make — and a job with no invoice now says what that means for
          * the signature. */}
        {invoices.isLoading ? (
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
            description={t('The customer can still sign for the work; the total appears here once an invoice is raised.')}
          />
        ) : null}
      </StagePanel>

      <StagePanel
        icon="PenTool"
        title="Sign Below"
        action={
          <Button variant="secondary" size="sm" onClick={pad.clear} disabled={!hasSignature}>
            <Icon name="Eraser" size={14} />
            {t('Clear')}
          </Button>
        }
      >
        <div className="relative">
          <canvas
            ref={pad.canvasRef}
            aria-label={t('Sign Below')}
            /* The pad takes focus and the arrow keys, so it is a control and
             * not a picture; the instructions beside it say what the keys do. */
            role="application"
            aria-describedby={instructionsId}
            tabIndex={submitting ? -1 : 0}
            className={`${isMobile ? 'h-[160px]' : 'h-[220px]'} w-full touch-none rounded-lg border-2 border-dashed border-border-strong bg-inset text-salis-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salis-blue`}
            {...pad.handlers}
          />
          {hasSignature ? null : (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-muted">
              <Icon name="PenTool" size={24} />
              <span className="text-sm">{t('Tap to sign')}</span>
            </div>
          )}
        </div>
        {/* What the keyboard does, for a customer who cannot draw with a
         *  pointer. Screen readers read it when the pad takes focus. */}
        <p id={instructionsId} className="sr-only">
          {t(
            'Use the arrow keys to move the pen, Enter to place a point, and Escape to clear the signature.',
          )}
        </p>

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
          <span className="text-sm text-body">
            {t('I authorize the work described above and accept the total amount.')}
          </span>
        </label>
      </StagePanel>

      <StageActions
        primary={
          <Button
            size="lg"
            className={isMobile ? 'flex-1' : 'min-w-[240px]'}
            onClick={() => void confirm()}
            loading={submitting}
            disabled={!ready && !submitting}
          >
            <Icon name="CheckCircle" size={18} />
            <Bilingual en="Confirm Signature" ar="تأكيد التوقيع" inline />
          </Button>
        }
      />
    </div>
  )
}
