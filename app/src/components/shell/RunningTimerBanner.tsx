import { Link } from 'react-router'
import { Icon } from '@/components/ui/Icon'
import { useRunningTimer } from '@/data/running-timer'
import { cn } from '@/lib/cn'
import { formatHm, useServerClock } from '@/lib/server-clock'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** A manager can end the timer by closing the shift, so it is read again while
 *  the page stays open. */
const REREAD_MS = 60_000

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue'

/** The technician's live job timer, on every page they open.
 *
 *  It follows the timer and not the job's stage: a job that moved on to quality
 *  control or delivery with the timer still running is still being timed, and
 *  the technician has to be able to see that and stop it. Nothing is drawn when
 *  no timer is live. */
export function RunningTimerBanner({ className }: { className?: string }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const timer = useRunningTimer({ enabled: can('timeclock', 'v'), refetchInterval: REREAD_MS })
  const nowMs = useServerClock(timer.data?.serverNow)
  const entry = timer.data?.entry
  if (!entry) return null

  const paused = entry.status === 'paused'
  const pausedAt = paused ? timer.data?.activePause?.startedAt : undefined
  const until = pausedAt ? Date.parse(pausedAt) : nowMs
  const minutes = Math.max(0, Math.floor((until - Date.parse(entry.startedAt)) / 60_000) - entry.pausedMinutes)

  return (
    <section
      aria-label={t('Running job timer')}
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-4 py-2',
        paused ? 'border-orange-tint-border bg-orange-tint text-orange-ink' : 'border-border bg-blue-tint text-blue-ink',
        className,
      )}
    >
      <Icon name={paused ? 'Pause' : 'Clock'} size={18} className="flex-shrink-0" aria-hidden />
      <span className="text-sm font-semibold">{t(paused ? 'Paused' : 'Running')}</span>
      <span dir="ltr" className="font-mono text-sm font-bold">
        {formatHm(minutes)}
      </span>
      <Link
        to={`/technician-portal/job-detail?id=${encodeURIComponent(entry.jobCode)}`}
        className={cn('inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-link', FOCUS_RING)}
      >
        {t('Job Card')}
        <span dir="ltr" className="font-mono">
          {entry.jobCode}
        </span>
      </Link>
      <Link
        to="/technician-portal-job-timer"
        className={cn('ms-auto inline-flex min-h-11 items-center font-action text-sm font-semibold text-link', FOCUS_RING)}
      >
        {t('Open the job timer')}
      </Link>
    </section>
  )
}
