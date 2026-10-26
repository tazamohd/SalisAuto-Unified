/** The observability posture (MVP-26 · C050) — what this deployment can be
 *  monitored with, answered honestly instead of guessed at.
 *
 *  The failure this entity exists to delete: a reviewer hit `/metrics`, got
 *  the same 404 a missing route answers with, and concluded the metrics code
 *  did not exist — when it ships in every build and is merely disabled for
 *  want of `METRICS_TOKEN` (`server/src/observability/plugin.ts` answers 404
 *  *deliberately*, so the endpoint's existence is not disclosed). The same
 *  confusion was about to repeat for paging: "no page arrived" was read as
 *  "no alerting code exists". One read now answers both questions separately:
 *
 *    - **Code present vs enabled.** `metrics.codePresent` is a constant of the
 *      build; `metrics.enabled` says whether this deployment turned it on.
 *      An absent scrape with `codePresent: true` means the token is unset or
 *      wrong — an operator action — never a missing feature.
 *    - **Paging configured vs alerting present.** `paging` reports the
 *      transport the deployment actually has. Unconfigured is a state with
 *      the keys that would turn it on, not an absence of alert routes: the
 *      alert catalogue (`alerts`) is code and ships in every build.
 *
 *  Nothing here is a claim that anything is *being monitored*: sinks,
 *  external checks and the named on-call roster are operator-side (the
 *  deployment pack in `deploy/monitoring/`), and this view says which parts
 *  are the operator's rather than painting them green.
 */
import { z } from 'zod'
import { nonEmpty } from '../primitives'
import { localizedMessage } from './document-verification'

/* ------------------------------------------------------- the alert catalogue */

/** The seven failure surfaces MVP-26 must cover. Fixed by the brief; each
 *  maps to the alert routes in `docs/29_OPERATIONS_DEVOPS/ON_CALL.md` §5. */
export const observabilityClass = z.enum(['api', 'auth', 'jobs', 'payments', 'zatca', 'backups', 'db'])
export type ObservabilityClass = z.infer<typeof observabilityClass>

/** One alert in the catalogue: an id, the surface it watches, the severity
 *  policy grade (P0–P3, `project-control/DEFECTS.json`), the ON_CALL alert
 *  ids it implements, and the first responder *role* (L1/L2/L3 — named
 *  people are the operator's roster, never this repository's). */
export const alertCatalogueEntry = z.object({
  id: nonEmpty,
  class: observabilityClass,
  severity: z.enum(['P0', 'P1', 'P2', 'P3']),
  /** The ON_CALL.md §5 alert ids this entry implements, for the runbook. */
  implements: z.array(nonEmpty),
  /** The first responder rung from ON_CALL.md §4. */
  responderRole: nonEmpty,
  summary: localizedMessage,
})
export type AlertCatalogueEntry = z.infer<typeof alertCatalogueEntry>

/* ------------------------------------------------------------- the posture */

export const metricsPosture = z.object({
  /** True in every build that ships `server/src/observability/`. */
  codePresent: z.boolean(),
  /** True only when METRICS_TOKEN is set: the endpoint exists and scrapes
   *  can succeed. */
  enabled: z.boolean(),
  path: nonEmpty,
  /** The one variable that flips `enabled`. Never its value. */
  requires: z.array(nonEmpty),
  note: localizedMessage,
})
export type MetricsPosture = z.infer<typeof metricsPosture>

export const pagingPosture = z.object({
  /** The channel the deployment pages over. `email` today: the same SMTP
   *  sender transactional mail uses. */
  channel: z.enum(['email']),
  transport: nonEmpty,
  configured: z.boolean(),
  requires: z.array(nonEmpty),
})
export type PagingPosture = z.infer<typeof pagingPosture>

/** The one read: `GET /diagnostics/observability`. */
export const observabilityPostureView = z.object({
  metrics: metricsPosture,
  probes: z.array(
    z.object({
      path: nonEmpty,
      touchesDatabase: z.boolean(),
      purpose: nonEmpty,
    }),
  ),
  logs: z.object({
    format: nonEmpty,
    destination: nonEmpty,
    /** The redaction guarantee, in one line, in both languages. */
    redaction: localizedMessage,
  }),
  paging: pagingPosture,
  /** Backup freshness is a host-side textfile (node_exporter), not an API
   *  metric: named here so the dashboard and the alert rules agree on the
   *  series names, and so nobody looks for a backup gauge on /metrics. */
  backupMonitoring: z.object({
    metricPrefix: nonEmpty,
    source: nonEmpty,
    operatorSide: z.boolean(),
  }),
  alerts: z.array(alertCatalogueEntry),
})
export type ObservabilityPostureView = z.infer<typeof observabilityPostureView>
