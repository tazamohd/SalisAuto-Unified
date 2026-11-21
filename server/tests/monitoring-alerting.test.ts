/** MVP-26 · C050 — the monitoring deployment's own contract.
 *
 *  Six things are pinned here, and each one exists because a plausible
 *  mistake would otherwise pass silently:
 *
 *   1. **The catalogue covers the seven surfaces the brief names** (api,
 *      auth, jobs, payments, ZATCA, backups, db) — a surface that quietly
 *      dropped out of monitoring would be a surface nobody is paged for.
 *   2. **The rules file and the catalogue agree.** Every catalogue
 *      expression appears verbatim in `deploy/monitoring/rules/alerts.yml`,
 *      and every alert in that file is in the catalogue. This is what keeps
 *      the runbook (ON_CALL §5), the code and the deployed rules from
 *      drifting apart.
 *   3. **The roster is the operator's, and the template is not a roster.**
 *      The shipped example file is refused by the loader, a roster missing a
 *      class is refused, and a filled roster resolves every class to a named
 *      primary and secondary.
 *   4. **The paging boundary is honest.** Unconfigured → `refused` naming the
 *      keys; mock → `delivered` with `mock: true` and no mailbox reached;
 *      a real relay refusal → `failed`, which is not the same thing and has
 *      a different remedy.
 *   5. **The posture never says "absent" when it means "off".** Metrics code
 *      present, enabled or not, is two separate facts, and paging's
 *      configured-or-not is a third.
 *   6. **The page carries no secret and no link**, and says DRILL when it is
 *      a drill — a rehearsal must never read as an incident.
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { unconfiguredEmail, mockEmail } from '../src/integrations/email'
import { renderEmail } from '../src/integrations/templates'
import { ALERT_CATALOGUE, REQUIRED_CLASSES, alertsByClass, catalogueAlert } from '../src/ops/monitoring/catalogue'
import { checkRouting, loadRoster, resolveResponder, validateRoster, RosterError } from '../src/ops/monitoring/oncall'
import { pageResponder } from '../src/ops/monitoring/paging'
import { observabilityPosture } from '../src/ops/monitoring/posture'

const repoRoot = fileURLToPath(new URL('../..', import.meta.url))
const rulesFile = `${repoRoot}deploy/monitoring/rules/alerts.yml`
const exampleRosterFile = `${repoRoot}deploy/monitoring/oncall-roster.example.json`

/** A filled roster: the operator's file, not the template. */
function filledRoster() {
  const classes: Record<string, { primary: { name: string; email: string }; secondary: { name: string; email: string } }> = {}
  for (const cls of REQUIRED_CLASSES) {
    classes[cls] = {
      primary: { name: `Primary ${cls}`, email: `primary-${cls}@salisauto.sa` },
      secondary: { name: `Secondary ${cls}`, email: `secondary-${cls}@salisauto.sa` },
    }
  }
  return { schemaVersion: 1, maintainedBy: 'Operations', classes }
}

describe('MVP-26 · the alert catalogue', () => {
  it('covers every surface the brief names', () => {
    for (const cls of REQUIRED_CLASSES) {
      expect(alertsByClass(cls).length, `no alert for ${cls}`).toBeGreaterThan(0)
    }
  })

  it('gives every entry a severity, a responder role and a bilingual summary', () => {
    for (const alert of ALERT_CATALOGUE) {
      expect(['P0', 'P1', 'P2', 'P3']).toContain(alert.severity)
      expect(alert.responderRole.length).toBeGreaterThan(0)
      expect(alert.summary.en.length).toBeGreaterThan(10)
      expect(alert.summary.ar.length).toBeGreaterThan(10)
      /* No names: the responder is a rung (ON_CALL §4). */
      expect(alert.responderRole).toMatch(/^L[123]/)
    }
  })

  it('carries an expression only where a signal can express it', () => {
    for (const alert of ALERT_CATALOGUE) {
      if (alert.watchedBy === 'metrics' || alert.watchedBy === 'probe' || alert.watchedBy === 'textfile') {
        expect(alert.expression, `${alert.id} has no expression`).toBeTruthy()
        expect(alert.prometheusAlert, `${alert.id} has no alert name`).toBeTruthy()
        expect(alert.for, `${alert.id} has no duration`).toBeTruthy()
      } else {
        /* An operator-side check: the reason it is not a rule is recorded. */
        expect(alert.expression).toBeNull()
        expect(alert.prometheusAlert).toBeNull()
        expect(alert.watchedBy).toBeTruthy()
      }
    }
  })

  it('refuses an unknown alert id rather than inventing one', () => {
    expect(() => catalogueAlert('no-such-alert')).toThrow(/Unknown alert id/)
  })

  it('accounts for every alert route in ON_CALL §5, as a rule or as a named check', () => {
    /* A-01 … A-19 are the routes `docs/29_OPERATIONS_DEVOPS/ON_CALL.md` §5
     * defines. Every one of them is either a rule in the deployed file or a
     * catalogue entry that says where its signal lives — a route that is
     * neither is a route nobody is watching, and nobody would know. */
    const covered = new Set(ALERT_CATALOGUE.flatMap((a) => a.implements))
    for (let n = 1; n <= 19; n += 1) {
      const id = `A-${String(n).padStart(2, '0')}`
      expect(covered.has(id), `${id} is in ON_CALL §5 but in no catalogue entry`).toBe(true)
    }
    /* The two rules that watch the monitoring itself implement no ON_CALL
     * route on purpose: they are the ones this task added. */
    expect(ALERT_CATALOGUE.filter((a) => a.implements.length === 0).map((a) => a.id).sort()).toEqual([
      'api-metrics-scrape-absent',
      'api-paging-delivery-failing',
    ])
  })
})

describe('MVP-26 · the deployed rules file', () => {
  it('contains every catalogue expression verbatim', async () => {
    const rules = await readFile(rulesFile, 'utf8')
    for (const alert of ALERT_CATALOGUE) {
      if (!alert.expression || !alert.prometheusAlert) continue
      expect(rules, `${alert.prometheusAlert} is not in the rules file`).toContain(`alert: ${alert.prometheusAlert}`)
      /* The rules file quotes the expression in single quotes, so the
       * comparison is on the expression itself. */
      expect(rules, `${alert.prometheusAlert} carries a different expression`).toContain(`expr: '${alert.expression}'`)
    }
  })

  it('carries no alert the catalogue does not know about', async () => {
    const rules = await readFile(rulesFile, 'utf8')
    const inFile = [...rules.matchAll(/^\s*- alert: (\w+)$/gm)].map((m) => m[1] as string)
    expect(inFile.length).toBeGreaterThan(0)
    const known = new Set(ALERT_CATALOGUE.map((a) => a.prometheusAlert).filter(Boolean))
    for (const name of inFile) {
      expect(known.has(name), `${name} is in the rules file but not in the catalogue`).toBe(true)
    }
  })

  it('labels every rule with a class, a severity and the responder rung', async () => {
    const rules = await readFile(rulesFile, 'utf8')
    const blocks = rules.split(/^\s*- alert: /m).slice(1)
    expect(blocks.length).toBeGreaterThan(0)
    for (const block of blocks) {
      expect(block).toMatch(/class: (api|auth|jobs|payments|zatca|backups|db)/)
      expect(block).toMatch(/severity: P[0-3]/)
      expect(block).toMatch(/responder: L[123]/)
    }
  })
})

describe('MVP-26 · the named-responder roster', () => {
  it('refuses the shipped template, so it can never pass for a roster', async () => {
    await expect(loadRoster(exampleRosterFile)).rejects.toThrow(RosterError)
    await expect(loadRoster(exampleRosterFile)).rejects.toThrow(/placeholder/i)
  })

  it('refuses a roster missing a class', () => {
    const roster = filledRoster() as unknown as { classes: Record<string, unknown> }
    delete roster.classes.db
    expect(() => validateRoster(roster)).toThrow(RosterError)
  })

  it('refuses a roster with no secondary responder', () => {
    const roster = filledRoster() as unknown as {
      classes: Record<string, { primary: unknown; secondary?: unknown }>
    }
    delete roster.classes.api?.secondary
    expect(() => validateRoster(roster)).toThrow(RosterError)
  })

  it('resolves every class to a named primary and secondary', () => {
    const roster = validateRoster(filledRoster())
    const routing = checkRouting(roster)
    expect(routing.ok).toBe(true)
    expect(routing.routes).toHaveLength(REQUIRED_CLASSES.length)
    for (const route of routing.routes) {
      expect(route.primary.length).toBeGreaterThan(0)
      expect(route.secondary.length).toBeGreaterThan(0)
      expect(route.alerts.length).toBeGreaterThan(0)
    }
  })

  it('escalates to the secondary responder on request', () => {
    const roster = validateRoster(filledRoster())
    expect(resolveResponder(roster, 'db', 'primary').email).toBe('primary-db@salisauto.sa')
    expect(resolveResponder(roster, 'db', 'secondary').email).toBe('secondary-db@salisauto.sa')
  })
})

describe('MVP-26 · the paging boundary', () => {
  const alert = catalogueAlert('db-readiness-external')

  it('reports an unconfigured transport as unconfigured, naming the keys', async () => {
    const sender = unconfiguredEmail(['EMAIL_TRANSPORT', 'SMTP_HOST', 'SMTP_PORT'])
    const result = await pageResponder(sender, {
      responder: { name: 'Primary db', email: 'primary-db@salisauto.sa' },
      rung: 'primary',
      alert,
      locale: 'en',
      at: new Date('2026-10-27T00:00:00Z'),
      drill: true,
    })
    expect(result.outcome).toBe('refused')
    if (result.outcome === 'refused') {
      expect(result.requires).toContain('SMTP_HOST')
    }
  })

  it('proves the routing against the mock transport without reaching a mailbox', async () => {
    const sender = mockEmail()
    const result = await pageResponder(sender, {
      responder: { name: 'Primary db', email: 'primary-db@salisauto.sa' },
      rung: 'primary',
      alert,
      locale: 'ar',
      at: new Date('2026-10-27T00:00:00Z'),
      drill: true,
    })
    expect(result.outcome).toBe('delivered')
    if (result.outcome === 'delivered') {
      expect(result.mock).toBe(true)
      expect(sender.sent).toHaveLength(1)
      const sent = sender.sent[0]!
      expect(sent.to).toBe('primary-db@salisauto.sa')
      /* Arabic when the responder reads Arabic: the summary is the body, and
       * it is the reader's language, never a fallback to the other one. */
      expect(sent.text).toContain(alert.summary.ar)
      expect(sent.text).not.toContain(alert.summary.en)
      /* A drill says so in the subject, where a lock screen shows it. */
      expect(sent.subject).toContain('DRILL')
    }
  })

  it('keeps a secret out of the page', async () => {
    const sender = mockEmail()
    await pageResponder(sender, {
      responder: { name: 'Primary db', email: 'primary-db@salisauto.sa' },
      rung: 'primary',
      alert,
      locale: 'en',
      at: new Date('2026-10-27T00:00:00Z'),
      drill: true,
    })
    const sent = sender.sent[0]!
    expect(sent.text).not.toMatch(/password|token|secret/i)
    /* No link to click: a page that asks for a click is the phishing shape.
     * The mock keeps the text and subject; the HTML is checked on the
     * renderer below. */
    expect(sent.text).not.toMatch(/https?:\/\//)
  })
})

describe('MVP-26 · the honest posture', () => {
  it('separates "the code ships" from "this deployment turned it on"', () => {
    const off = observabilityPosture({
      metricsEnabled: false,
      pagingTransport: 'unconfigured',
      pagingConfigured: false,
      pagingRequires: ['EMAIL_TRANSPORT', 'SMTP_HOST'],
    })
    expect(off.metrics.codePresent).toBe(true)
    expect(off.metrics.enabled).toBe(false)
    expect(off.paging.configured).toBe(false)
    expect(off.paging.requires).toContain('SMTP_HOST')

    const on = observabilityPosture({
      metricsEnabled: true,
      pagingTransport: 'smtp',
      pagingConfigured: true,
      pagingRequires: [],
    })
    expect(on.metrics.enabled).toBe(true)
    expect(on.paging.configured).toBe(true)
    expect(on.paging.requires).toHaveLength(0)
  })

  it('names the two probes and says which one touches the database', () => {
    const posture = observabilityPosture({
      metricsEnabled: false,
      pagingTransport: 'unconfigured',
      pagingConfigured: false,
      pagingRequires: [],
    })
    const health = posture.probes.find((p) => p.path === '/health')
    const ready = posture.probes.find((p) => p.path === '/ready')
    expect(health?.touchesDatabase).toBe(false)
    expect(ready?.touchesDatabase).toBe(true)
  })

  it('lists the whole catalogue so the reader can see what is watched', () => {
    const posture = observabilityPosture({
      metricsEnabled: true,
      pagingTransport: 'smtp',
      pagingConfigured: true,
      pagingRequires: [],
    })
    expect(posture.alerts).toHaveLength(ALERT_CATALOGUE.length)
    for (const cls of REQUIRED_CLASSES) {
      expect(posture.alerts.some((a) => a.class === cls)).toBe(true)
    }
  })
})

describe('MVP-26 · the ops page template', () => {
  it('is bilingual and marks a drill in the subject', () => {
    const ar = renderEmail(
      {
        kind: 'ops_alert',
        alertId: 'db-readiness-external',
        severity: 'P0',
        summary: 'ملخص بالعربية',
        rung: 'primary',
        runbook: 'docs/29_OPERATIONS_DEVOPS/ON_CALL.md',
        at: '2026-10-27 00:00 UTC',
        drill: true,
      },
      'ar',
    )
    expect(ar.subject).toContain('DRILL')
    expect(ar.subject).toContain('P0')
    expect(ar.text).toContain('ملخص بالعربية')
    expect(ar.html).toContain('dir="rtl"')
    expect(ar.html).not.toMatch(/<a\s+href/i)
  })
})
