import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { cn } from '@/lib/cn'
import { BiLabel, useBiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { useSignaturePad, type SignaturePadSurface } from '@/components/ui/signature-canvas'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { queryKeys } from '@/data/useCollection'
import { RepositoryError } from '@/data/repository'
import { serverMessage, uploadDeliverySignature } from './delivery-api'
import type { JobStageValue } from './useJobStage'

/** The customer's signature for the car, captured the same way on the delivery
 *  desk and on `/workshop-signature`: one pad, one upload and one sentence, so
 *  every signature confirms the same thing. */

/** Stages the card has reached the desk by. The signature says the customer
 *  received the vehicle, which cannot be true of a card still in the shop. */
const AT_THE_DESK = new Set(['delivery', 'invoiced', 'closed'])

export interface HandoverSignature {
  pad: SignaturePadSurface
  submitting: boolean
  /** There is a card to sign for and it has reached the desk. */
  mayConfirm: boolean
  /** The card has loaded and is still at an earlier stage. */
  tooEarly: boolean
  confirm: () => Promise<void>
}

export function useHandoverSignature(stage: JobStageValue, onCaptured: (jobId: string) => void): HandoverSignature {
  const { t, language } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [submitting, setSubmitting] = useState(false)
  /* An upload that finishes after the reader opened another card must not act
   * on the screen they are now looking at. */
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const pad = useSignaturePad({
    onChange: () => {
      /* The image is read when it is confirmed; the path is the pad's own. */
    },
    disabled: submitting,
  })

  const atDesk = AT_THE_DESK.has(stage.job?.stage ?? '')
  const mayConfirm = stage.ready && Boolean(stage.job) && atDesk

  function canvasToPng(): Promise<Blob | null> {
    return new Promise((resolve) => {
      const canvas = pad.canvasRef.current
      if (!canvas) resolve(null)
      else canvas.toBlob((blob) => resolve(blob), 'image/png')
    })
  }

  async function confirm() {
    if (!mayConfirm || !pad.hasInk || submitting || !stage.job) return
    const jobId = stage.job.id
    setSubmitting(true)
    try {
      const blob = await canvasToPng()
      if (!blob) throw new Error('empty canvas')
      await uploadDeliverySignature(jobId, blob)
      toast.show({ title: t('Signature captured'), description: jobId })
    } catch (cause) {
      if (!(cause instanceof RepositoryError && cause.code === 'conflict')) {
        toast.show({
          title: t('Signature not saved'),
          description: serverMessage(cause, language, t('The signature could not be saved.')),
          error: true,
        })
        if (mounted.current) setSubmitting(false)
        return
      }
      /* Someone else captured one first. The card is signed for, but not with
       * what was just drawn, so say which one is kept. */
      toast.show({
        title: t('Already signed'),
        description: t('A signature was already saved on this job card. That one is kept.'),
      })
    }
    /* Signing a paid card closes it (D-218), so the card is read again too. */
    await Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.all('deliverySignoffs') }),
      client.invalidateQueries({ queryKey: queryKeys.all('jobs') }),
    ])
    if (!mounted.current) return
    setSubmitting(false)
    onCaptured(jobId)
  }

  return { pad, submitting, mayConfirm, tooEarly: Boolean(stage.job) && !stage.loading && !atDesk, confirm }
}

/** The dashed pad with its prompt, its keyboard help and, under it, the
 *  sentence being signed. */
export function SignatureField({
  signature,
  className,
  children,
}: {
  signature: HandoverSignature
  /** The pad's height. */
  className?: string
  /** What stands in for the plain sentence — the page's tick-box carries it. */
  children?: ReactNode
}) {
  const { t } = usePreferences()
  const name = useBiLabel('Sign here')
  const id = useId()
  const { pad, submitting } = signature
  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <canvas
          ref={pad.canvasRef}
          aria-label={name.both}
          /* The pad takes focus and the arrow keys, so it is a control and
           * not a picture; the text it is described by says what they do. */
          role="application"
          aria-describedby={`${id}-statement ${id}-keys`}
          tabIndex={submitting ? -1 : 0}
          className={cn(
            'block w-full touch-none rounded-lg border border-dashed border-border-strong bg-inset text-salis-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
            className ?? 'h-[120px]',
          )}
          {...pad.handlers}
        />
        {pad.hasInk ? null : (
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted">
            {name.both}
          </span>
        )}
      </div>
      <p id={`${id}-keys`} className="sr-only">
        {t('Use the arrow keys to move the pen, Enter to place a point, and Escape to clear the signature.')}
      </p>
      <div id={`${id}-statement`}>{children ?? <HandoverStatement />}</div>
      {signature.tooEarly ? (
        <p className="m-0 flex items-center gap-1.5 text-xs font-semibold text-orange-ink">
          <Icon name="AlertTriangle" size={14} className="flex-shrink-0" />
          {t('The customer signs once the vehicle reaches delivery.')}
        </p>
      ) : null}
    </div>
  )
}

/** What the customer confirms by signing, in both languages. */
export function HandoverStatement() {
  return <BiLabel label="I confirm I received the vehicle in good condition" size="sm" />
}

/** Clears the pad so the customer can start again. */
export function ClearSignature({ signature }: { signature: HandoverSignature }) {
  const { t } = usePreferences()
  return (
    <Button variant="secondary" size="sm" onClick={signature.pad.clear} disabled={!signature.pad.hasInk || signature.submitting}>
      <Icon name="Eraser" size={14} />
      {t('Clear')}
    </Button>
  )
}
