/** Live lane: accept an invitation from the real page, and confirm the
 *  organization and role the account joined — the browser, the API and the
 *  database agreeing (D-InviteAcceptance).
 *
 *  An owner issues a staff invitation through the API (the invite link is a
 *  credential, and this lane's API logs its one-time codes instead of
 *  sending them). The person holding the link opens the acceptance page,
 *  sees which organization and which role the invite would land them in
 *  before committing a password, sets one, and the page confirms the
 *  membership the server wrote back. A session opened with the new password
 *  then carries the same two facts, and the database holds exactly one
 *  account for the address — the second acceptance of the same link is
 *  refused and writes nothing.
 *
 *  The database is read by `invite-membership-row.mjs`: read-only, and it
 *  prints role, organization and status only — never the hash. */
import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { apiToken, expect, test, uniq } from './fixtures'

/** The seed's primary organization, by id and display name. */
const ORG_ID = '01JAAAAAAAAAAAAAAAAAAAAAA1'
const ORG_NAME = 'SALIS AUTO Riyadh'
const PROBE = fileURLToPath(new URL('./invite-membership-row.mjs', import.meta.url))
const PASSWORD = 'a-live-lane-password-for-the-invite'

interface Membership {
  orgId: string
  role: string
  status: string
  hasPassword: boolean
}

/** What the database holds for an address — one row per membership. */
function membershipsFor(email: string): Membership[] {
  const out = execFileSync(process.execPath, [PROBE, email], { encoding: 'utf8', env: process.env })
  return (JSON.parse(out.trim()) as { count: number; rows: Membership[] }).rows
}

function apiLogPath(): string {
  const path = process.env.LIVE_API_LOG
  if (!path) throw new Error('LIVE_API_LOG is not set; start the live API with OTP_TRANSPORT=log (see e2e/live/check-api.mjs)')
  return path
}

/** The invite token the API logged for this address after `offset` bytes.
 *  `createStaffUser` sends `channel: 'invite'` with the recovery token
 *  `<challenge id>.<six digits>` as the code, addressed to the invitee. */
async function inviteTokenFromApiLog(logPath: string, offset: number, email: string): Promise<string> {
  let token: string | undefined
  await expect
    .poll(
      () => {
        /* By bytes, not characters: the offset is the file's size in bytes, and
         * a log line with one non-ASCII character would make a character slice
         * start past the line being looked for. */
        const written = readFileSync(logPath).subarray(offset).toString('utf8')
        token = [...written.matchAll(/code ([0-9A-Z]{26}\.\d{6}) for invite:(\S+) was written/g)]
          .filter((match) => match[2] === email)
          .at(-1)?.[1]
        return token
      },
      { message: `the API log carries the invite token for ${email}`, timeout: 15_000 },
    )
    .toMatch(/^[0-9A-Z]{26}\.\d{6}$/)
  return token!
}

test.describe('Live API — invite acceptance', () => {
  test('the page shows the organization and role, the acceptance joins them, and the database agrees', async ({ page, browser, baseURL }, testInfo) => {
    const stamp = uniq(testInfo)
    const email = `live-invite-${stamp}@example.sa`
    const logPath = apiLogPath()

    /* ---- An invitation, issued by the organization's owner. */
    const token = await apiToken(page.request)
    const before = statSync(logPath).size
    const issued = await page.request.post('/api/v1/admin/staff', {
      headers: { authorization: `Bearer ${token}` },
      data: { name: `Live Invite ${stamp.slice(-6)}`, email, role: 'advisor', mode: 'invite' },
    })
    expect(issued.status(), await issued.text()).toBe(201)
    expect(((await issued.json()) as { user: { role: string } }).user.role).toBe('advisor')
    const invite = await inviteTokenFromApiLog(logPath, before, email)

    /* Before acceptance: one pending account and no credential. */
    expect(membershipsFor(email)).toMatchObject([{ orgId: ORG_ID, role: 'advisor', status: 'pending', hasPassword: false }])

    /* ---- The person holding the link, with no session. */
    const ctx = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } })
    await ctx.addInitScript(() => localStorage.setItem('salis-lang', 'en'))
    const guest = await ctx.newPage()
    await guest.goto(`/invite-acceptance?token=${encodeURIComponent(invite)}`)

    /* The page names the organization and the role the invite would land
     * them in — before they commit a password. */
    await expect(guest.getByTestId('invite-organization')).toHaveText(ORG_NAME)
    await expect(guest.getByTestId('invite-role')).toHaveText('Service Advisor')

    await guest.getByLabel('New password').fill(PASSWORD)
    await guest.getByLabel('Confirm password').fill(PASSWORD)
    const accepted = guest.waitForResponse((response) => response.request().method() === 'POST' && response.url().includes('/auth/invite/'))
    await guest.getByRole('button', { name: 'Accept Invite' }).click()
    expect((await accepted).status()).toBe(200)

    /* The page confirms the membership the acceptance wrote — the same two
     * values, read back off the activated account. */
    await expect(guest.getByTestId('accepted-organization')).toHaveText(ORG_NAME)
    await expect(guest.getByTestId('accepted-role')).toHaveText('Service Advisor')
    /* The confirmation card (not the toast, which is a status region too). */
    await expect(guest.getByRole('status').filter({ hasText: 'Password set' })).toBeVisible()

    /* ---- The database: exactly one account for the address, active, with
     *      a password, in the organization and role the page showed. */
    const rows = membershipsFor(email)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toEqual({ orgId: ORG_ID, role: 'advisor', status: 'active', hasPassword: true })

    /* ---- A session opened with the new password carries the same facts. */
    await guest.getByRole('button', { name: 'Go to Sign In' }).click()
    await expect(guest).toHaveURL(/\/login/)
    await guest.locator('#email').fill(email)
    await guest.locator('#pw').fill(PASSWORD)
    /* The session the new password opens: the sign-in's own answer carries the
     * access token, which the app keeps in memory and sends as a header — a
     * bare request context has none of it. */
    const signedIn = guest.waitForResponse(
      (response) => response.request().method() === 'POST' && response.url().includes('/auth/login'),
    )
    await guest.getByRole('button', { name: 'Sign In', exact: true }).click()
    const signedInResponse = await signedIn
    expect(signedInResponse.status()).toBe(200)
    const accessToken = ((await signedInResponse.json()) as { accessToken: string }).accessToken
    await expect(guest).not.toHaveURL(/\/login/)
    const me = await guest.request.get('/api/v1/auth/me', { headers: { authorization: `Bearer ${accessToken}` } })
    expect(me.status()).toBe(200)
    const session = (await me.json()) as {
      user: { role: string; orgId: string }
      organization: { id: string; name: string; nameAr: string | null } | null
    }
    expect(session.user).toMatchObject({ role: 'advisor', orgId: ORG_ID })
    expect(session.organization).toEqual({ id: ORG_ID, name: ORG_NAME, nameAr: null })

    /* ---- The same link again: refused, and still exactly one membership. */
    const again = await page.request.post(`/api/v1/auth/invite/${encodeURIComponent(invite)}/accept`, {
      data: { password: 'a-different-long-password' },
    })
    expect(again.status()).toBe(400)
    expect(membershipsFor(email)).toHaveLength(1)
    const reused = await page.request.get(`/api/v1/auth/invite/${encodeURIComponent(invite)}`)
    expect(reused.status(), 'a spent link previews as nothing').toBe(404)

    const evidence = { email, responseStatus: 200, membership: rows[0], session }
    console.log(`INVITE_ACCEPTANCE ${JSON.stringify(evidence)}`)
    await testInfo.attach('invite-membership', { body: JSON.stringify(evidence, null, 2), contentType: 'application/json' })
    await guest.screenshot({ path: testInfo.outputPath('invite-confirmed.png'), fullPage: true })
    await ctx.close()
  })

  test('a tampered link is an invalid invitation, and nothing is joined', async ({ browser, baseURL }, testInfo) => {
    const stamp = uniq(testInfo)
    const email = `live-invite-tamper-${stamp}@example.sa`
    const logPath = apiLogPath()
    const ctx = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } })
    await ctx.addInitScript(() => localStorage.setItem('salis-lang', 'en'))
    const page = await ctx.newPage()

    const token = await apiToken(page.request)
    const before = statSync(logPath).size
    const issued = await page.request.post('/api/v1/admin/staff', {
      headers: { authorization: `Bearer ${token}` },
      data: { name: `Live Tamper ${stamp.slice(-6)}`, email, role: 'technician', mode: 'invite' },
    })
    expect(issued.status()).toBe(201)
    const invite = await inviteTokenFromApiLog(logPath, before, email)
    const tampered = `${invite.slice(0, -2)}${invite.endsWith('00') ? '11' : '00'}`

    await page.goto(`/invite-acceptance?token=${encodeURIComponent(tampered)}`)
    await expect(page.getByText('Invalid invitation')).toBeVisible()
    await expect(page.getByTestId('invite-organization')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Accept Invite' })).toHaveCount(0)
    /* The pending account is untouched: still no credential, nothing joined. */
    expect(membershipsFor(email)).toMatchObject([{ status: 'pending', hasPassword: false }])
    console.log(`INVITE_TAMPERED ${JSON.stringify({ email, rows: membershipsFor(email) })}`)
    await ctx.close()
  })
})
