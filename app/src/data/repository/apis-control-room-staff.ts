/* One slice of the Control Room's data seam (`./apis-control-room.ts`): the
 * staff group — CRStaff, CRSecurity, CRHelp and CRMore. Its own module for
 * the 1,000-line ratchet; the methods are part of `ControlRoomApi` (the
 * interface there extends `CrStaffGroupApi`) and both clients spread these
 * implementations in. */
import type { CrDemoData } from './fixtures-control-room'
import type {
  CrDecisionOutcome,
  CrHelp,
  CrHelpArticleDraft,
  CrHelpArticleRow,
  CrHelpGapRow,
  CrHelpSettingKey,
  CrSecurity,
  CrSecurityAlertKind,
  CrSecurityPolicyKey,
  CrSecurityResolution,
  CrStaffRow,
  CrTeam,
  CrTeamInviteDraft,
  CrTeamInviteRow,
  CrTeamPolicyKey,
  CrUndoable,
} from './rows-control-room'
import { RepositoryError } from './types'

const NOT_SERVED = (what: string) =>
  new RepositoryError('unsupported', `The server does not serve ${what} to the Control Room yet.`, { status: 501 })

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function find<T extends { id: string }>(rows: T[], id: string, what: string): T {
  const row = rows.find((r) => r.id === id)
  if (!row) throw new RepositoryError('not_found', `${what} ${id} was not found.`, { status: 404 })
  return row
}

/** The demo store's shape (`DemoState` in `./apis-control-room`). */
interface DemoState {
  data: CrDemoData
  outcomes: Record<string, CrDecisionOutcome>
}

/* ── Control Room · staff group ────────────────────────────────────────────
 * The team (CRStaff), security (CRSecurity) and help-centre (CRHelp) reads
 * and writes. `CrStaffGroupApi` joins `ControlRoomApi` through a second
 * declaration of it (TypeScript merges the two), so this group's methods stay
 * in one place. The live server serves
 * none of them yet; the planned routes are under "Control Room" in
 * `project/handoff/API_ENDPOINTS.md`. */

export interface CrInviteSent extends CrUndoable {
  invite: CrTeamInviteRow
}

export interface CrArticleSaved extends CrUndoable {
  article: CrHelpArticleRow
}

export interface CrDraftsCreated extends CrUndoable {
  count: number
}


export interface CrStaffGroupApi {
  /** «فريق سلس»: members, rota, roles, audit trail and safeguards. */
  team(): Promise<CrTeam>
  inviteTeamMember(draft: CrTeamInviteDraft): Promise<CrInviteSent>
  approveShiftSwap(swapId: string): Promise<CrUndoable>
  setTeamPolicy(key: CrTeamPolicyKey, on: boolean): Promise<CrUndoable>

  /** «الأمان»: today's alerts, the sign-in policies and the last checks. */
  security(): Promise<CrSecurity>
  /** Take the one action an alert offers (lock, ask the owner, revoke). */
  resolveSecurityAlert(alertId: string): Promise<CrUndoable>
  /** Send every owner without two-step verification the activation. */
  sendMfaActivation(): Promise<CrUndoable>
  setSecurityPolicy(key: CrSecurityPolicyKey, on: boolean): Promise<CrUndoable>

  /** «مركز المساعدة»: articles, unanswered questions, display settings. */
  help(): Promise<CrHelp>
  createHelpArticle(draft: CrHelpArticleDraft): Promise<CrArticleSaved>
  publishHelpArticle(articleId: string): Promise<CrUndoable>
  /** Give an outdated article to the reviewer to update. */
  assignHelpUpdate(articleId: string): Promise<CrUndoable>
  /** Draft an article for an unanswered question from the team's last reply. */
  draftFromGap(gapId: string): Promise<CrArticleSaved>
  /** The same, for every unanswered question that has no draft yet. */
  draftAllGaps(): Promise<CrDraftsCreated>
  setHelpSetting(key: CrHelpSettingKey, on: boolean): Promise<CrUndoable>
}

export function staffGroupLive(): CrStaffGroupApi {
  return {
    async team() {
      throw NOT_SERVED('the team')
    },
    async inviteTeamMember() {
      throw NOT_SERVED('team invitations')
    },
    async approveShiftSwap() {
      throw NOT_SERVED('the on-call rota')
    },
    async setTeamPolicy() {
      throw NOT_SERVED('team safeguards')
    },
    async security() {
      throw NOT_SERVED('security alerts')
    },
    async resolveSecurityAlert() {
      throw NOT_SERVED('security actions')
    },
    async sendMfaActivation() {
      throw NOT_SERVED('two-step verification invitations')
    },
    async setSecurityPolicy() {
      throw NOT_SERVED('security policies')
    },
    async help() {
      throw NOT_SERVED('the help centre')
    },
    async createHelpArticle() {
      throw NOT_SERVED('help articles')
    },
    async publishHelpArticle() {
      throw NOT_SERVED('help articles')
    },
    async assignHelpUpdate() {
      throw NOT_SERVED('help articles')
    },
    async draftFromGap() {
      throw NOT_SERVED('help articles')
    },
    async draftAllGaps() {
      throw NOT_SERVED('help articles')
    },
    async setHelpSetting() {
      throw NOT_SERVED('help-centre settings')
    },
  }
}

const EMAIL = /^[^\s@]+@([^\s@]+\.[^\s@]+)$/

export function staffGroupDemo(store: () => DemoState): CrStaffGroupApi {
  const team = async (): Promise<CrTeam> => {
    const { data } = store()
    return clone({ ...data.team, staff: data.staff })
  }

  const inviteTeamMember = async (draft: CrTeamInviteDraft): Promise<CrInviteSent> => {
    const { data } = store()
    const name = draft.name.trim()
    const email = draft.email.trim().toLowerCase()
    if (!name) throw new RepositoryError('validation_failed', 'An invitation needs a name.', { field: 'name', status: 422 })
    const domain = EMAIL.exec(email)?.[1]
    if (!domain) throw new RepositoryError('validation_failed', 'That is not an email address.', { field: 'email', status: 422 })
    if (domain !== data.team.companyDomain) {
      throw new RepositoryError('validation_failed', `Use a company address (@${data.team.companyDomain}).`, { field: 'email', status: 422 })
    }
    if (data.team.invites.some((i) => i.email === email)) {
      throw new RepositoryError('conflict', 'That address has already been invited.', { field: 'email', status: 409 })
    }
    const invite: CrTeamInviteRow = { id: `inv-${Date.now()}`, name, email, role: draft.role, sentAt: new Date().toISOString() }
    data.team.invites.unshift(invite)
    return {
      invite: clone(invite),
      async undo() {
        const list = store().data.team.invites
        const index = list.findIndex((i) => i.id === invite.id)
        if (index >= 0) list.splice(index, 1)
      },
    }
  }

  const approveShiftSwap = async (swapId: string): Promise<CrUndoable> => {
    const swap = find(store().data.team.swaps, swapId, 'Shift swap')
    if (swap.status !== 'pending') throw new RepositoryError('conflict', 'This swap has already been decided.', { status: 409 })
    swap.status = 'approved'
    return {
      async undo() {
        swap.status = 'pending'
      },
    }
  }

  const setTeamPolicy = async (key: CrTeamPolicyKey, on: boolean): Promise<CrUndoable> => {
    const policy = store().data.team.policies.find((p) => p.key === key)
    if (!policy) throw new RepositoryError('not_found', `Policy ${key} was not found.`, { status: 404 })
    if (policy.locked) throw new RepositoryError('forbidden', 'This safeguard cannot be switched off.', { status: 403 })
    const before = policy.on
    policy.on = on
    return {
      async undo() {
        policy.on = before
      },
    }
  }

  const security = async (): Promise<CrSecurity> => {
    const { data } = store()
    return clone({ ...data.security, staff: data.staff })
  }

  const resolveSecurityAlert = async (alertId: string): Promise<CrUndoable> => {
    const alert = find(store().data.security.alerts, alertId, 'Security alert')
    if (alert.resolution) throw new RepositoryError('conflict', 'This alert has already been acted on.', { status: 409 })
    const resolution = securityAction(alert.kind)
    if (!resolution) throw new RepositoryError('conflict', 'This alert has no action to take.', { status: 409 })
    alert.resolution = resolution
    return {
      async undo() {
        alert.resolution = null
      },
    }
  }

  const sendMfaActivation = async (): Promise<CrUndoable> => {
    const sec = store().data.security
    if (sec.mfaInviteSentAt) throw new RepositoryError('conflict', 'The activation has already been sent.', { status: 409 })
    if (sec.ownersWithoutMfa === 0) throw new RepositoryError('conflict', 'Every owner already uses two-step verification.', { status: 409 })
    sec.mfaInviteSentAt = new Date().toISOString()
    return {
      async undo() {
        sec.mfaInviteSentAt = null
      },
    }
  }

  const setSecurityPolicy = async (key: CrSecurityPolicyKey, on: boolean): Promise<CrUndoable> => {
    const policy = store().data.security.policies.find((p) => p.key === key)
    if (!policy) throw new RepositoryError('not_found', `Policy ${key} was not found.`, { status: 404 })
    const before = policy.on
    policy.on = on
    return {
      async undo() {
        policy.on = before
      },
    }
  }

  const help = async (): Promise<CrHelp> => {
    const { data } = store()
    return clone({ ...data.help, staff: data.staff })
  }

  /** Who reviews drafts and updates outdated articles: the requests reviewer. */
  const reviewer = (): CrStaffRow | null => store().data.staff.find((s) => s.role === 'review') ?? null

  const addArticle = (row: Omit<CrHelpArticleRow, 'id' | 'createdAt' | 'readsThisWeek' | 'ticketsAvoided' | 'helpfulPct' | 'videoSeconds' | 'staleReason'>) => {
    const now = Date.now()
    const articles = store().data.help.articles
    const article: CrHelpArticleRow = {
      id: `kb-${now}-${articles.length}`,
      createdAt: new Date(now).toISOString(),
      readsThisWeek: 0,
      ticketsAvoided: 0,
      helpfulPct: null,
      videoSeconds: null,
      staleReason: null,
      ...row,
    }
    articles.unshift(article)
    const remove = () => {
      const list = store().data.help.articles
      const index = list.findIndex((a) => a.id === article.id)
      if (index >= 0) list.splice(index, 1)
    }
    return { article, remove }
  }

  const createHelpArticle = async (draft: CrHelpArticleDraft): Promise<CrArticleSaved> => {
    const title = draft.title.trim()
    const body = draft.body.trim()
    if (!title) throw new RepositoryError('validation_failed', 'An article needs a title.', { field: 'title', status: 422 })
    if (!body) throw new RepositoryError('validation_failed', 'An article needs its text.', { field: 'body', status: 422 })
    const { article, remove } = addArticle({
      title,
      titleEn: null,
      section: draft.section,
      status: 'draft',
      body,
      assigneeId: reviewer()?.id ?? null,
      fromGapId: null,
      englishPending: draft.english,
    })
    return { article: clone(article), async undo() { remove() } }
  }

  const publishHelpArticle = async (articleId: string): Promise<CrUndoable> => {
    const article = find(store().data.help.articles, articleId, 'Article')
    if (article.status !== 'draft') throw new RepositoryError('conflict', 'Only a draft can be published.', { status: 409 })
    article.status = 'published'
    return {
      async undo() {
        article.status = 'draft'
      },
    }
  }

  const assignHelpUpdate = async (articleId: string): Promise<CrUndoable> => {
    const article = find(store().data.help.articles, articleId, 'Article')
    if (article.status !== 'outdated') throw new RepositoryError('conflict', 'Only an outdated article is given out for updating.', { status: 409 })
    const holder = reviewer()
    if (!holder) throw new RepositoryError('conflict', 'Nobody on the team reviews articles.', { status: 409 })
    if (article.assigneeId === holder.id) throw new RepositoryError('conflict', 'This update is already assigned.', { status: 409 })
    const before = article.assigneeId
    article.assigneeId = holder.id
    return {
      async undo() {
        article.assigneeId = before
      },
    }
  }

  const draftGap = (gap: CrHelpGapRow) => {
    const { article, remove } = addArticle({
      title: gap.question,
      titleEn: null,
      section: gap.section,
      status: 'draft',
      body: gap.lastReply,
      assigneeId: reviewer()?.id ?? null,
      fromGapId: gap.id,
      englishPending: store().data.help.settings.bilingual,
    })
    gap.draftArticleId = article.id
    return {
      article,
      revert: () => {
        remove()
        gap.draftArticleId = null
      },
    }
  }

  const draftFromGap = async (gapId: string): Promise<CrArticleSaved> => {
    const gap = find(store().data.help.gaps, gapId, 'Question')
    if (gap.draftArticleId) throw new RepositoryError('conflict', 'This question already has a draft.', { status: 409 })
    const { article, revert } = draftGap(gap)
    return { article: clone(article), async undo() { revert() } }
  }

  const draftAllGaps = async (): Promise<CrDraftsCreated> => {
    const open = store().data.help.gaps.filter((g) => !g.draftArticleId)
    const reverts = open.map((gap) => draftGap(gap).revert)
    return {
      count: reverts.length,
      async undo() {
        for (const revert of reverts.reverse()) revert()
      },
    }
  }

  const setHelpSetting = async (key: CrHelpSettingKey, on: boolean): Promise<CrUndoable> => {
    const settings = store().data.help.settings
    const before = settings[key]
    settings[key] = on
    return {
      async undo() {
        settings[key] = before
      },
    }
  }

  return {
    team,
    inviteTeamMember,
    approveShiftSwap,
    setTeamPolicy,
    security,
    resolveSecurityAlert,
    sendMfaActivation,
    setSecurityPolicy,
    help,
    createHelpArticle,
    publishHelpArticle,
    assignHelpUpdate,
    draftFromGap,
    draftAllGaps,
    setHelpSetting,
  }
}

/** The one action an alert of this kind offers, as the resolution it records;
 *  `null` for a line that only informs (an automatic lock, a consented
 *  support session). */
export function securityAction(kind: CrSecurityAlertKind): CrSecurityResolution | null {
  switch (kind) {
    case 'unusual_country':
      return 'locked_and_notified'
    case 'bulk_export':
      return 'owner_asked'
    case 'stale_api_key':
      return 'key_revoked'
    case 'failed_logins':
    case 'support_access':
      return null
  }
}
/* ── end Control Room · staff group ── */
