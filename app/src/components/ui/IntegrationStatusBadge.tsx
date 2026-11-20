import { Badge } from '@/components/ui/Badge'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

/** An integration's status, rendered the same way everywhere (V5-03 · P0-14).
 *
 *  `integrations.status` is one of four words — `not_connected` ·
 *  `needs_credentials` · `sandbox` · `live` — and the database refuses
 *  anything else (`integrations_status_check`, drizzle/0106). Three screens
 *  render it: the Integration Center (`/system-integrations`), the Advanced
 *  Settings summary and the accounting/ERP view. They had three different
 *  mappings, two of which still compared against `connected`, a value that no
 *  longer exists — so one of them said "Not connected" about an integration
 *  the Center had just checked as live, and another rendered the raw column
 *  value with its underscore.
 *
 *  Having one definition is the point of the task, not tidiness: a status
 *  nobody can explain, or that two screens disagree about, is exactly what
 *  the four words replaced.
 *
 *  Blue is success and active, orange is warning — the brand's only two hues
 *  for state — and every pill carries an icon and a word as well as a colour,
 *  so the state does not depend on seeing the difference between them.
 *
 *  **A licence is not a connection (SAL-10).** The four words below are a
 *  *runtime health*, decided by the server from stored credentials and a
 *  health check. A screen that counts what is licensed or configured counts
 *  something else, and says so — see `INTEGRATION_HEALTH_UNKNOWN_LABEL` for
 *  the fifth word, the one a build with no API must use. */
export const INTEGRATION_STATUS_LABEL: Record<string, string> = {
  live: 'Live',
  sandbox: 'Sandbox',
  needs_credentials: 'Needs credentials',
  not_connected: 'Not connected',
}

const ICON: Record<string, string> = {
  live: 'BadgeCheck',
  sandbox: 'FlaskConical',
  needs_credentials: 'KeyRound',
  not_connected: 'Plug',
}

/** True for the two states in which an integration can actually be used. */
function working(status: string): boolean {
  return status === 'live' || status === 'sandbox'
}

/** The runtime health of an integration this build cannot establish (SAL-10).
 *
 *  A build with no API has never authenticated against anything, so it may
 *  not report a runtime health it did not check. The rows in the design
 *  bundle say what is **configured** — a licence on record, credentials
 *  saved — and a licence is not a connection. "Health unknown" says exactly
 *  that, where "Not connected" would be a claim about a server this build
 *  never asked. */
export const INTEGRATION_HEALTH_UNKNOWN_LABEL = 'Health unknown'

/** Whether an integration's status says it is usable.
 *
 *  The two states in which an integration can actually be used. Exported so
 *  the screens that count them read one rule rather than each comparing
 *  against `live` and `sandbox` its own way. */
export function isIntegrationUsable(status: string): boolean {
  return working(status)
}

export function IntegrationStatusBadge({ status }: { status: string }) {
  const { t } = usePreferences()
  /* An unrecognised value reads as not connected rather than as itself: the
   * column cannot hold one, and printing a raw value would put an
   * untranslated identifier on screen. */
  const known = INTEGRATION_STATUS_LABEL[status] ? status : 'not_connected'
  return (
    <Badge
      background={working(known) ? 'var(--tint-blue)' : 'var(--tint-orange)'}
      color={working(known) ? 'var(--salis-blue)' : 'var(--salis-orange-ink)'}
      className="gap-1"
    >
      <Icon name={ICON[known] as string} size={12} aria-hidden />
      {t(INTEGRATION_STATUS_LABEL[known] as string)}
    </Badge>
  )
}
