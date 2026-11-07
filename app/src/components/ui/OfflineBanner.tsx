import { useEffect, useState } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/** `navigator.onLine`, kept current by the window's `online`/`offline`
 *  events. Starts from the browser's own answer, so a page opened offline is
 *  offline from its first paint. `true` where there is no `navigator` — a
 *  server render has no connection to lose. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    // The status may have flipped between the first render and this effect.
    setOnline(navigator.onLine)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  return online
}

function WifiOffGlyph() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="flex-shrink-0"
    >
      <path d="M2 2l20 20 M8.5 16.5a5 5 0 0 1 7 0 M5 12.9a10 10 0 0 1 5.2-2.8 M12 20h.01" />
    </svg>
  )
}

/** The offline banner from the "Screen states" board: orange tint, orange-ink
 *  text, a wifi-off glyph, «لا يوجد اتصال — يتم الحفظ على الجهاز» and, when
 *  the caller knows it, how many changes are queued to sync.
 *
 *  Renders nothing while online. The polite live region is mounted for the
 *  life of its host and only filled when the connection drops, so the change
 *  is announced instead of arriving with its own live region. The region
 *  carries `aria-live` rather than `role="status"`: a `status` role on every
 *  page would be a second status element beside the toast, and screens that
 *  look for "the" status region would find two.
 *
 *  `pendingCount` is the caller's: this component does not queue anything
 *  itself, and it never claims a count it was not given. */
export function OfflineBanner({ pendingCount, className }: { pendingCount?: number; className?: string }) {
  const { t } = usePreferences()
  const online = useOnline()
  const hasPending = typeof pendingCount === 'number' && pendingCount > 0

  return (
    <div aria-live="polite">
      {online ? null : (
        <div
          role="status"
          className={cn(
            'flex items-center gap-3 rounded-xl border border-orange-tint-border bg-orange-tint px-4 py-3.5 text-orange-ink',
            className
          )}
        >
          <WifiOffGlyph />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold">
              {hasPending ? t('No connection — saving on this device') : t('No connection')}
            </span>
            <span className="text-xs">
              {hasPending ? (
                <>
                  {t('Offline')} ·{' '}
                  <span dir="ltr" className="font-mono">
                    {pendingCount}
                  </span>{' '}
                  {pendingCount === 1
                    ? t('change will sync when you reconnect')
                    : t('changes will sync when you reconnect')}
                </>
              ) : (
                <>
                  {t('Offline')} · {t('Changes cannot be saved until you reconnect')}
                </>
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
