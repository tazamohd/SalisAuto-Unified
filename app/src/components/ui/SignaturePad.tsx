import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Button } from './Button'
import { Icon } from './Icon'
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
 *  Pointer events are used over mouse + touch in parallel: one handler covers
 *  finger, stylus, and mouse, and the same `setPointerCapture` keeps the
 *  stroke alive when the pointer leaves the canvas mid-line. */
export function SignaturePad({
  onChange,
  hint = 'Tap or click to sign',
  height = 150,
  disabled = false,
  className,
}: SignaturePadProps) {
  const t = useT()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [path, setPath] = useState<string>('')
  const [hasInk, setHasInk] = useState(false)

  /** Convert a raw canvas-relative point into a stringified `L x y` segment,
   *  or the initial `M x y`. Coordinates are rounded to one decimal — finer
   *  precision does not survive screen rendering and bloats the path. */
  const fmt = (p: Point): string => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`

  const appendSegment = useCallback(
    (next: string) => {
      setPath((current) => {
        const updated = current ? `${current} ${next}` : next
        onChange(updated)
        return updated
      })
    },
    [onChange],
  )

  const drawSegment = useCallback((from: Point, to: Point) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    try {
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 2.2
      /* The canvas carries `text-salis-blue`, so its computed `color` is the
       * brand token resolved by the cascade — including whichever theme is
       * active. A 2D context cannot read a CSS variable itself, and spelling
       * the hex here as a fallback would fork the palette in a file the token
       * gate cannot keep honest. */
      ctx.strokeStyle = getComputedStyle(canvas).color
      ctx.beginPath()
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
      ctx.stroke()
    } catch {
      /* Synthetic context under jsdom. The path is still captured. */
    }
  }, [])

  /** Reset the canvas backing store to match its on-screen size at devicePixelRatio.
   *  Called on mount, on resize, and after clear — the standard canvas setup
   *  dance that keeps strokes from looking pixelated on retina displays. */
  const resetCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    canvas.width = Math.round(rect.width * dpr)
    canvas.height = Math.round(rect.height * dpr)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    /* jsdom returns a `CanvasRenderingContext2D` whose `setTransform` /
     * `clearRect` are no-ops without the `canvas` npm package. The component
     * still works under jsdom — the strokes are not rendered, but the path
     * is captured correctly because `appendSegment` does not depend on the
     * 2D context. */
    try {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, rect.width, rect.height)
    } catch {
      /* Synthetic context — fine. */
    }
  }, [])

  useEffect(() => {
    resetCanvas()
    const handleResize = () => resetCanvas()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [resetCanvas])

  /** Replay the captured path after a clear-then-undo, so clearing then signing
   *  again produces one continuous stroke rather than two disjoint ones. */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !path) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    resetCanvas()
    const tokens = path.split(/(?=[ML])/).filter(Boolean)
    let cursor: Point | null = null
    for (const token of tokens) {
      const parts = token.trim().split(/\s+/).map(Number)
      if (parts[0] === undefined || Number.isNaN(parts[0])) continue
      if (parts[0] === 'M'.charCodeAt(0)) {
        cursor = { x: parts[1] ?? 0, y: parts[2] ?? 0 }
      } else if (parts[0] === 'L'.charCodeAt(0) && cursor) {
        const next = { x: parts[1] ?? 0, y: parts[2] ?? 0 }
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
    /* `setPointerCapture` is on real browsers and on jsdom's pointer-event
     * polyfill; both can be absent under synthetic test environments. The
     * capture just keeps the stroke alive when the pointer leaves the
     * canvas — the test environment fires `pointerup` directly, so skipping
     * the capture here is fine. */
    if (typeof canvasRef.current?.setPointerCapture === 'function') {
      canvasRef.current.setPointerCapture(event.pointerId)
    }
    const point = pointFromEvent(event)
    setIsDrawing(true)
    setHasInk(true)
    appendSegment(`M ${fmt(point)}`)
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!isDrawing || disabled) return
    const point = pointFromEvent(event)
    drawSegment(lastPoint.current ?? point, point)
    lastPoint.current = point
    appendSegment(`L ${fmt(point)}`)
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!isDrawing) return
    setIsDrawing(false)
    lastPoint.current = null
    if (typeof canvasRef.current?.releasePointerCapture === 'function') {
      canvasRef.current.releasePointerCapture(event.pointerId)
    }
  }

  function handleClear() {
    setPath('')
    setHasInk(false)
    resetCanvas()
    onChange('')
  }

  const lastPoint = useRef<Point | null>(null)

  return (
    <div className={className}>
      <div
        className={
          'relative overflow-hidden rounded-xl border border-dashed bg-inset ' +
          (disabled ? 'cursor-not-allowed opacity-60' : 'cursor-crosshair') +
          ' ' +
          (hasInk ? 'border-salis-blue' : 'border-border-strong')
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
