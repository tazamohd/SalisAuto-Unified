/** The Control Room's staff group: the team (CRStaff), security
 *  (CRSecurity), the help centre (CRHelp) and the More hub (CRMore).
 *
 *  The demo store is what the demo build shows, and every write raises a
 *  toast with «تراجع», so each one must undo to exactly the state before it.
 *  The live client must answer "not served" for every read and write until a
 *  server route exists. More is built from the nav table, so it is checked
 *  against that table rather than against a list.
 */
import { describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { createDemoControlRoomApi, createLiveControlRoomApi, securityAction } from '../../src/data/repository/apis-control-room'
import { seedControlRoom } from '../../src/data/repository/fixtures-control-room'
import { RepositoryError } from '../../src/data/repository'
import { CONTROL_ROOM_ROUTED, CR_DESTINATIONS, CR_TABS, crHref } from '../../src/screens/control-room/nav'
import { CRMore, moreDestinations } from '../../src/screens/control-room/CRMore'
import { CRStaff } from '../../src/screens/control-room/CRStaff'
import { CRSecurity } from '../../src/screens/control-room/CRSecurity'
import { CRHelp } from '../../src/screens/control-room/CRHelp'
import { SCREENS } from '../../src/screens/domains/control-room'
import { SCREEN_MODULE } from '../../src/data/generated/rbac'
import { arabic, renderScreen } from '../helpers/render'

const NOW = new Date('2026-11-12T10:00:00+03:00')
const demo = () => createDemoControlRoomApi(() => seedControlRoom(NOW))

describe('Control Room team (demo store)', () => {
  it('names every member, shift holder and audit actor from the staff list', async () => {
    const team = await demo().team()
    const ids = new Set(team.staff.map((s) => s.id))
    for (const m of team.members) expect(ids.has(m.staffId), m.staffId).toBe(true)
    for (const s of team.shifts) if (s.staffId) expect(ids.has(s.staffId)).toBe(true)
    for (const e of team.audit) expect(ids.has(e.actorId)).toBe(true)
    for (const s of team.swaps) expect(ids.has(s.fromId) && ids.has(s.toId)).toBe(true)
    for (const r of team.roles) if (r.refundLimitHalalas !== null) expect(Number.isInteger(r.refundLimitHalalas)).toBe(true)
  })

  it('lays the rota end to end over one day, so one slot always covers now', async () => {
    const { shifts } = await demo().team()
    for (let i = 1; i < shifts.length; i++) expect(shifts[i].startsAt).toBe(shifts[i - 1].endsAt)
    const span = Date.parse(shifts[shifts.length - 1].endsAt) - Date.parse(shifts[0].startsAt)
    expect(span).toBe(24 * 60 * 60_000)
    const now = NOW.getTime()
    expect(shifts.filter((s) => Date.parse(s.startsAt) <= now && now < Date.parse(s.endsAt))).toHaveLength(1)
  })

  it('approves a swap once, and Undo puts it back exactly', async () => {
    const api = demo()
    const before = await api.team()
    const swap = before.swaps.find((s) => s.status === 'pending')!
    const { undo } = await api.approveShiftSwap(swap.id)
    expect((await api.team()).swaps.find((s) => s.id === swap.id)?.status).toBe('approved')
    await expect(api.approveShiftSwap(swap.id)).rejects.toMatchObject({ code: 'conflict' })
    await undo()
    expect(await api.team()).toEqual(before)
  })

  it('invites only a named company address, once, and Undo withdraws it', async () => {
    const api = demo()
    const before = await api.team()
    const base = { name: 'Haya Al-Dosari', email: `haya@${before.companyDomain}`, role: 'support' } as const
    await expect(api.inviteTeamMember({ ...base, name: ' ' })).rejects.toMatchObject({ code: 'validation_failed', field: 'name' })
    await expect(api.inviteTeamMember({ ...base, email: 'haya' })).rejects.toMatchObject({ field: 'email' })
    await expect(api.inviteTeamMember({ ...base, email: 'haya@gmail.com' })).rejects.toMatchObject({ code: 'validation_failed', field: 'email' })

    const sent = await api.inviteTeamMember({ ...base, email: ` HAYA@${before.companyDomain.toUpperCase()} ` })
    expect(sent.invite.email).toBe(`haya@${before.companyDomain}`)
    expect((await api.team()).invites.map((i) => i.id)).toEqual([sent.invite.id])
    await expect(api.inviteTeamMember(base)).rejects.toMatchObject({ code: 'conflict' })

    await sent.undo()
    expect(await api.team()).toEqual(before)
  })

  it('switches a safeguard and back, and refuses to switch off the audit log', async () => {
    const api = demo()
    const before = await api.team()
    const { undo } = await api.setTeamPolicy('support_access_consent', false)
    expect((await api.team()).policies.find((p) => p.key === 'support_access_consent')?.on).toBe(false)
    await undo()
    expect(await api.team()).toEqual(before)
    await expect(api.setTeamPolicy('audit_everything', false)).rejects.toMatchObject({ code: 'forbidden' })
  })
})

describe('Control Room security (demo store)', () => {
  it('counts the filter cards from the alerts it holds', async () => {
    const sec = await demo().security()
    expect(sec.alerts).toHaveLength(6)
    expect(sec.alerts.filter((a) => a.level === 'high')).toHaveLength(1)
    expect(sec.alerts.filter((a) => a.level === 'locked')).toHaveLength(2)
    expect(sec.ownersWithoutMfa).toBe(41)
    /* The design marks the penetration-test date as owed: no date is invented. */
    expect(sec.lastChecks.penTestAt).toBeNull()
  })

  it('takes the one action each alert offers, and Undo restores the alert exactly', async () => {
    const api = demo()
    const before = await api.security()
    for (const alert of before.alerts) {
      const action = securityAction(alert.kind)
      if (!action) {
        await expect(api.resolveSecurityAlert(alert.id)).rejects.toMatchObject({ code: 'conflict' })
        continue
      }
      const { undo } = await api.resolveSecurityAlert(alert.id)
      expect((await api.security()).alerts.find((a) => a.id === alert.id)?.resolution).toBe(action)
      await expect(api.resolveSecurityAlert(alert.id)).rejects.toMatchObject({ code: 'conflict' })
      await undo()
    }
    expect(await api.security()).toEqual(before)
    await expect(api.resolveSecurityAlert('nope')).rejects.toMatchObject({ code: 'not_found' })
  })

  it('sends the 2FA activation once, and Undo un-sends it', async () => {
    const api = demo()
    const before = await api.security()
    const { undo } = await api.sendMfaActivation()
    expect((await api.security()).mfaInviteSentAt).not.toBeNull()
    await expect(api.sendMfaActivation()).rejects.toMatchObject({ code: 'conflict' })
    await undo()
    expect(await api.security()).toEqual(before)
  })

  it('switches a sign-in policy and Undo switches it back', async () => {
    const api = demo()
    const before = await api.security()
    const { undo } = await api.setSecurityPolicy('owner_mfa', true)
    expect((await api.security()).policies.find((p) => p.key === 'owner_mfa')?.on).toBe(true)
    await undo()
    expect(await api.security()).toEqual(before)
  })
})

describe('Control Room help centre (demo store)', () => {
  it('publishes a draft only, and Undo makes it a draft again', async () => {
    const api = demo()
    const before = await api.help()
    const draft = before.articles.find((a) => a.status === 'draft')!
    const published = before.articles.find((a) => a.status === 'published')!
    await expect(api.publishHelpArticle(published.id)).rejects.toMatchObject({ code: 'conflict' })
    const { undo } = await api.publishHelpArticle(draft.id)
    expect((await api.help()).articles.find((a) => a.id === draft.id)?.status).toBe('published')
    await undo()
    expect(await api.help()).toEqual(before)
  })

  it('gives an outdated article to the reviewer, and Undo takes it back', async () => {
    const api = demo()
    const before = await api.help()
    const reviewer = before.staff.find((s) => s.role === 'review')!
    const outdated = before.articles.find((a) => a.status === 'outdated')!
    const { undo } = await api.assignHelpUpdate(outdated.id)
    expect((await api.help()).articles.find((a) => a.id === outdated.id)?.assigneeId).toBe(reviewer.id)
    await expect(api.assignHelpUpdate(outdated.id)).rejects.toMatchObject({ code: 'conflict' })
    await undo()
    expect(await api.help()).toEqual(before)
  })

  it("drafts a question from the team's last reply, in its section, and Undo removes the draft", async () => {
    const api = demo()
    const before = await api.help()
    const gap = before.gaps[0]
    const { article, undo } = await api.draftFromGap(gap.id)
    expect(article).toMatchObject({ status: 'draft', title: gap.question, body: gap.lastReply, section: gap.section, fromGapId: gap.id })
    const after = await api.help()
    expect(after.articles).toHaveLength(before.articles.length + 1)
    expect(after.gaps.find((g) => g.id === gap.id)?.draftArticleId).toBe(article.id)
    await expect(api.draftFromGap(gap.id)).rejects.toMatchObject({ code: 'conflict' })
    await undo()
    expect(await api.help()).toEqual(before)
  })

  it('drafts every open question in one go and undoes it in one go', async () => {
    const api = demo()
    const before = await api.help()
    const first = await api.draftFromGap(before.gaps[0].id)
    const all = await api.draftAllGaps()
    expect(all.count).toBe(before.gaps.length - 1)
    expect((await api.help()).gaps.every((g) => g.draftArticleId)).toBe(true)
    await all.undo()
    await first.undo()
    expect(await api.help()).toEqual(before)
  })

  it('saves a new article as a draft for review, refusing an empty one, and Undo removes it', async () => {
    const api = demo()
    const before = await api.help()
    const base = { title: 'كيف ألغي فاتورة بعد إرسالها للهيئة؟', section: 'invoicing', body: 'أصدر إشعاراً دائناً.', english: true } as const
    await expect(api.createHelpArticle({ ...base, title: '' })).rejects.toMatchObject({ field: 'title' })
    await expect(api.createHelpArticle({ ...base, body: ' ' })).rejects.toMatchObject({ field: 'body' })
    const saved = await api.createHelpArticle(base)
    expect(saved.article).toMatchObject({ status: 'draft', englishPending: true, titleEn: null })
    expect(saved.article.assigneeId).toBe(before.staff.find((s) => s.role === 'review')?.id)
    await saved.undo()
    expect(await api.help()).toEqual(before)
  })

  it('switches a display setting and Undo switches it back', async () => {
    const api = demo()
    const before = await api.help()
    const { undo } = await api.setHelpSetting('enterprise_only', true)
    expect((await api.help()).settings.enterprise_only).toBe(true)
    await undo()
    expect(await api.help()).toEqual(before)
  })
})

describe('Control Room staff group (live client)', () => {
  it('answers "not served" for every read and write until the server has the route', async () => {
    const api = createLiveControlRoomApi('https://api.example.test')
    const calls: (() => Promise<unknown>)[] = [
      () => api.team(),
      () => api.inviteTeamMember({ name: 'x', email: 'x@salis.app', role: 'support' }),
      () => api.approveShiftSwap('x'),
      () => api.setTeamPolicy('support_access_consent', false),
      () => api.security(),
      () => api.resolveSecurityAlert('x'),
      () => api.sendMfaActivation(),
      () => api.setSecurityPolicy('lockout', false),
      () => api.help(),
      () => api.createHelpArticle({ title: 'x', section: 'data', body: 'x', english: false }),
      () => api.publishHelpArticle('x'),
      () => api.assignHelpUpdate('x'),
      () => api.draftFromGap('x'),
      () => api.draftAllGaps(),
      () => api.setHelpSetting('bilingual', false),
    ]
    for (const call of calls) {
      const error = await call().catch((e: unknown) => e)
      expect(error).toBeInstanceOf(RepositoryError)
      expect(error).toMatchObject({ code: 'unsupported', status: 501 })
    }
  })
})

describe('Control Room More hub', () => {
  it("lists the board's three groups, every routed list destination linked by crHref", () => {
    /* The design board's hub: «التواصل», «المنصة», «الفريق» — with صحة المنصة
     * listed even though the phone tab bar carries it. */
    const tabs = new Set(CR_TABS.map((t) => t.key))
    const listed = moreDestinations(() => true).flatMap((s) => s.items)
    const expected = CR_DESTINATIONS.filter((d) => !d.detail && (d.key === 'health' || !tabs.has(d.key)) && CONTROL_ROOM_ROUTED.has(d.key))
    expect(listed.map((i) => i.destination.key).sort()).toEqual(expected.map((d) => d.key).sort())
    for (const item of listed) expect(item.to).toBe(crHref(item.destination.key))
    expect(moreDestinations(() => true).map((s) => s.group.ar)).toEqual(['التواصل', 'المنصة', 'الفريق'])
    expect(listed.map((i) => i.destination.key)).toEqual(expect.arrayContaining(['staff', 'security', 'help', 'health']))
    expect(listed.some((i) => i.destination.key === 'more')).toBe(false)
  })

  it('lists nothing the session may not open', () => {
    expect(moreDestinations(() => false)).toEqual([])
  })
})

describe('Control Room staff group registration', () => {
  it('routes the four screens in the Control Room shell, each under the superadmin module', () => {
    for (const key of ['staff', 'security', 'help', 'more'] as const) {
      const d = CR_DESTINATIONS.find((x) => x.key === key)!
      expect(CONTROL_ROOM_ROUTED.has(key)).toBe(true)
      expect(SCREENS[d.screen], d.screen).toBeDefined()
      expect(SCREEN_MODULE[d.screen]).toBe('superadmin')
    }
  })
})

describe('Control Room staff group screens', () => {
  it('CRStaff lists the team and approves the swap in place, with Undo', async () => {
    renderScreen(CRStaff, { role: 'superadmin' })
    expect(await screen.findByText('Reem Al-Shahri')).toBeInTheDocument()
    expect(screen.getByText('Lama Al-Subaie')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'On-call' }))
    const approve = await screen.findByRole('button', { name: 'Approve' })
    fireEvent.click(approve)
    expect(await screen.findByText('Swap request · Swap approved')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()

    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByRole('button', { name: 'Approve' })).toBeInTheDocument()
  })

  it('CRSecurity narrows the list to the high alert from its filter card', async () => {
    renderScreen(CRSecurity, { role: 'superadmin' })
    expect(await screen.findByText('Old integration key')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^High/ }))
    await waitFor(() => expect(screen.queryByText('Old integration key')).not.toBeInTheDocument())
    expect(screen.getByText('Sign-in from an unusual country')).toBeInTheDocument()
    expect(screen.getByText('No date on record')).toBeInTheDocument()
  })

  it('CRHelp shows the recurring questions under their card', async () => {
    renderScreen(CRHelp, { role: 'superadmin' })
    expect(await screen.findByText('Issuing a credit note')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Questions without an article/ }))
    await waitFor(() => expect(screen.queryByText('Issuing a credit note')).not.toBeInTheDocument())
    expect(screen.getAllByRole('button', { name: 'Write a draft' }).length).toBe(7)
  })

  it('CRMore links to the routed sections, in Arabic too', async () => {
    renderScreen(CRMore, { role: 'superadmin', language: 'ar' })
    const staff = await screen.findByRole('link', { name: new RegExp('فريق سلس') })
    expect(staff).toHaveAttribute('href', crHref('staff'))
    expect(within(staff).getByText(arabic('On-call, permissions and the audit trail'))).toBeInTheDocument()
    expect(screen.getByRole('link', { name: new RegExp('الأمان') })).toHaveAttribute('href', crHref('security'))
  })
})
