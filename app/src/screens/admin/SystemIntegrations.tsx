import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MobileCard, MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { diagnostics, type IntegrationStatus, type RepositoryError } from '@/data/repository'

/** System Integrations (`/system-integrations`) — the external adapters this
 *  deployment actually runs, read from `GET /diagnostics/integrations`, which
 *  reports each adapter's state from `server/src/integrations/config.ts`.
 *
 *  Nothing here is a fixture. The old `integrations` collection held hand-typed
 *  "connected" rows that no adapter backed, so it is no longer read. Each
 *  adapter shows one of three honest states:
 *
 *   - `unconfigured` — no credentials in this deployment; the server names the
 *     keys it needs;
 *   - `mock` — the development transport, deterministic, flagged mock;
 *   - `live` — configured and not the mock transport.
 *
 *  Without an API (fixture build) there is nothing to report, and the screen
 *  says so instead of inventing connectors.
 */

type Mode = 'live' | 'mock' | 'unconfigured'

/** The server's `state` string leads with `mock` for the mock transport; a
 *  `configured` adapter that is not the mock is live. */
export function modeOf(status: IntegrationStatus): Mode {
  if (status.state.toLowerCase().startsWith('mock')) return 'mock'
  return status.configured ? 'live' : 'unconfigured'
}

const MODE_STYLES: Record<Mode, { bg: string; fg: string; label: string; note: string }> = {
  live: {
    bg: 'var(--tint-blue)',
    fg: 'var(--salis-blue)',
    label: 'Live',
    note: 'Credentials are present; requests reach the real provider.',
  },
  mock: {
    bg: 'var(--tint-orange)',
    fg: 'var(--salis-orange-ink)',
    label: 'Mock',
    note: 'Development transport: responses are simulated and flagged mock.',
  },
  unconfigured: {
    bg: 'var(--tint-neutral)',
    fg: 'var(--text-muted)',
    label: 'Unconfigured',
    note: 'No credentials in this deployment; actions that need it are refused.',
  },
}

const KNOWN_NAMES: Record<string, string> = {
  obd: 'OBD bridge',
  /* The key is the id the server sends. It is `otp_sms`, not `otp`: the
   * diagnostics route reports the SMS/OTP delivery path under that id
   * (`otpStatus` in `server/src/routes/obd.ts`). Keyed as `otp`, this row
   * fell through to the raw id and the screen showed "otp_sms" — a Latin
   * id on a page that is Arabic in Arabic, and a name no one reads. */
  otp_sms: 'One-time codes (OTP)',
  messaging: 'SMS / WhatsApp messaging',
  push: 'Push notifications',
  payments: 'Payment gateway',
  payment_tokeniser: 'Card tokeniser',
  email: 'Email',
  storage: 'Media storage',
  vision_qc: 'Vision QC',
}

function ModeBadge({ mode }: { mode: Mode }) {
  const { t } = usePreferences()
  const style = MODE_STYLES[mode]
  return (
    <Badge background={style.bg} color={style.fg}>
      {t(style.label)}
    </Badge>
  )
}

/** The state in words and — unless live — the config keys that would enable it. */
function Detail({ status }: { status: IntegrationStatus }) {
  const { t } = usePreferences()
  const mode = modeOf(status)
  return (
    <>
      <p className="mt-1 text-xs text-muted">{t(MODE_STYLES[mode].note)}</p>
      {mode !== 'live' && status.requires.length > 0 ? (
        <p className="mt-1 text-xs text-muted">
          {t('Requires')}:{' '}
          <span dir="ltr" translate="no" className="font-mono">
            {status.requires.join(', ')}
          </span>
        </p>
      ) : null}
    </>
  )
}

export function SystemIntegrations() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const query = useQuery<{ integrations: IntegrationStatus[] }, RepositoryError>({
    queryKey: ['diagnostics', 'integrations'],
    queryFn: () => diagnostics!.integrations(),
    enabled: Boolean(diagnostics),
    retry: false,
  })

  const name = (status: IntegrationStatus) => t(KNOWN_NAMES[status.id] ?? status.id)

  const header = isMobile ? (
    <MobilePageHeader icon="PlugZap" title={t('Integrations')} subtitle={t('System connections')} />
  ) : (
    <PageHeader icon="PlugZap" title={t('System Integrations')} subtitle={t('Third-party connections and API integrations')} />
  )

  let body
  if (!diagnostics) {
    body = (
      <Card className="p-6">
        <EmptyState
          icon="PlugZap"
          title={t('No integrations found')}
          description={t('Integration status is reported by the live API, which this build is not connected to.')}
        />
      </Card>
    )
  } else if (query.isLoading) {
    body = <Loading label="Loading integrations..." />
  } else if (query.isError) {
    body = (
      <Card className="p-6">
        <ErrorState description={query.error?.message} onRetry={() => void query.refetch()} />
      </Card>
    )
  } else if ((query.data?.integrations ?? []).length === 0) {
    body = (
      <Card className="p-6">
        <EmptyState icon="PlugZap" title={t('No integrations found')} />
      </Card>
    )
  } else {
    const rows = query.data!.integrations
    body = isMobile ? (
      <>
        {rows.map((status) => (
          <MobileCard key={status.id}>
            <MobileCardHeader
              leading={<p className="text-[13px] font-semibold text-heading">{name(status)}</p>}
              trailing={<ModeBadge mode={modeOf(status)} />}
            />
            <MobileCardRow value={t(MODE_STYLES[modeOf(status)].note)} />
          </MobileCard>
        ))}
      </>
    ) : (
      <div className="grid grid-cols-2 gap-4">
        {rows.map((status) => (
          <Card key={status.id} className="rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-heading">{name(status)}</p>
              <ModeBadge mode={modeOf(status)} />
            </div>
            <Detail status={status} />
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      {body}
    </div>
  )
}
