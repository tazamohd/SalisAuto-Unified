import { useRef, useState } from 'react'
import { DATE_TIME, formatDate } from '@/lib/format'
import { useNavigate } from 'react-router'
import { cn } from '@/lib/cn'
import { Bilingual } from '@/components/ui/Bilingual'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { formatSar, parseSar } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { RepositoryError } from '@/data/repository'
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
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [hasSignature, setHasSignature] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const invoices = useCollection('invoices', { filter: { jobCardId: stage.job?._id ?? '' } })
  const invoice = ((invoices.data ?? []) as readonly Invoice[])[0]
  const totalSar = invoice
    ? invoice.totalHalalas != null
      ? invoice.totalHalalas / 100
      : parseSar(invoice.amount)
    : null
  const signedAt = formatDate(new Date(), language, DATE_TIME)

  function pointFrom(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    }
  }

  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    const context = canvasRef.current?.getContext('2d')
    const point = pointFrom(event)
    if (!context || !point) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drawing.current = true
    context.strokeStyle = getComputedStyle(canvasRef.current!).getPropertyValue('--salis-blue').trim() || 'var(--salis-blue)'
    context.lineWidth = 2.5
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.beginPath()
    context.moveTo(point.x, point.y)
  }

  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return
    const context = canvasRef.current?.getContext('2d')
    const point = pointFrom(event)
    if (!context || !point) return
    context.lineTo(point.x, point.y)
    context.stroke()
    setHasSignature(true)
  }

  function end() {
    drawing.current = false
  }

  function clear() {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    context.clearRect(0, 0, canvas.width, canvas.height)
    setHasSignature(false)
  }

  const ready = hasSignature && agreed && !submitting

  function canvasToPng(): Promise<Blob | null> {
    return new Promise((resolve) => {
      const canvas = canvasRef.current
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
          <Button variant="secondary" size="sm" onClick={clear} disabled={!hasSignature}>
            <Icon name="Eraser" size={14} />
            {t('Clear')}
          </Button>
        }
      >
        <div className="relative">
          <canvas
            ref={canvasRef}
            width={isMobile ? 400 : 800}
            height={isMobile ? 160 : 220}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onPointerLeave={end}
            aria-label={t('Sign Below')}
            className={`${isMobile ? 'h-[160px]' : 'h-[220px]'} w-full touch-none rounded-lg border-2 border-dashed border-border-strong bg-inset`}
          />
          {hasSignature ? null : (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-muted">
              <Icon name="PenTool" size={24} />
              <span className="text-sm">{t('Tap to sign')}</span>
            </div>
          )}
        </div>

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
