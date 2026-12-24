import { useId } from 'react'
import { Button } from './Button'
import { Icon } from './Icon'
import { useT } from '@/providers/PreferencesProvider'
import { useSignaturePad } from './signature-canvas'

export interface SignaturePadProps {
  /** Called whenever the captured path changes (including `''` when cleared). */
  onChange: (path: string) => void
  /** Visual hint shown when the pad is empty. */
  hint?: string
  /** Fixed height for the canvas. Width fills the container. */
  height?: number
  disabled?: boolean
  /** Names the pad for a link to it, and the text that describes what is wrong. */
  id?: string
  describedBy?: string
  /** What signing here means, already translated. */
  note?: string
  className?: string
}

/** A drawing surface that captures finger / mouse / pen input and emits an
 *  SVG path string. The path is the only output: the server stores it as the
 *  customer's signature, and the customer signs again rather than the canvas
 *  carrying state the parent cannot read.
 *
 *  Why SVG `d` and not a base64 PNG:
 *    - `d` is text. Two signatures that look the same produce the same string
 *      modulo tiny jitter; a PNG would be larger and noisier.
 *    - The schema caps the path at 8 KB; a single continuous stroke stays well
 *      under that even with sensible precision.
 *    - The drawing is replayable — a future "show me what they signed" surface
 *      renders the SVG path on a `<path d={…}>`. A PNG cannot be re-rendered
 *      losslessly.
 *
 *  The drawing itself — the sizing, the device pixel ratio, the resize, and
 *  the keyboard — is `useSignaturePad`, shared with the handover pad and the
 *  form field so all three capture a signature the same way.
 */
export function SignaturePad({
  onChange,
  hint = 'Tap or click to sign',
  height = 150,
  disabled = false,
  id,
  describedBy,
  note,
  className,
}: SignaturePadProps) {
  const t = useT()
  const instructionsId = useId()
  const pad = useSignaturePad({ onChange, disabled })

  return (
    <div className={className}>
      <div
        className={
          'relative overflow-hidden rounded-xl border border-dashed bg-inset ' +
          (disabled ? 'cursor-not-allowed opacity-60' : 'cursor-crosshair') +
          ' ' +
          (pad.hasInk ? 'border-salis-blue' : 'border-border-strong')
        }
        style={{ height }}
      >
        <canvas
          ref={pad.attachCanvas}
          id={id}
          aria-label={t('Signature pad')}
          /* The pad is a control, not a picture: it takes focus and the arrow
           * keys, so it is announced as an application with its instructions
           * beside it rather than as an image that cannot be operated. */
          role="application"
          aria-describedby={describedBy ? `${describedBy} ${instructionsId}` : instructionsId}
          tabIndex={disabled ? -1 : 0}
          className="absolute inset-0 h-full w-full touch-none text-salis-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
          {...pad.handlers}
        />
        {!pad.hasInk ? (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted">
            <Icon name="PenTool" size={22} className="opacity-60" />
            <p className="text-[12.5px] font-medium">{hint}</p>
          </div>
        ) : null}
      </div>
      {/* What the keyboard does, for a customer who cannot draw with a
       *  pointer. Screen readers read it when the pad takes focus. */}
      <p id={instructionsId} className="sr-only">
        {t(
          'Use the arrow keys to move the pen, Enter to place a point, and Escape to clear the signature.',
        )}
      </p>
      <div className="mt-2 flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={pad.clear}
          disabled={!pad.hasInk || disabled}
          className="text-muted hover:text-salis-orange"
        >
          <Icon name="Eraser" size={13} />
          {t('Clear')}
        </Button>
        <p className="inline-flex items-center gap-1.5 text-[11px] text-muted">
          <Icon name="Lock" size={11} className="flex-shrink-0 text-salis-blue" />
          {note ?? t('Legally binding e-signature')}
        </p>
      </div>
    </div>
  )
}
