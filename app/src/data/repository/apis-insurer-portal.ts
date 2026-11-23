/** The insurer claims portal's data seam. There is no live server route for
 *  any of these boards yet, so the client is the demo store only: every read
 *  answers from `seedInsurerPortal`, every write changes that store and hands
 *  back an `undo`, the shape the Control Room's clients already use.
 *
 *  `mode` is `'demo'` always; a screen that must not show invented figures on
 *  a live build can branch on it. Reads clone, so a screen can never mutate
 *  the store through a row it holds. */
import { seedInsurerPortal, type InsurerSeed } from './fixtures-insurer-portal'
import type {
  InsAutoRuleKey,
  InsClaimDetail,
  InsClaims,
  InsDecisionDraft,
  InsHome,
  InsLineChoice,
  InsNetwork,
  InsPayments,
  InsPhotoKey,
  InsQueueRow,
  InsSettings,
  InsStaffInviteDraft,
  InsStaffRole,
  InsSurvey,
  InsWorkshopInviteDraft,
} from './rows-insurer-portal'
import { RepositoryError } from './types'

export interface InsUndoable {
  undo: () => Promise<void>
}

/** The boards whose lines carry an action. */
export type InsBoard = 'home' | 'claims' | 'detail' | 'network' | 'payments' | 'settings'

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

const ROLE_WORDS: Record<InsStaffRole, readonly [string, string]> = {
  reviewer: ['Claims reviewer', 'مراجع مطالبات'],
  surveyor: ['Field surveyor', 'معاين ميداني'],
  finance: ['Finance', 'المالية'],
  manager: ['Claims manager', 'مدير المطالبات'],
}

export interface InsurerPortalApi {
  mode: 'demo'
  home(): Promise<InsHome>
  claims(): Promise<InsClaims>
  claimDetail(): Promise<InsClaimDetail>
  network(): Promise<InsNetwork>
  payments(): Promise<InsPayments>
  settings(): Promise<InsSettings>
  survey(): Promise<InsSurvey>
  /** The one action of a queue line; the line then shows its outcome. */
  actOnRow(board: InsBoard, rowId: string): Promise<InsUndoable>
  /** Approve every estimate under the threshold that matches network prices. */
  approveSuggested(): Promise<InsUndoable>
  /** The payments suggestion: one payout for every ready invoice. */
  createPayout(): Promise<InsUndoable>
  setAutoRule(key: InsAutoRuleKey, on: boolean): Promise<InsUndoable>
  sendDecision(draft: InsDecisionDraft): Promise<InsUndoable>
  inviteWorkshop(draft: InsWorkshopInviteDraft): Promise<InsUndoable>
  inviteStaff(draft: InsStaffInviteDraft): Promise<InsUndoable>
  takeShot(key: InsPhotoKey): Promise<void>
  setLineChoice(itemId: string, choice: InsLineChoice): Promise<void>
  sendReport(): Promise<InsUndoable>
}

const invalid = (field: string, message: string) =>
  new RepositoryError('validation_failed', message, { field, status: 422 })

export function createDemoInsurerPortalApi(seed: InsurerSeed = seedInsurerPortal()): InsurerPortalApi {
  const store = seed

  const outcomesOf = (board: InsBoard): Record<string, boolean> => {
    switch (board) {
      case 'home':
        return store.home.outcomes
      case 'claims':
        return store.claims.outcomes
      case 'detail':
        return store.detail.outcomes
      case 'network':
        return store.network.outcomes
      case 'payments':
        return store.payments.outcomes
      case 'settings':
        return store.settings.outcomes
    }
  }

  const rowsOf = (board: InsBoard): InsQueueRow[] => {
    switch (board) {
      case 'home':
        return store.home.rows
      case 'claims':
        return store.claims.rows
      case 'detail':
        return store.detail.lines
      case 'network':
        return store.network.rows
      case 'payments':
        return store.payments.rows
      case 'settings':
        return store.settings.rows
    }
  }

  /** Flip one thing and give back the way to flip it again. */
  const flip = (apply: () => void, revert: () => void): InsUndoable => {
    apply()
    return { undo: async () => revert() }
  }

  return {
    mode: 'demo',
    home: async () => clone(store.home),
    claims: async () => clone(store.claims),
    claimDetail: async () => clone(store.detail),
    network: async () => clone(store.network),
    payments: async () => clone(store.payments),
    settings: async () => clone(store.settings),
    survey: async () => clone(store.survey),

    async actOnRow(board, rowId) {
      const row = rowsOf(board).find((r) => r.id === rowId)
      if (!row || !row.action) throw new RepositoryError('not_found', `Line ${rowId} has no action.`, { status: 404 })
      const outcomes = outcomesOf(board)
      return flip(
        () => {
          outcomes[rowId] = true
        },
        () => {
          delete outcomes[rowId]
        },
      )
    },

    async approveSuggested() {
      return flip(
        () => {
          store.home.suggestion.done = true
        },
        () => {
          store.home.suggestion.done = false
        },
      )
    },

    async createPayout() {
      return flip(
        () => {
          store.payments.suggestion.done = true
        },
        () => {
          store.payments.suggestion.done = false
        },
      )
    },

    async setAutoRule(key, on) {
      const rule = store.claims.autoRules.find((r) => r.key === key)
      if (!rule) throw new RepositoryError('not_found', `Rule ${key} was not found.`, { status: 404 })
      const before = rule.on
      return flip(
        () => {
          rule.on = on
        },
        () => {
          rule.on = before
        },
      )
    },

    async sendDecision(draft) {
      if (!draft.choice) throw invalid('choice', 'Choose a decision.')
      return flip(
        () => {
          store.detail.decisionSent = true
        },
        () => {
          store.detail.decisionSent = false
        },
      )
    },

    async inviteWorkshop(draft) {
      const name = draft.name.trim()
      if (!name) throw invalid('name', 'Name the workshop.')
      const row: InsQueueRow = {
        id: `n-invite-${store.network.rows.length + 1}`,
        title: name,
        titleAr: name,
        subtitle: 'Network invitation · not accepted yet',
        subtitleAr: 'دعوة للشبكة · لم تُقبل بعد',
        amountHalalas: null,
        figure: null,
        chip: 'invited',
        action: 'remind',
        outcome: 'reminder_sent',
        tags: ['inv'],
      }
      return flip(
        () => {
          store.network.rows.push(row)
          store.network.counts.pendingInvites += 1
        },
        () => {
          store.network.rows = store.network.rows.filter((r) => r.id !== row.id)
          store.network.counts.pendingInvites -= 1
        },
      )
    },

    async inviteStaff(draft) {
      const name = draft.name.trim()
      const email = draft.email.trim()
      if (!name) throw invalid('name', 'Name the colleague.')
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalid('email', 'Give a work email.')
      const [en, ar] = ROLE_WORDS[draft.role]
      const row: InsQueueRow = {
        id: `s-invite-${store.settings.rows.length + 1}`,
        title: name,
        titleAr: name,
        subtitle: en,
        subtitleAr: ar,
        amountHalalas: null,
        figure: null,
        chip: null,
        action: null,
        outcome: null,
        tags: ['t0'],
      }
      return flip(
        () => {
          store.settings.rows.splice(3, 0, row)
        },
        () => {
          store.settings.rows = store.settings.rows.filter((r) => r.id !== row.id)
        },
      )
    },

    async takeShot(key) {
      const shot = store.survey.shots.find((s) => s.key === key)
      if (shot) shot.taken = true
    },

    async setLineChoice(itemId, choice) {
      const item = store.survey.items.find((i) => i.id === itemId)
      if (item) item.choice = choice
    },

    async sendReport() {
      if (store.survey.shots.some((s) => !s.taken)) throw invalid('shots', 'Every photo is required.')
      return flip(
        () => {
          store.survey.sent = true
        },
        () => {
          store.survey.sent = false
        },
      )
    },
  }
}

export const insurerPortalApi: InsurerPortalApi = createDemoInsurerPortalApi()
