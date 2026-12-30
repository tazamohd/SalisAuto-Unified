import { useId } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Icon } from '../Icon'
import { useSignaturePad } from '../signature-canvas'

/** A canvas-based signature pad. Shows a bordered drawing area where the user can
 *  sign with pointer events or the keyboard. Has a "Clear" button. Stores the
 *  result as a data URL string. If empty, shows placeholder text. */
export function SignatureField({
  id,
  name,
  disabled,
  value,
  invalid,
  onBlur,
  onChange,
  describedBy,
}: {
  id: string
  name: string
  disabled?: boolean
  value: string
  invalid?: boolean
  onBlur: () => void
  onChange: (dataUrl: string) => void
  describedBy?: string
}) {
  const { t } = usePreferences()
  const instructionsId = useId()

  /* The field's record is the image, not the path: the form carries a data
   * URL. The path is what the pad draws; the image is what the form keeps.
   * So the pad reports the path (which it draws) and the commit hands over
   * the canvas, which is read as the PNG the field stores. */
  const pad = useSignaturePad({
    onChange: (path) => {
      if (path) return
      onChange('')
      onBlur()
    },
    onCommit: (canvas) => {
      try {
        onChange(canvas.toDataURL('image/png'))
      } catch {
        /* A synthetic context cannot produce an image. The field stays empty,
         * which is honest: nothing was stored. */
        onChange('')
      }
      onBlur()
    },
    disabled,
  })

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <canvas
          ref={pad.attachCanvas}
          id={id}
          aria-label={name}
          /* The pad takes focus and the arrow keys, so it is a control and not
           * an image; the instructions beside it say what the keys do. */
          role="application"
          aria-describedby={[describedBy, instructionsId].filter(Boolean).join(' ') || undefined}
          aria-invalid={invalid || undefined}
          tabIndex={disabled ? -1 : 0}
          className={cn(
            'h-[180px] w-full touch-none rounded border-[1.5px] border-dashed bg-inset text-salis-blue',
            'transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
            disabled && 'cursor-not-allowed opacity-60',
            invalid ? 'border-2 border-salis-orange' : 'border-border-strong'
          )}
          {...pad.handlers}
        />
        {value ? null : (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-muted">
            <Icon name="PenTool" size={22} />
            <span className="text-xs">{t('Tap to sign')}</span>
          </div>
        )}
      </div>
      <p id={instructionsId} className="sr-only">
        {t(
          'Use the arrow keys to move the pen, Enter to place a point, and Escape to clear the signature.',
        )}
      </p>
      <button
        type="button"
        onClick={pad.clear}
        disabled={disabled || !value}
        className="flex h-[30px] cursor-pointer items-center gap-1.5 self-end rounded-md border border-border bg-transparent px-3 font-action text-xs text-muted transition-colors hover:border-salis-orange hover:text-salis-orange disabled:cursor-not-allowed disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
      >
        <Icon name="Eraser" size={13} />
        {t('Clear')}
      </button>
    </div>
  )
}
