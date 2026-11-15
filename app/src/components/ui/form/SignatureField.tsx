import { useRef, useState } from 'react'
import { cn } from '@/lib/cn'
import { typedSignatureDataUrl } from '@/lib/signature-image'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Icon } from '../Icon'
import { Input } from '../Input'

/** Pointer drawing plus a keyboard-accessible typed alternative. A click does
 * not produce a signature: only actual pointer movement commits the PNG. The
 * backing bitmap has fixed dimensions, so responsive CSS scales it without
 * erasing the captured value. */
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
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef(false)
  const movedRef = useRef(false)
  const [typedName, setTypedName] = useState('')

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
    if (disabled) return
    const context = canvasRef.current?.getContext('2d')
    const point = pointFrom(event)
    if (!context || !point) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drawingRef.current = true
    movedRef.current = false
    const computed = getComputedStyle(canvasRef.current!)
    context.strokeStyle = computed.color
    context.lineWidth = 2.5
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.beginPath()
    context.moveTo(point.x, point.y)
  }

  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || disabled) return
    const context = canvasRef.current?.getContext('2d')
    const point = pointFrom(event)
    if (!context || !point) return
    context.lineTo(point.x, point.y)
    context.stroke()
    movedRef.current = true
  }

  function end() {
    if (!drawingRef.current) return
    drawingRef.current = false
    const canvas = canvasRef.current
    if (canvas && movedRef.current) {
      setTypedName('')
      onChange(canvas.toDataURL('image/png'))
      onBlur()
    }
    movedRef.current = false
  }

  function clear() {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height)
    setTypedName('')
    onChange('')
    onBlur()
  }

  function typeName(next: string) {
    setTypedName(next)
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height)
    onChange(typedSignatureDataUrl(next))
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <canvas
          ref={canvasRef}
          id={id}
          width={600}
          height={180}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onPointerLeave={end}
          aria-label={name}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cn(
            'h-[180px] w-full touch-none rounded border-[1.5px] border-dashed bg-inset text-salis-blue',
            'transition-all duration-200',
            disabled && 'cursor-not-allowed opacity-60',
            invalid ? 'border-2 border-salis-orange' : 'border-border-strong'
          )}
        />
        {value ? null : (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-muted">
            <Icon name="PenTool" size={22} />
            <span className="text-xs">{t('Tap to sign')}</span>
          </div>
        )}
      </div>
      <Input
        type="text"
        value={typedName}
        onChange={(event) => typeName(event.target.value)}
        onBlur={onBlur}
        disabled={disabled}
        invalid={invalid}
        maxLength={200}
        autoComplete="name"
        aria-label={t('Or type your full name')}
        aria-describedby={describedBy}
        placeholder={t('Or type your full name')}
      />
      <button
        type="button"
        onClick={clear}
        disabled={disabled || !value}
        className="flex h-[30px] cursor-pointer items-center gap-1.5 self-end rounded-md border border-border bg-transparent px-3 font-action text-xs text-muted transition-colors hover:border-salis-orange hover:text-salis-orange disabled:cursor-not-allowed disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
      >
        <Icon name="Eraser" size={13} />
        {t('Clear')}
      </button>
    </div>
  )
}
