import { useQuery } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { getObservabilityPosture, type ObservabilityPosture } from '@/screens/admin/api'

/** The Monitoring screen (MVP-26 · C050) — what this deployment can be
 *  monitored with, answered by the server.
 *
 *  The screen exists because of one specific, repeated misreading: the
 *  metrics endpoint answers 404 unless `METRICS_TOKEN` is set, and that 404
 *  was taken for "this build has no metrics code" — when the code ships in
 *  every build and is simply switched off. The same shape of mistake was
 *  waiting for paging: "no page arrived" read as "there is no alerting".
 *
 *  So the screen never renders a single "absent" verdict. It shows three
 *  separate facts, each with its own remedy:
 *
 *    - **Metrics code** (always present in the build) and **metrics enabled**
 *      (this deployment's `METRICS_TOKEN`). Two lines, never one.
 *    - **Paging configured** or not, with the keys that would turn it on.
 *    - **The alert catalogue**: what is watched, at what severity, and which
 *      responder *rung* answers. Roles, never names — the named roster is
 *      the operator's, and it does not live in this repository.
 *
 *  It also says what it cannot show: the deployment's own dashboards, the
 *  sink, the external checks and the roster are the operator's side, and
 *  nothing here pretends otherwise.
 */
const CLASS_LABEL: Record<string, string> = {
  api: 'API',
  auth: 'Authentication',
  jobs: 'Scheduled jobs',
  payments: 'Payments',
  zatca: 'ZATCA',
  backups: 'Backups',
  db: 'Database',
}

/** The severity is the policy grade from `project-control/DEFECTS.json`; the
 *  screen shows it as it is written there. */
function severityTone(severity: string): { background: string; color: string } {
  return severity === 'P0' || severity === 'P1'
    ? { background: 'var(--tint-orange)', color: 'var(--salis-orange-ink)' }
    : { background: 'var(--tint-blue)', color: 'var(--salis-blue)' }
}

function StatusPill({ on, onLabel, offLabel }: { on: boolean; onLabel: string; offLabel: string }) {
  const { t } = usePreferences()
  return (
    <Badge
      background={on ? 'var(--tint-blue)' : 'var(--tint-orange)'}
      color={on ? 'var(--salis-blue)' : 'var(--salis-orange-ink)'}
    >
      {on ? t(onLabel) : t(offLabel)}
    </Badge>
  )
}

function PostureBody({ posture }: { posture: ObservabilityPosture }) {
  const { t, rtl } = usePreferences()
  const say = (text: { en: string; ar: string }) => (rtl ? text.ar : text.en)

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 lg:grid-cols-2">
        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 text-sm font-semibold text-heading">{t('Metrics')}</h2>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill on={posture.metrics.codePresent} onLabel="Code present" offLabel="Code missing" />
              <StatusPill on={posture.metrics.enabled} onLabel="Enabled" offLabel="Not enabled" />
            </div>
          </div>
          <p className="m-0 mt-2 text-[12.5px] text-muted">{say(posture.metrics.note)}</p>
          <dl className="m-0 mt-2 grid grid-cols-1 gap-x-4 gap-y-1 text-[12.5px] sm:grid-cols-2">
            <div>
              <dt className="text-muted">{t('Endpoint')}</dt>
              <dd className="m-0 font-mono text-body" dir="ltr">
                {posture.metrics.path}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t('Turn it on with')}</dt>
              <dd className="m-0 font-mono text-body" dir="ltr">
                {posture.metrics.requires.join(', ')}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 text-sm font-semibold text-heading">{t('Paging')}</h2>
            <StatusPill
              on={posture.paging.configured}
              onLabel="Configured"
              offLabel="Not configured"
            />
          </div>
          <p className="m-0 mt-2 text-[12.5px] text-muted">
            {t('Channel')}: <span className="font-mono">{posture.paging.channel}</span> ·{' '}
            <span className="font-mono">{posture.paging.transport}</span>
          </p>
          {posture.paging.configured ? null : (
            <p className="m-0 mt-2 text-[12.5px] text-muted">
              {t('Turn it on with')}:{' '}
              <span className="font-mono" dir="ltr">
                {posture.paging.requires.join(', ')}
              </span>
            </p>
          )}
          <p className="m-0 mt-2 text-[12.5px] text-muted">
            {t(
              'The alert routes and this screen ship in every build. What the operator configures is the sink, the external checks and the named on-call roster.',
            )}
          </p>
        </Card>
      </div>

      <Card className="p-4">
        <h2 className="m-0 text-sm font-semibold text-heading">{t('Probes and logs')}</h2>
        <ul className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0 text-[12.5px]">
          {posture.probes.map((probe) => (
            <li key={probe.path} className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-body" dir="ltr">
                {probe.path}
              </span>
              <span className="text-muted">{probe.purpose}</span>
              <Badge
                background="var(--tint-blue)"
                color="var(--salis-blue)"
              >
                {probe.touchesDatabase ? t('Uses the database') : t('Does not use the database')}
              </Badge>
            </li>
          ))}
          <li className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-body" dir="ltr">
              {posture.logs.format}
            </span>
            <span className="text-muted">{posture.logs.destination}</span>
          </li>
        </ul>
        <p className="m-0 mt-2 text-[12.5px] text-muted">{say(posture.logs.redaction)}</p>
      </Card>

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-sm font-semibold text-heading">{t('What is watched')}</h2>
          <span className="text-[12.5px] text-muted">
            {t('Backup freshness comes from the host')}: <span className="font-mono">{posture.backupMonitoring.metricPrefix}</span>
          </span>
        </div>
        <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
          {posture.alerts.map((alert) => {
            const tone = severityTone(alert.severity)
            return (
              <li key={alert.id} className="flex flex-col gap-1 rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[12.5px] font-semibold text-heading" dir="ltr">
                    {alert.id}
                  </span>
                  <Badge background={tone.background} color={tone.color}>
                    {alert.severity}
                  </Badge>
                  <span className="text-[12.5px] text-muted">
                    {t('Surface')}: {t(CLASS_LABEL[alert.class] ?? alert.class)}
                  </span>
                  <span className="text-[12.5px] text-muted">
                    {t('First responder')}: {alert.responderRole}
                  </span>
                </div>
                <p className="m-0 text-[12.5px] text-body">{say(alert.summary)}</p>
              </li>
            )
          })}
        </ul>
      </Card>
    </div>
  )
}

export function Observability() {
  const { t } = usePreferences()
  const posture = useQuery({
    queryKey: ['diagnostics', 'observability'],
    queryFn: getObservabilityPosture,
    retry: false,
  })

  const header = (
    <PageHeader
      icon="Activity"
      title={t('Monitoring')}
      subtitle={t('What this deployment can be monitored with')}
    />
  )

  if (posture.isLoading) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <Card className="p-6">
          <Loading label={t('Reading the monitoring posture…')} />
        </Card>
      </div>
    )
  }

  if (posture.isError || !posture.data) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <Card className="p-6">
          <ErrorState
            title={t('Could not read the monitoring posture')}
            description={posture.error?.message}
            onRetry={() => void posture.refetch()}
          />
        </Card>
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <p className="m-0 flex items-start gap-1.5 text-[12px] text-muted">
        <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" aria-hidden />
        <span>
          {t(
            'An absent page or an absent scrape is not a missing feature: this screen separates the code that ships from the configuration an operator turns on.',
          )}
        </span>
      </p>
      <PostureBody posture={posture.data} />
    </div>
  )
}
