import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { hapticResult } from '@/lib/native'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Icon } from './Icon'

/** Corner toast, matching the design's card treatment.
 *
 *  Error toasts are orange — the palette has no red (README §7). */
export interface Toast {
  id: number
  title: string
  description?: string
  error?: boolean
  /** Reverses what the toast is reporting. Renders the design's bright-blue
   *  Undo beside the message — the one control a toast is allowed to carry.
   *  Running it dismisses the toast. */
  undo?: () => void
  /** Overrides the "Undo" wording, for a reversal that is not literally one. */
  undoLabel?: string
}

interface ToastValue {
  /** Show a toast; it dismisses itself after `duration` ms. */
  show: (toast: Omit<Toast, 'id'>, duration?: number) => void
  dismiss: () => void
}

/** 5s, from States.dc.html §6. Was 3200ms, which is under the ~5s that
 *  readability guidance puts a two-line message at — and this toast can now
 *  carry an Undo, so the window has to be long enough to read the sentence and
 *  decide to reverse it. The countdown pauses while the pointer or focus is on
 *  the card, so a user reaching for Undo never races it. */
const TOAST_DURATION = 5_000

const ToastContext = createContext<ToastValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = usePreferences()
  const [toast, setToast] = useState<Toast | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  // What is left of the countdown, so hovering can stop it and leaving can
  // resume it rather than restarting the full duration.
  const remaining = useRef(TOAST_DURATION)
  const resumedAt = useRef(0)

  const dismiss = useCallback(() => {
    clearTimeout(timer.current)
    setToast(null)
  }, [])

  const run = useCallback(
    (ms: number) => {
      clearTimeout(timer.current)
      remaining.current = ms
      resumedAt.current = Date.now()
      timer.current = setTimeout(() => setToast(null), ms)
    },
    [],
  )

  // One toast at a time, like the prototypes — a new one replaces the old and
  // resets the timer rather than stacking.
  const show = useCallback<ToastValue['show']>(
    (next, duration = TOAST_DURATION) => {
      /* On a device the outcome gets a haptic as well as a card. A toast is the
       * one thing in the app that reports a result the user did not time
       * themselves — it is exactly what the system success/failure patterns are
       * for, and it is silent everywhere except native. */
      hapticResult(!next.error)
      setToast({ ...next, id: Date.now() })
      run(duration)
    },
    [run],
  )

  /** Hold the countdown while the card has the pointer or focus. "Pauses on
   *  hover/focus" in the artboard, and it is not a nicety: a toast carrying an
   *  Undo that expires as you reach for it loses the action. */
  const hold = useCallback(() => {
    clearTimeout(timer.current)
    remaining.current = Math.max(0, remaining.current - (Date.now() - resumedAt.current))
  }, [])
  const release = useCallback(() => {
    if (remaining.current > 0) run(remaining.current)
  }, [run])

  useEffect(() => () => clearTimeout(timer.current), [])

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss])

  /* Navy ground, not a card. The toast is a reversed panel in the design —
   * the same ground as the sidebar — which is what lifts it off whatever
   * screen it covers. Bottom-*start*, because the primary action on these
   * screens is bottom-end and a toast must never sit on it. */
  const card = toast ? (
    <div
      role="status"
      key={toast.id}
      onMouseEnter={hold}
      onMouseLeave={release}
      onFocusCapture={hold}
      onBlurCapture={release}
      className="fixed bottom-6 start-6 z-[100] flex min-w-[280px] max-w-[420px] animate-fade-up motion-reduce:animate-none items-center gap-3 rounded-xl bg-sidebar px-4 py-3.5 shadow-lg"
    >
      <span
        className={
          'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ' +
          (toast.error ? 'bg-salis-orange text-on-orange' : 'bg-salis-blue text-white')
        }
      >
        <Icon name={toast.error ? 'AlertCircle' : 'Check'} size={16} strokeWidth={2.5} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-on-navy">{toast.title}</p>
        {toast.description ? (
          <p className="text-xs text-on-navy-muted">{toast.description}</p>
        ) : null}
      </div>
      {toast.undo ? (
        <button
          type="button"
          onClick={() => {
            toast.undo?.()
            dismiss()
          }}
          // Bright blue on navy, and the only coloured text on the card. 44px
          // tall: it is a real action, reachable with a thumb.
          className="h-11 flex-shrink-0 cursor-pointer rounded-lg border-none bg-transparent px-3 font-action text-[13px] font-semibold text-salis-blue-bright focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue-bright"
        >
          {t(toast.undoLabel ?? 'Undo')}
        </button>
      ) : null}
      <button
        type="button"
        onClick={dismiss}
        aria-label={t('Dismiss')}
        className="flex cursor-pointer rounded border-none bg-transparent p-0 text-on-navy-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue-bright focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
      >
        <Icon name="X" size={14} />
      </button>
    </div>
  ) : null

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Two live regions, mounted for the life of the app and empty between
       * toasts. A live region only announces changes to content it already
       * holds: the card used to be the only region, mounting together with its
       * message, which VoiceOver and NVDA routinely miss — a sighted user saw
       * "Saved" and a screen-reader user heard nothing. A failure goes to the
       * assertive one, since it usually means what the user just did did not
       * happen. No role on the containers: they are empty nearly always, and a
       * permanent empty status and alert would sit in every landmark list. */}
      <div aria-live="polite" aria-atomic="true">
        {toast && !toast.error ? card : null}
      </div>
      <div aria-live="assertive" aria-atomic="true">
        {toast?.error ? card : null}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastValue {
  const value = useContext(ToastContext)
  if (!value) throw new Error('useToast must be used within a ToastProvider')
  return value
}
