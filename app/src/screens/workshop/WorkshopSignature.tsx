import { useState } from 'react'
import { DATE_TIME, formatDate } from '@/lib/format'
import { useNavigate } from 'react-router'
import { cn } from '@/lib/cn'
import { Bilingual } from '@/components/ui/Bilingual'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Tabs, Tab, TabList, TabPanel } from '@/components/ui/Tabs'
import { SignaturePad } from '@/components/ui/SignaturePad'
import { formatSar, parseSar } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { RepositoryError } from '@/data/repository'
import { drawnSignaturePng, typedSignaturePng } from '@/lib/signature-image'
import { hasSignatureStroke } from '@/lib/signature-path'
import { uploadDeliverySignature } from './delivery-api'
import { useJobStage } from './useJobStage'
import { StageNotice } from './StageNotice'
import { InfoField, StageActions, StageHeader, StagePanel } from './StageFrame'

/** The live invoice row carries the total the server computed (F-029); the
 *  fixture row carries only the pre-formatted `amount`. */
type Invoice = RowOf<'invoices'> & { _id?: string; totalHalalas?: number }

/** Customer e-signature on handover. Drawing and typing produce the same real
 * PNG upload, so keyboard users are not excluded from delivery sign-off. */
export function WorkshopSignature() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const stage = useJobStage()
  const [signatureMode, setSignatureMode] = useState<'drawn' | 'typed'>('drawn')
  const [drawnPath, setDrawnPath] = useState('')
  const [typedName, setTypedName] = useState('')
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
  const signatureReady = signatureMode === 'drawn' ? hasSignatureStroke(drawnPath) : typedName.trim().length > 0
  const ready = signatureReady && agreed && !submitting

  function clear() {
    if (signatureMode === 'drawn') setDrawnPath('')
    else setTypedName('')
  }

  async function confirm() {
    if (!ready || !stage.job) return
    const jobId = stage.job.id
    setSubmitting(true)
    try {
      const blob = signatureMode === 'drawn'
        ? await drawnSignaturePng(drawnPath)
        : await typedSignaturePng(typedName)
      if (!blob) throw new Error('Could not read the signature.')
      await uploadDeliverySignature(jobId, blob)
      toast.show({ title: t('Signature captured'), description: t('Ready for Delivery') })
      navigate(`/workshop-delivery?id=${encodeURIComponent(jobId)}`)
    } catch (cause) {
      if (cause instanceof RepositoryError && cause.code === 'conflict') {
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
          <Button variant="secondary" size="sm" onClick={clear} disabled={!signatureReady}>
            <Icon name="Eraser" size={14} />
            {t('Clear')}
          </Button>
        }
      >
        <Tabs value={signatureMode} onChange={(value) => setSignatureMode(value as 'drawn' | 'typed')} variant="pill">
          <TabList>
            <Tab id="drawn">{t('Draw')}</Tab>
            <Tab id="typed">{t('Type')}</Tab>
          </TabList>
          <TabPanel id="drawn">
            <SignaturePad onChange={setDrawnPath} hint={t('Tap to sign')} height={isMobile ? 160 : 220} />
          </TabPanel>
          <TabPanel id="typed">
            <div className="flex flex-col gap-3 rounded-xl border border-border-strong bg-inset p-4">
              <Input
                value={typedName}
                onChange={(event) => setTypedName(event.target.value)}
                placeholder={t('Type your full name')}
                maxLength={200}
                autoComplete="name"
                inputSize="md"
                aria-label={t('Full name')}
              />
              <p className="m-0 text-xs text-muted">
                {t('Your typed name and authorization below are captured as your signature.')}
              </p>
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

        <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={agreed}
            onChange={() => setAgreed((value) => !value)}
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
