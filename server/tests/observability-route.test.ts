/** `GET /diagnostics/observability` (MVP-26 · C050) — the honest posture read.
 *
 *  Three things are pinned here, and each of them is a way the read could
 *  have lied:
 *
 *   1. **It is gated.** A role without `settings:v` is refused, and the
 *      refusal is the ordinary 403 every other route answers with.
 *   2. **It separates "the code ships" from "this deployment turned it on".**
 *      With no `METRICS_TOKEN` in the environment, the read must say
 *      `codePresent: true, enabled: false` — the state that was once read as
 *      "there is no metrics code in this build", which is how a working
 *      feature came to be written off as missing.
 *   3. **It claims no monitoring that is not there.** Paging is reported with
 *      the transport this deployment actually has, and the catalogue is
 *      reported with responder *roles*, never with a name.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'

let harness: Harness

interface PostureBody {
  metrics: { codePresent: boolean; enabled: boolean; path: string; requires: string[] }
  paging: { channel: string; transport: string; configured: boolean; requires: string[] }
  probes: { path: string; touchesDatabase: boolean }[]
  logs: { format: string; redaction: { en: string; ar: string } }
  backupMonitoring: { metricPrefix: string; operatorSide: boolean }
  alerts: { id: string; class: string; severity: string; responderRole: string; summary: { en: string; ar: string } }[]
}

function call(url: string, bearer: string) {
  return harness.app.inject({
    method: 'GET',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
  })
}

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('the observability posture read', () => {
  it('is refused for a role without the settings read', async () => {
    const res = await call('/diagnostics/observability', await harness.token('technician'))
    expect(res.statusCode, res.body).toBe(403)
  })

  it('says the metrics code ships even when the endpoint is switched off', async () => {
    /* The suite's environment sets no METRICS_TOKEN, so the endpoint is off —
     * the exact state a reviewer used to read as "no metrics code". */
    const res = await call('/diagnostics/observability', await harness.token('owner'))
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as PostureBody
    expect(body.metrics.codePresent).toBe(true)
    expect(body.metrics.enabled).toBe(false)
    expect(body.metrics.path).toBe('/metrics')
    expect(body.metrics.requires).toContain('METRICS_TOKEN')
  })

  it('reports the paging transport this deployment has, and no more', async () => {
    const res = await call('/diagnostics/observability', await harness.token('owner'))
    const body = res.json() as PostureBody
    expect(body.paging.channel).toBe('email')
    expect(typeof body.paging.configured).toBe('boolean')
    if (!body.paging.configured) {
      /* Unconfigured means "these keys would turn it on", never silence. */
      expect(body.paging.requires.length).toBeGreaterThan(0)
    }
  })

  it('lists the two probes, the log guarantee and the whole catalogue', async () => {
    const res = await call('/diagnostics/observability', await harness.token('owner'))
    const body = res.json() as PostureBody
    const health = body.probes.find((p) => p.path === '/health')
    const ready = body.probes.find((p) => p.path === '/ready')
    expect(health?.touchesDatabase).toBe(false)
    expect(ready?.touchesDatabase).toBe(true)
    expect(body.logs.format).toBe('json')
    expect(body.logs.redaction.en.length).toBeGreaterThan(0)
    expect(body.logs.redaction.ar.length).toBeGreaterThan(0)
    expect(body.backupMonitoring.metricPrefix).toBe('salis_backup_')
    expect(body.backupMonitoring.operatorSide).toBe(true)
    for (const cls of ['api', 'auth', 'jobs', 'payments', 'zatca', 'backups', 'db']) {
      expect(body.alerts.some((a) => a.class === cls), `no alert for ${cls}`).toBe(true)
    }
  })

  it('names responder roles, never people', async () => {
    const res = await call('/diagnostics/observability', await harness.token('owner'))
    const body = res.json() as PostureBody
    for (const alert of body.alerts) {
      expect(alert.responderRole).toMatch(/^L[123]/)
      expect(alert.responderRole).not.toMatch(/@/)
    }
  })
})
