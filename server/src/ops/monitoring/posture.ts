/** The honest posture (MVP-26 · C050) — one computed answer to "what can be
 *  monitored here, and what is the operator's to turn on".
 *
 *  Everything this returns is a fact about the running process or a constant
 *  of the build; nothing is a claim that anything is collecting. The one
 *  historical lie it retires: `metrics.enabled: false` beside
 *  `codePresent: true` says plainly that the code ships and the deployment
 *  has not turned it on — the state a reviewer once misread as "no metrics
 *  code", because `/metrics` answers 404 by design until `METRICS_TOKEN` is
 *  set (`server/src/observability/plugin.ts`).
 */
import type { ObservabilityPostureView } from '@salis/contract'
import { ALERT_CATALOGUE } from './catalogue'

export interface PostureDeps {
  /** Whether METRICS_TOKEN was set at boot: the only difference between a
   *  scrape-able /metrics and the deliberate 404. Never the token itself. */
  metricsEnabled: boolean
  /** The email transport this deployment pages over, as the sender reports
   *  it: 'smtp' | 'mock' | 'unconfigured'. */
  pagingTransport: string
  pagingConfigured: boolean
  /** The keys that would turn paging on (EMAIL_KEYS), for the unconfigured
   *  case. Empty when configured. */
  pagingRequires: readonly string[]
}

export function observabilityPosture(deps: PostureDeps): ObservabilityPostureView {
  return {
    metrics: {
      codePresent: true,
      enabled: deps.metricsEnabled,
      path: '/metrics',
      requires: ['METRICS_TOKEN'],
      note: {
        en: 'The metrics endpoint ships in every build. Disabled it answers 404 on purpose, so an absent scrape means METRICS_TOKEN is unset or wrong — never that metrics code is missing.',
        ar: 'نقطة القياسات مضمّنة في كل بناء. عند التعطيل تجيب 404 عمدًا، لذا فإن غياب الالتقاط يعني أن METRICS_TOKEN غير مضبوط أو خاطئ — لا أن شيفرة القياسات معدومة.',
      },
    },
    probes: [
      { path: '/health', touchesDatabase: false, purpose: 'liveness: is the process running' },
      { path: '/ready', touchesDatabase: true, purpose: 'readiness: can it serve traffic (select 1)' },
    ],
    logs: {
      format: 'json',
      destination: 'stdout',
      redaction: {
        en: 'Redacted at the serialiser before any line is written: authorization headers, passwords, tokens and one-time codes; query strings never reach a log line.',
        ar: 'الإخفاء يتم في المُسلسِل قبل كتابة أي سطر: ترويسات التصريح وكلمات المرور والرموز والأكواد لمرة واحدة؛ وسلاسل الاستعلام لا تصل إلى السجلات أبدًا.',
      },
    },
    paging: {
      channel: 'email',
      transport: deps.pagingTransport,
      configured: deps.pagingConfigured,
      requires: [...deps.pagingRequires],
    },
    backupMonitoring: {
      metricPrefix: 'salis_backup_',
      source: 'node_exporter textfile written by the scheduled backup check (npm run ops:backup -- check --textfile)',
      operatorSide: true,
    },
    alerts: ALERT_CATALOGUE.map((a) => ({
      id: a.id,
      class: a.class,
      severity: a.severity,
      implements: a.implements,
      responderRole: a.responderRole,
      summary: a.summary,
    })),
  }
}
