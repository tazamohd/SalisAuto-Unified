import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Button } from './Button'
import { Icon } from './Icon'
import { hasSignatureStroke, parseSignaturePath } from '@/lib/signature-path'
import { useT } from '@/providers/PreferencesProvider'

export interface SignaturePadProps {
  /** Called whenever the captured path changes (including `''` when cleared). */
  onChange: (path: string) => void
  /** Visual hint shown when the pad is empty. */
  hint?: string
  /** Fixed height for the canvas. Width fills the container. */
  height?: number
  disabled?: boolean
  className?: string
}

interface Point {
  x: number
  y: number
}

/** A drawing surface that emits a replayable SVG path. Pointer-down alone is
 * not ink: the first real movement emits M + L together. A backing-store size
 * change erases a canvas, so it also clears the path and tells the parent that
 * the customer must sign again. */
export function SignaturePad({
  onChange,
  hint = 'Tap or click to sign',
  height = 150,
  disabled = false,
  className,
}: SignaturePadProps) {
  const t = useT()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const lastPoint = useRef<Point | null>(null)
  const strokeStarted = useRef(false)
  const pathRef = useRef('')
  const [isDrawing, setIsDrawing] = useState(false)
  const [path, setPath] = useState('')
  const [hasInk, setHasInk] = useState(false)
  pathRef.current = path

  const fmt = (point: Point): string => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`

  const drawSegment = useCallback((from: Point, to: Point) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return
    try {
      context.lineCap = 'round'
      context.lineJoin = 'round'
      context.lineWidth = 2.2
      context.strokeStyle = getComputedStyle(canvas).color
      context.beginPath()
      context.moveTo(from.x, from.y)
      context.lineTo(to.x, to.y)
      context.stroke()
    } catch {
      /* Synthetic context under jsdom. The path is still captured. */
    }
  }, [])

  const resetCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    const width = Math.round(rect.width * dpr)
    const height = Math.round(rect.height * dpr)
    const dimensionsChanged = canvas.width !== width || canvas.height !== height
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (context) {
      try {
        context.setTransform(dpr, 0, 0, dpr, 0, 0)
        context.clearRect(0, 0, rect.width, rect.height)
      } catch {
        /* Synthetic context — fine. */
      }
    }
    if (dimensionsChanged && pathRef.current) {
      pathRef.current = ''
      lastPoint.current = null
      strokeStarted.current = false
      setIsDrawing(false)
      setPath('')
      setHasInk(false)
      onChange('')
    }
  }, [onChange])

  useEffect(() => {
    resetCanvas()
    window.addEventListener('resize', resetCanvas)
    return () => window.removeEventListener('resize', resetCanvas)
  }, [resetCanvas])

  /* Replay valid vector commands after a resize that did not change the
   * backing-store dimensions, and after every captured segment. */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !path) return
    const commands = parseSignaturePath(path)
    if (!commands) return
    resetCanvas()
    let cursor: Point | null = null
    for (const item of commands) {
      if (item.command === 'M') {
        cursor = item
      } else if (cursor) {
        const next = { x: item.x, y: item.y }
        drawSegment(cursor, next)
        cursor = next
      }
    }
  }, [path, drawSegment, resetCanvas])

  function pointFromEvent(event: ReactPointerEvent<HTMLCanvasElement>): Point {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(rect.width, event.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, event.clientY - rect.top)),
    }
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (disabled) return
    event.preventDefault()
    if (typeof canvasRef.current?.setPointerCapture === 'function') {
      canvasRef.current.setPointerCapture(event.pointerId)
    }
    lastPoint.current = pointFromEvent(event)
    strokeStarted.current = false
    setIsDrawing(true)
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!isDrawing || disabled) return
    const from = lastPoint.current
    const to = pointFromEvent(event)
    if (!from || (from.x === to.x && from.y === to.y)) return
    drawSegment(from, to)
    const startsStroke = !strokeStarted.current
    strokeStarted.current = true
    setPath((current) => {
      const segment = startsStroke ? `M ${fmt(from)} L ${fmt(to)}` : `L ${fmt(to)}`
      const updated = current ? `${current} ${segment}` : segment
      onChange(updated)
      return updated
    })
    lastPoint.current = to
    setHasInk(true)
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!isDrawing) return
    setIsDrawing(false)
    lastPoint.current = null
    strokeStarted.current = false
    if (typeof canvasRef.current?.releasePointerCapture === 'function') {
      canvasRef.current.releasePointerCapture(event.pointerId)
    }
  }

  function handleClear() {
    lastPoint.current = null
    strokeStarted.current = false
    pathRef.current = ''
    setIsDrawing(false)
    setPath('')
    setHasInk(false)
    resetCanvas()
    onChange('')
  }

  return (
    <div className={className}>
      <div
        className={
          'relative overflow-hidden rounded-xl border border-dashed bg-inset ' +
          (disabled ? 'cursor-not-allowed opacity-60' : 'cursor-crosshair') +
          ' ' +
          (hasInk && hasSignatureStroke(path) ? 'border-salis-blue' : 'border-border-strong')
        }
        style={{ height }}
      >
        <canvas
          ref={canvasRef}
          aria-label={t('Signature pad')}
          role="img"
          className="absolute inset-0 h-full w-full touch-none text-salis-blue"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerUp}
        />
        {!hasInk ? (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted">
            <Icon name="PenTool" size={22} className="opacity-60" />
            <p className="text-[12.5px] font-medium">{hint}</p>
          </div>
        ) : null}
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleClear}
          disabled={!hasInk || disabled}
          className="text-muted hover:text-salis-orange"
        >
          <Icon name="Eraser" size={13} />
          Clear
        </Button>
        <p className="inline-flex items-center gap-1.5 text-[11px] text-muted">
          <Icon name="Lock" size={11} className="text-salis-blue" />
          Legally binding e-signature
        </p>
      </div>
    </div>
  )
}
