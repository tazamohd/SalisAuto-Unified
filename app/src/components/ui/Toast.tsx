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

/** The success toast from the "Screen states" board: a navy card, a 32 px
 *  blue circle with a tick (orange-tint with an alert glyph for a failure), a
 *  title, a muted line, and an optional action such as Undo.
 *
 *  It sits bottom-start and lifts above the mobile bottom action bar through
 *  `--bottom-bar-h` (0 when no bar is mounted), so it never covers the screen's
 *  primary action. It stays 5 s and the clock stops while the pointer is over
 *  it or focus is inside it: an Undo that expires under the user's finger is
 *  not an Undo. No shadow and no animation beyond the entry fade, which
 *  reduced motion turns off.
 *
 *  Error toasts are orange — the palette has no red (README §7). */
export interface Toast {
  id: number
  title: string
  description?: string
  error?: boolean
  /** One follow-up action, e.g. Undo. The label is an English source
   *  string; the toast closes after the action runs. */
  action?: { label: string; onClick: () => void }
}

/** How long a toast stays when nothing holds it open (MASTER §6). */
export const TOAST_DURATION_MS = 5000

interface ToastValue {
  /** Show a toast; it dismisses itself after `duration` ms of not being
   *  hovered or focused. */
  show: (toast: Omit<Toast, 'id'>, duration?: number) => void
  dismiss: () => void
}

const ToastContext = createContext<ToastValue | null>(null)

function TickGlyph() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12l5 5L20 7" />
    </svg>
  )
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = usePreferences()
  const [toast, setToast] = useState<Toast | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  // The clock, so a pause resumes with what was left rather than starting
  // over: `remaining` is banked on pause, `startedAt` marks the running leg.
  const remaining = useRef(0)
  const startedAt = useRef(0)
  const paused = useRef(false)

  const run = useCallback(() => {
    clearTimeout(timer.current)
    startedAt.current = Date.now()
    timer.current = setTimeout(() => setToast(null), remaining.current)
  }, [])

  // One toast at a time, like the prototypes — a new one replaces the old and
  // resets the timer rather than stacking.
  const show = useCallback<ToastValue['show']>(
    (next, duration = TOAST_DURATION_MS) => {
      /* On a device the outcome gets a haptic as well as a card. A toast is
       * the one thing in the app that reports a result the user did not time
       * themselves — it is exactly what the system success/failure patterns
       * are for, and it is silent everywhere except native. */
      hapticResult(!next.error)
      setToast({ ...next, id: Date.now() })
      remaining.current = duration
      paused.current = false
      run()
    },
    [run]
  )

  const dismiss = useCallback(() => {
    clearTimeout(timer.current)
    paused.current = false
    setToast(null)
  }, [])

  const pause = useCallback(() => {
    if (paused.current) return
    paused.current = true
    clearTimeout(timer.current)
    remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt.current))
  }, [])

  const resume = useCallback(() => {
    if (!paused.current) return
    paused.current = false
    run()
  }, [run])

  useEffect(() => () => clearTimeout(timer.current), [])

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss])

  const card = toast ? (
    <div
      role="status"
      key={toast.id}
      onMouseEnter={pause}
      onMouseLeave={resume}
      onFocus={pause}
      onBlur={(event) => {
        // Focus moving between the toast's own buttons is still "inside".
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) resume()
      }}
      className="fixed bottom-[calc(1.5rem+var(--bottom-bar-h,0px)+var(--safe-bottom,0px))] start-4 z-[100] flex w-[min(400px,calc(100vw-2rem))] animate-fade-up items-center gap-3 rounded-xl bg-salis-navy px-4 py-3.5 text-white motion-reduce:animate-none desktop:start-6"
    >
      <span
        aria-hidden="true"
        className={
          'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ' +
          (toast.error ? 'bg-orange-tint text-orange-ink' : 'bg-salis-blue text-white')
        }
      >
        {toast.error ? <Icon name="AlertCircle" size={16} /> : <TickGlyph />}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="m-0 text-sm font-semibold">{toast.title}</p>
        {toast.description ? <p className="m-0 text-xs text-white/70">{toast.description}</p> : null}
      </div>
      {toast.action ? (
        <button
          type="button"
          onClick={() => {
            toast.action?.onClick()
            dismiss()
          }}
          className="h-11 flex-shrink-0 cursor-pointer rounded-lg border-none bg-transparent px-3 font-action text-[13px] font-semibold text-salis-bright focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright"
        >
          {t(toast.action.label)}
        </button>
      ) : null}
      <button
        type="button"
        onClick={dismiss}
        aria-label={t('Dismiss')}
        className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent p-0 text-white/70 hover:text-white focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright"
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
