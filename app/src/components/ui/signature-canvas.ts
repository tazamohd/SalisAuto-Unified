import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefCallback,
} from 'react'

/** The drawing surface behind every signature pad.
 *
 *  Three screens capture a signature — the customer's estimate approval, the
 *  workshop handover, and the forms that carry a `signature` field — and they
 *  used to capture it three different ways, with two different sets of bugs.
 *  This module is the one way.
 *
 *  **The backing store follows the box.** A canvas has a CSS box (the size the
 *  browser lays it out) and a backing store (the pixels it draws into), and
 *  they are not the same size. A fixed store behind a fluid box stretches the
 *  signature: the pointer position is divided by the CSS box and multiplied by
 *  the store, so a 600 × 180 store under a 900 × 180 box comes out squeezed
 *  on one axis, and the PNG the server stores is a signature nobody gave.
 *  The store here is the box, at the device pixel ratio, so the strokes are
 *  where the customer put them and the image is not stretched.
 *
 *  **A resize keeps the signature.** The store is re-made when the box
 *  changes — a window resized, a tablet rotated, a phone keyboard opened — and
 *  the ink is replayed into the new store. Clearing the store on a resize and
 *  not redrawing is how a signature vanishes from the screen while the record
 *  still holds it: the customer signs, turns the tablet, and is looking at an
 *  empty pad that still says "signed".
 *
 *  **The ink is drawn incrementally.** Each sample draws one segment. The
 *  whole path is replayed only when the store is re-made, because replaying
 *  it on every sample re-draws the entire signature for every point of it.
 *
 *  **It can be signed without a pointer.** The canvas is focusable and the
 *  arrow keys move a pen, Enter places a point and Escape clears. A
 *  signature that can only be given by dragging a finger is not available to
 *  everyone who has to give one, and a customer who cannot sign is a customer
 *  who does not get their car back.
 *
 *  The path is the source of truth and the output: an SVG `d` string, so the
 *  same signature can be re-rendered losslessly and compared. The canvas is
 *  what the customer sees.
 */

export interface SignaturePadOptions {
  /** Called with the path as it is drawn, and with `''` when it is cleared. */
  onChange: (path: string) => void
  /**
   * Called when the customer lifts the pointer, or places the last keyboard
   * point — the moment the signature is finished. The canvas is handed over
   * so a caller that stores an image (the handover upload, the form field)
   * can read it, and it is the canvas, not the path, that becomes the record.
   */
  onCommit?: (canvas: HTMLCanvasElement) => void
  disabled?: boolean
}

export interface SignaturePadSurface {
  /** The `ref` of the canvas element. It sizes the canvas whenever one is
   *  attached, so a pad drawn only after its screen has loaded is sized too. */
  attachCanvas: RefCallback<HTMLCanvasElement>
  /** The canvas on screen, or null. Callers that store a PNG read it here. */
  getCanvas: () => HTMLCanvasElement | null
  /** Whether anything has been drawn. */
  hasInk: boolean
  /** Clears the ink, the path and the canvas. */
  clear: () => void
  /** The handlers to spread onto the canvas element. */
  handlers: {
    onPointerDown: (event: ReactPointerEvent<HTMLCanvasElement>) => void
    onPointerMove: (event: ReactPointerEvent<HTMLCanvasElement>) => void
    onPointerUp: (event: ReactPointerEvent<HTMLCanvasElement>) => void
    onPointerCancel: (event: ReactPointerEvent<HTMLCanvasElement>) => void
    onPointerLeave: (event: ReactPointerEvent<HTMLCanvasElement>) => void
    onKeyDown: (event: ReactKeyboardEvent<HTMLCanvasElement>) => void
  }
}

interface Point {
  x: number
  y: number
}

/** How far the pen moves per arrow press, in CSS pixels. A signature is drawn
 *  slowly; a pen that jumps 40 px per press is not a signature. */
const KEY_STEP = 4
/** The same with Shift held, for the long strokes across the pad. */
const KEY_STEP_FAST = 16

/** Coordinates are rounded to one decimal — finer precision does not survive
 *  screen rendering and bloats the path. */
const fmt = (p: Point): string => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`

/** Draw one segment of the path. Purely visual: the path string is the
 *  record, and this is what the customer sees of it. */
function drawSegment(ctx: CanvasRenderingContext2D, from: Point, to: Point, color: string): void {
  try {
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 2.2
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x, to.y)
    ctx.stroke()
  } catch {
    /* A synthetic context under jsdom. The path is still captured. */
  }
}

/** Replay a whole path into the current store. Used when the store is
 *  re-made, and nowhere else.
 *
 *  The path is `M x y L x y L x y …`, so the command is the first character
 *  and the numbers are the rest. Reading the command with `Number()` — which
 *  is what the first version of this did — yields `NaN` for `M` and `L`, so
 *  every token was skipped and the replay drew nothing: the signature
 *  survived a resize as a path and vanished from the screen. */
function replayPath(ctx: CanvasRenderingContext2D, path: string, color: string): void {
  const tokens = path.split(/(?=[ML])/).filter(Boolean)
  let cursor: Point | null = null
  for (const token of tokens) {
    const trimmed = token.trim()
    const command = trimmed[0]
    const numbers = trimmed
      .slice(1)
      .trim()
      .split(/\s+/)
      .map(Number)
      .filter((n) => !Number.isNaN(n))
    if (command === 'M') {
      cursor = { x: numbers[0] ?? 0, y: numbers[1] ?? 0 }
    } else if (command === 'L' && cursor) {
      const next = { x: numbers[0] ?? 0, y: numbers[1] ?? 0 }
      drawSegment(ctx, cursor, next, color)
      cursor = next
    }
  }
}

export function useSignaturePad({
  onChange,
  onCommit,
  disabled = false,
}: SignaturePadOptions): SignaturePadSurface {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const observerRef = useRef<ResizeObserver | null>(null)
  const pathRef = useRef('')
  const drawingRef = useRef(false)
  const lastPointRef = useRef<Point | null>(null)
  const penRef = useRef<Point | null>(null)
  const [hasInk, setHasInk] = useState(false)

  /** The colour the ink is drawn in. The canvas carries the brand colour as
   *  its computed `color`, so the active theme is what is drawn; a 2D context
   *  cannot read a CSS variable, and spelling the hex here would fork the
   *  palette in a file the token gate cannot keep honest. */
  const inkColor = (): string => {
    const canvas = canvasRef.current
    if (!canvas) return ''
    try {
      return getComputedStyle(canvas).color
    } catch {
      return ''
    }
  }

  const append = useCallback(
    (segment: string) => {
      pathRef.current = pathRef.current ? `${pathRef.current} ${segment}` : segment
      setHasInk(true)
      onChange(pathRef.current)
    },
    [onChange],
  )

  const context = useCallback((): CanvasRenderingContext2D | null => {
    const canvas = canvasRef.current
    if (!canvas) return null
    return canvas.getContext('2d')
  }, [])

  /** Re-make the backing store to the size of the box, at the device pixel
   *  ratio, and replay the ink into it. */
  const syncStore = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    /* A box of zero is a canvas that is not laid out yet (or a test
     * environment that does not lay out at all). Sizing to zero would make
     * the store zero and lose the ink for good. */
    if (!rect.width || !rect.height) return
    const dpr = window.devicePixelRatio || 1
    const width = Math.round(rect.width * dpr)
    const height = Math.round(rect.height * dpr)
    if (canvas.width === width && canvas.height === height) return
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    try {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, rect.width, rect.height)
      replayPath(ctx, pathRef.current, inkColor())
    } catch {
      /* A synthetic context — the path is the record anyway. */
    }
  }, [])

  useEffect(() => {
    const onWindowResize = () => syncStore()
    window.addEventListener('resize', onWindowResize)
    return () => window.removeEventListener('resize', onWindowResize)
  }, [syncStore])

  /* Sizing follows the canvas, not the mount of the component that owns this
   * hook: the delivery desk calls the hook while it is still loading and draws
   * the canvas later, and a canvas nobody sized keeps the browser's 300 × 150
   * store, which stretches the signature and cuts off what passes its edge. */
  const attachCanvas = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      observerRef.current?.disconnect()
      observerRef.current = null
      canvasRef.current = canvas
      if (!canvas) return
      syncStore()
      /* A box that changes without a window resize — a panel opening, a
       * sidebar collapsing, a tablet rotating — changes the store too. */
      if (typeof ResizeObserver === 'undefined') return
      observerRef.current = new ResizeObserver(() => syncStore())
      observerRef.current.observe(canvas)
    },
    [syncStore],
  )
  const getCanvas = useCallback(() => canvasRef.current, [])

  /** The point under the pointer, in the canvas's own CSS pixels. */
  const pointFromEvent = (event: ReactPointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(rect.width, event.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, event.clientY - rect.top)),
    }
  }

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      if (disabled) return
      event.preventDefault()
      /* `setPointerCapture` keeps the stroke alive when the pointer leaves the
       * canvas mid-line. It is absent in some test environments, and the
       * stroke survives without it. */
      if (typeof canvasRef.current?.setPointerCapture === 'function') {
        canvasRef.current.setPointerCapture(event.pointerId)
      }
      const point = pointFromEvent(event)
      drawingRef.current = true
      lastPointRef.current = point
      penRef.current = point
      append(`M ${fmt(point)}`)
    },
    [append, disabled],
  )

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      if (!drawingRef.current || disabled) return
      const point = pointFromEvent(event)
      const ctx = context()
      if (ctx) drawSegment(ctx, lastPointRef.current ?? point, point, inkColor())
      lastPointRef.current = point
      penRef.current = point
      append(`L ${fmt(point)}`)
    },
    [append, context, disabled],
  )

  const handlePointerUp = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      if (!drawingRef.current) return
      drawingRef.current = false
      lastPointRef.current = null
      if (typeof canvasRef.current?.releasePointerCapture === 'function') {
        canvasRef.current.releasePointerCapture(event.pointerId)
      }
      if (canvasRef.current) onCommit?.(canvasRef.current)
    },
    [onCommit],
  )

  const clear = useCallback(() => {
    pathRef.current = ''
    drawingRef.current = false
    lastPointRef.current = null
    penRef.current = null
    setHasInk(false)
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (canvas && ctx) {
      try {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
      } catch {
        /* Synthetic context. */
      }
    }
    onChange('')
  }, [onChange])

  /** The pen, moved by the arrow keys. It starts in the middle of the pad, so
   *  the first key press lands somewhere a person would have signed. */
  const movePen = useCallback(
    (dx: number, dy: number) => {
      const canvas = canvasRef.current
      const rect = canvas?.getBoundingClientRect()
      const width = rect?.width ?? 0
      const height = rect?.height ?? 0
      const current = penRef.current ?? { x: width / 2, y: height / 2 }
      const next = {
        x: Math.max(0, Math.min(width, current.x + dx)),
        y: Math.max(0, Math.min(height, current.y + dy)),
      }
      penRef.current = next
      lastPointRef.current = next
    },
    [],
  )

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLCanvasElement>) => {
      if (disabled) return
      const step = event.shiftKey ? KEY_STEP_FAST : KEY_STEP
      switch (event.key) {
        case 'ArrowLeft':
          movePen(-step, 0)
          break
        case 'ArrowRight':
          movePen(step, 0)
          break
        case 'ArrowUp':
          movePen(0, -step)
          break
        case 'ArrowDown':
          movePen(0, step)
          break
        case 'Enter':
        case ' ': {
          event.preventDefault()
          const canvas = canvasRef.current
          const rect = canvas?.getBoundingClientRect()
          const point = penRef.current ?? { x: (rect?.width ?? 0) / 2, y: (rect?.height ?? 0) / 2 }
          penRef.current = point
          if (drawingRef.current) {
            const ctx = context()
            if (ctx) drawSegment(ctx, lastPointRef.current ?? point, point, inkColor())
            append(`L ${fmt(point)}`)
          } else {
            drawingRef.current = true
            append(`M ${fmt(point)}`)
          }
          lastPointRef.current = point
          if (canvasRef.current) onCommit?.(canvasRef.current)
          return
        }
        case 'Escape':
          event.preventDefault()
          clear()
          return
        default:
          return
      }
      event.preventDefault()
    },
    [append, clear, context, disabled, movePen, onCommit],
  )

  return {
    attachCanvas,
    getCanvas,
    hasInk,
    clear,
    handlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerUp,
      onPointerLeave: handlePointerUp,
      onKeyDown: handleKeyDown,
    },
  }
}
