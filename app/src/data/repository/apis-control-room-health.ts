/* The Control Room's health group — CRHealth, CRIncident, CRAnalytics,
 * CRReleases — as one slice of `ControlRoomApi` (`./apis-control-room.ts`
 * declares the methods and spreads these two implementations in).
 *
 * A file of its own so the shared client stays small while twenty screens
 * extend it. Rows: `./rows-control-room.ts`; demo content:
 * `./fixtures-control-room-health.ts`. */
import type { ControlRoomApi } from './apis-control-room'
import type { CrDemoData } from './fixtures-control-room'
import type { CrIncidentDetail, CrIncidentUpdate, CrReleaseDraft, CrReleaseRow, CrReleaseRuleKey } from './rows-control-room'
import { RepositoryError } from './types'

const NOT_SERVED = (what: string) =>
  new RepositoryError('unsupported', `The server does not serve ${what} to the Control Room yet.`, { status: 501 })

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function find<T extends { id: string }>(rows: T[], id: string, what: string): T {
  const row = rows.find((r) => r.id === id)
  if (!row) throw new RepositoryError('not_found', `${what} ${id} was not found.`, { status: 404 })
  return row
}

export type HealthGroupApi = Pick<
  ControlRoomApi,
  | 'health'
  | 'actOnHealthCheck'
  | 'incident'
  | 'actOnIncident'
  | 'sendIncidentUpdate'
  | 'analytics'
  | 'nudgeFunnelStep'
  | 'releases'
  | 'actOnRelease'
  | 'setReleaseRule'
  | 'createRelease'
>

/** No server route serves any of these yet (planned endpoints:
 *  `project/handoff/API_ENDPOINTS.md`, "Control Room"). `/system/status` is a
 *  tenant's own view under `settings:v`, not the platform's, so it is not a
 *  stand-in for `health`. */
export function liveHealthGroup(): HealthGroupApi {
  return {
    async health() {
      throw NOT_SERVED('platform health')
    },
    async actOnHealthCheck() {
      throw NOT_SERVED('health actions')
    },
    async incident() {
      throw NOT_SERVED('incidents')
    },
    async actOnIncident() {
      throw NOT_SERVED('incident actions')
    },
    async sendIncidentUpdate() {
      throw NOT_SERVED('incident updates')
    },
    async analytics() {
      throw NOT_SERVED('platform analytics')
    },
    async nudgeFunnelStep() {
      throw NOT_SERVED('onboarding messages')
    },
    async releases() {
      throw NOT_SERVED('releases and feature flags')
    },
    async actOnRelease() {
      throw NOT_SERVED('release actions')
    },
    async setReleaseRule() {
      throw NOT_SERVED('release rules')
    },
    async createRelease() {
      throw NOT_SERVED('releases')
    },
  }
}

const HOUR = 60 * 60_000

/** How long after an update the next one is due. */
const INCIDENT_UPDATE_INTERVAL_MS = 30 * 60_000

/** The share of active tenants «توسيع لـ 50%» takes a rollout to. */
export const RELEASE_EXPAND_PCT = 50

const conflict = (message: string) => new RepositoryError('conflict', message, { status: 409 })
const invalid = (message: string, field?: string) =>
  new RepositoryError('validation_failed', message, { field, status: 422 })

/** When a release scheduled `when` goes out, from `now`. */
export function releaseTime(when: CrReleaseDraft['when'], now: Date): Date {
  if (when === 'now') return new Date(now)
  const d = new Date(now)
  d.setHours(23, 0, 0, 0)
  if (when === 'tomorrow' || d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1)
  return d
}

export function demoHealthGroup(data: () => CrDemoData): HealthGroupApi {
  const group = () => data().healthGroup
  const incidentOf = (id: string) => {
    const row = data().incidents.find((i) => i.id === id || i.code === id)
    if (!row) throw new RepositoryError('not_found', `Incident ${id} was not found.`, { status: 404 })
    const detail = group().incidentDetails[row.id]
    if (!detail) throw new RepositoryError('not_found', `Incident ${id} has no record.`, { status: 404 })
    return { row, detail }
  }
  const linkedTickets = (incidentId: string) =>
    group().incidentDetails[incidentId].unlistedLinkedTickets + data().tickets.filter((t) => t.incidentId === incidentId).length

  return {
    async health() {
      const d = data()
      return clone({
        checkedAt: new Date().toISOString(),
        checks: d.healthGroup.checks,
        resources: d.healthGroup.resources,
        onCall: { now: d.staff.find((s) => s.onCall) ?? null, next: d.healthGroup.onCallNext },
        activeIncident: d.incidents.find((i) => i.status !== 'resolved') ?? null,
        staff: d.staff,
      })
    },

    async actOnHealthCheck(checkId, actor) {
      const row = find(group().checks, checkId, 'Health check')
      if (!row.action) throw invalid('This line has no action.')
      if (row.done) throw conflict('This has already been done.')
      const before = clone(row)
      const at = new Date().toISOString()
      let assigneeId: string | null = null
      let count: number | null = null
      if (row.action === 'add_workers') {
        count = 2
      } else if (row.action === 'escalate') {
        assigneeId = data().staff.find((s) => s.onCall)?.id ?? null
      } else {
        /* A renewed certificate is good for a year, and its alert closes. */
        row.metrics = row.metrics.map((m) =>
          m.kind === 'expires_at' ? { kind: 'expires_at', at: new Date(Date.now() + 365 * 24 * HOUR).toISOString() } : m,
        )
        row.state = 'ok'
        row.alert = false
      }
      row.done = { action: row.action, at, byName: actor.name, assigneeId, count }
      return {
        check: clone(row),
        async undo() {
          Object.assign(row, before)
        },
      }
    },

    async incident(id) {
      const { row, detail } = incidentOf(id)
      const d = data()
      const result: CrIncidentDetail = {
        stage: detail.stage,
        events: detail.events,
        othersAffected: detail.othersAffected,
        updates: detail.updates,
        statusPage: detail.statusPage,
        nextUpdateDueAt: detail.nextUpdateDueAt,
        draft: detail.draft,
        rootCause: detail.rootCause,
        whatWorked: detail.whatWorked,
        followUps: detail.followUps,
        assurance: detail.assurance,
        incident: row,
        lead: d.staff.find((s) => s.id === row.leadId) ?? null,
        comms: d.staff.find((s) => s.id === detail.commsId) ?? null,
        linkedTickets: linkedTickets(row.id),
        affected: detail.affected.map((a) => {
          const tenant = d.tenants.find((t) => t.id === a.tenantId)
          return {
            ...a,
            name: tenant?.name ?? a.tenantId,
            nameAr: tenant?.nameAr ?? null,
            branches: tenant?.branches ?? null,
          }
        }),
      }
      return clone(result)
    },

    async actOnIncident(incidentId, target, actor) {
      const { detail } = incidentOf(incidentId)
      if (target.kind === 'approve_step') {
        const step = find(detail.events, target.id, 'Incident step')
        if (!step.approval) throw invalid('This step needs no approval.')
        if (step.approval.approvedAt) throw conflict('This step has already been approved.')
        step.approval = { approvedAt: new Date().toISOString(), approvedBy: actor.name }
        return {
          async undo() {
            step.approval = { approvedAt: null, approvedBy: null }
          },
        }
      }
      const followUp = find(detail.followUps, target.id, 'Follow-up')
      if (followUp.taskCreatedAt) throw conflict('A task already exists for this follow-up.')
      followUp.taskCreatedAt = new Date().toISOString()
      return {
        async undo() {
          followUp.taskCreatedAt = null
        },
      }
    },

    async sendIncidentUpdate(incidentId, draft) {
      const { row, detail } = incidentOf(incidentId)
      const message = draft.message.trim()
      if (!message) throw invalid('An update needs a message.', 'message')
      if (row.status === 'resolved') throw conflict('This incident is resolved.')
      const now = new Date()
      const at = now.toISOString()
      const update: CrIncidentUpdate = {
        id: `upd-${row.id}-${now.getTime()}`,
        n: Math.max(row.updatesSent, ...detail.updates.map((u) => u.n)) + 1,
        at,
        message,
        channels: draft.channels,
        tenants: row.affectedTenants,
        readBy: 0,
        attachedToTickets: draft.attachToTickets ? linkedTickets(row.id) : 0,
      }
      const before = {
        lastUpdateAt: row.lastUpdateAt,
        statusPageAt: detail.statusPage.updatedAt,
        nextDue: detail.nextUpdateDueAt,
      }
      const nextDue = new Date(now.getTime() + INCIDENT_UPDATE_INTERVAL_MS).toISOString()
      detail.updates.push(update)
      row.updatesSent += 1
      row.lastUpdateAt = at
      /* Only the full set of channels includes the public status page. */
      if (draft.channels === 'all') detail.statusPage.updatedAt = at
      detail.nextUpdateDueAt = nextDue
      return {
        update: clone(update),
        async undo() {
          const index = detail.updates.findIndex((u) => u.id === update.id)
          if (index >= 0) detail.updates.splice(index, 1)
          row.updatesSent -= 1
          /* Put back only what this update set, so a later write survives. */
          if (row.lastUpdateAt === at) row.lastUpdateAt = before.lastUpdateAt
          if (detail.statusPage.updatedAt === at) detail.statusPage.updatedAt = before.statusPageAt
          if (detail.nextUpdateDueAt === nextDue) detail.nextUpdateDueAt = before.nextDue
        },
      }
    },

    async analytics() {
      return clone(group().analytics)
    },

    async nudgeFunnelStep(step) {
      const funnel = group().analytics.funnel
      const index = funnel.findIndex((r) => r.step === step)
      if (index < 0) throw new RepositoryError('not_found', `Funnel step ${step} was not found.`, { status: 404 })
      if (index === 0) throw invalid('Every workshop starts at sign-up.')
      const row = funnel[index]
      if (row.nudge) throw conflict('The help message has already been sent.')
      const stopped = funnel[index - 1].tenants - row.tenants
      if (stopped <= 0) throw invalid('No workshop is stopped before this step.')
      row.nudge = { at: new Date().toISOString(), tenants: stopped }
      return {
        async undo() {
          row.nudge = null
        },
      }
    },

    async releases() {
      const g = group()
      const published = g.releases.map((r) => r.publishedAt).filter((v): v is string => v !== null).sort()
      return clone({
        releases: g.releases,
        flags: g.flags,
        announcements: g.announcements,
        deploy: { ...g.deploy, lastDeployAt: published.at(-1) ?? null },
        rules: g.rules,
        peakHours: g.peakHours,
        staff: data().staff,
      })
    },

    async actOnRelease(target, actor) {
      const g = group()
      if (target.kind === 'advance_flag') {
        const flag = find(g.flags, target.id, 'Feature flag')
        if (!flag.next) throw conflict('This feature has no next step.')
        const before = clone(flag)
        const { kind, tenants } = flag.next
        if (kind === 'add_tenants') {
          flag.tenants = (flag.tenants ?? 0) + tenants
        } else {
          flag.state = 'pilot'
          flag.tenants = tenants
        }
        flag.done = { kind, tenants, at: new Date().toISOString() }
        flag.next = null
        return {
          async undo() {
            Object.assign(flag, before)
          },
        }
      }
      const release = find(g.releases, target.id, 'Release')
      if (target.kind === 'approve_release') {
        if (release.status !== 'scheduled') throw conflict('Only a scheduled release can be approved.')
        release.status = 'approved'
        release.approvedBy = actor.name
        return {
          async undo() {
            release.status = 'scheduled'
            release.approvedBy = null
          },
        }
      }
      if (release.status !== 'rolling_out' || (release.reachPct ?? 0) >= RELEASE_EXPAND_PCT) {
        throw conflict(`This release already reaches ${RELEASE_EXPAND_PCT}% or more.`)
      }
      const before = { reachPct: release.reachPct, reachTenants: release.reachTenants }
      release.reachPct = RELEASE_EXPAND_PCT
      release.reachTenants = Math.round((data().today.activeTenants * RELEASE_EXPAND_PCT) / 100)
      return {
        async undo() {
          Object.assign(release, before)
        },
      }
    },

    async setReleaseRule(key, on) {
      const rule = group().rules.find((r) => r.key === key)
      if (!rule) throw new RepositoryError('not_found', `Release rule ${key} was not found.`, { status: 404 })
      const before = rule.on
      rule.on = on
      return {
        async undo() {
          rule.on = before
        },
      }
    },

    async createRelease(draft, actor) {
      const g = group()
      const version = draft.version.trim()
      const notes = draft.notes.trim()
      if (!/^\d+\.\d+(\.\d+)?$/.test(version)) throw invalid('A version is numbers and dots, such as 2.15.', 'version')
      if (g.releases.some((r) => r.version === version)) throw invalid(`Version ${version} already exists.`, 'version')
      if (!notes) throw invalid('Say what changed.', 'notes')
      const ruleOn = (key: CrReleaseRuleKey) => g.rules.find((r) => r.key === key)?.on === true
      if (draft.rollout === 'everyone' && ruleOn('gradual_required')) {
        throw invalid('Gradual rollout is required.', 'rollout')
      }
      const now = new Date()
      const hour = now.getHours()
      if (draft.when === 'now' && ruleOn('no_peak_hours') && hour >= g.peakHours.from && hour < g.peakHours.to) {
        throw invalid('No release goes out during peak hours.', 'when')
      }
      const goesOut = releaseTime(draft.when, now).toISOString()
      const live = draft.when === 'now'
      /* The operator writes what changed once, in their own language; both
       * names carry it until someone gives the other language. */
      const release: CrReleaseRow = {
        id: `rel-${now.getTime()}`,
        version,
        title: notes,
        titleAr: notes,
        status: live ? 'rolling_out' : 'scheduled',
        rollout: draft.rollout,
        scheduledAt: live ? null : goesOut,
        publishedAt: live ? goesOut : null,
        ownerId: null,
        ownerName: actor.name,
        testsPassPct: null,
        reachTenants: null,
        reachPct: live ? (draft.rollout === 'gradual' ? 10 : draft.rollout === 'everyone' ? 100 : null) : null,
        errorsSinceRelease: live ? 0 : null,
        approvedBy: null,
      }
      g.releases.unshift(release)
      return {
        release: clone(release),
        async undo() {
          const index = group().releases.findIndex((r) => r.id === release.id)
          if (index >= 0) group().releases.splice(index, 1)
        },
      }
    },
  }
}
