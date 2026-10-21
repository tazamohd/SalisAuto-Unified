/** Which devices an account has signed in from, and the alert when one is new
 *  (OC-05/T22).
 *
 *  **What a device is.** Two things, hashed together:
 *
 *  1. A long-lived random id this server sets in the `salis_did` cookie. It is
 *     a correlator and nothing else — holding it proves nothing, authorizes
 *     nothing, and is never read as a credential. A browser that clears it, or
 *     a client that keeps no cookies at all, makes the next sign-in look new.
 *     That is the direction this must fail in: an alert too many, never one
 *     too few.
 *  2. The user-agent *family* — the browser and the platform, not the version.
 *     `familyOf` deliberately throws away everything that moves on its own: a
 *     Chrome auto-update must not read as a new laptop, or the alert becomes
 *     noise and noise is ignored.
 *
 *  `sha256(deviceId + '\n' + family)` is stored; neither input is. The cookie
 *  id is the secret half of the pair, so keeping it in clear text in a column
 *  would turn a table read into a way to forge a familiar device. The family
 *  is kept separately as `label`, because the alert has to be able to say
 *  *what* signed in, and "Chrome on Android" is not sensitive.
 *
 *  **Why not `user_sessions`.** A session is one sign-in: it is rotated,
 *  revoked and expired. "Have I seen this device before" cannot be asked of a
 *  table whose rows are deliberately short-lived — a laptop used daily for a
 *  year would read as new every time its session was replaced.
 *
 *  **Why not `device_tokens`.** That is a push address, registered only by a
 *  phone that accepted notifications. Most sign-ins have none.
 */
import { createHash, randomBytes } from 'node:crypto'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { Principal, Tx } from '../db/tenant'

/** The device-correlator cookie. Not httpOnly-sensitive in the way the refresh
 *  token is — it is not a credential — but httpOnly all the same: nothing in
 *  the page needs to read it, and a value no script can touch is one an XSS
 *  cannot copy to make a stolen password's sign-in look familiar. */
export const DEVICE_COOKIE = 'salis_did'

/** A year. Long enough that a device stays recognised across the gaps people
 *  actually leave between sign-ins, and short enough that the correlator does
 *  not outlive the machine it was set on. */
export const DEVICE_COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60

/** A fresh correlator id. 32 bytes: it only has to be unguessable, since a
 *  guessed id is the one way to make someone else's device look familiar. */
export function newDeviceId(): string {
  return randomBytes(32).toString('base64url')
}

/** Is this a correlator id we could have written? Length- and alphabet-checked
 *  rather than trusted, so a hand-written cookie cannot push arbitrary bytes
 *  into the digest input (it would only ever name a device nobody holds, but a
 *  bounded input is cheaper to reason about than an unbounded one). */
export function isDeviceId(value: string | undefined): value is string {
  return typeof value === 'string' && value.length >= 16 && value.length <= 64 && /^[A-Za-z0-9_-]+$/.test(value)
}

/** Browser and platform, with every version number dropped.
 *
 *  Ordered deliberately: Edge and Opera both claim Chrome, and Chrome claims
 *  Safari, so the most specific name has to be tested first or every Edge
 *  sign-in is labelled Chrome. An agent string we do not recognise is
 *  `Unknown browser` rather than a guess — it still fingerprints consistently,
 *  because the label is part of the digest, and a wrong *guess* would quietly
 *  merge two different browsers on one machine into one device. */
export function familyOf(userAgent: string | null | undefined): string {
  const ua = (userAgent ?? '').slice(0, 400)
  if (!ua.trim()) return 'Unknown device'

  const browser =
    /\bEdg[A-Z]?\//.test(ua) ? 'Edge'
    : /\bOPR\/|\bOpera\b/.test(ua) ? 'Opera'
    : /\bSamsungBrowser\//.test(ua) ? 'Samsung Internet'
    : /\bFirefox\/|\bFxiOS\//.test(ua) ? 'Firefox'
    : /\bCriOS\//.test(ua) ? 'Chrome'
    : /\bChrome\//.test(ua) ? 'Chrome'
    : /\bSafari\//.test(ua) ? 'Safari'
    : /\bSalisApp\b/.test(ua) ? 'SALIS app'
    : 'Unknown browser'

  const platform =
    /\bAndroid\b/.test(ua) ? 'Android'
    : /\b(iPhone|iPad|iPod)\b/.test(ua) ? 'iOS'
    : /\bMac OS X\b|\bMacintosh\b/.test(ua) ? 'macOS'
    : /\bWindows\b/.test(ua) ? 'Windows'
    : /\bCrOS\b/.test(ua) ? 'ChromeOS'
    : /\bLinux\b/.test(ua) ? 'Linux'
    : null

  return platform ? `${browser} on ${platform}` : browser
}

export interface DeviceIdentity {
  fingerprint: string
  label: string
}

/** The pair a sign-in is recorded under. The newline separator is what stops
 *  `('ab', 'c')` and `('a', 'bc')` hashing to the same device: it cannot occur
 *  in a correlator id (`isDeviceId`'s alphabet excludes it). */
export function deviceIdentity(deviceId: string, userAgent: string | null | undefined): DeviceIdentity {
  const label = familyOf(userAgent)
  return {
    fingerprint: createHash('sha256').update(`${deviceId}\n${label}`).digest('hex'),
    label,
  }
}

export interface DeviceRecord {
  /** True when this fingerprint had no row for this user before now. */
  isNew: boolean
  label: string
  /** The row's id, for the audit entry to name. */
  id: string
}

/** Records one sign-in against its device, and says whether the device is new.
 *
 *  One statement, so two sign-ins racing on the same new device cannot both
 *  conclude "new" and send two alerts: the unique index on
 *  `(org_id, user_id, fingerprint)` makes exactly one of them the insert and
 *  turns the other into the update. `xmax = 0` is the standard way to ask an
 *  upsert which branch it took — a row produced by this statement's INSERT has
 *  no updating transaction stamped on it, an updated one does.
 *
 *  Runs under the signing-in user's own principal, which is the only principal
 *  `r_user` (`drizzle/0103`) lets see or write the row. */
export async function recordLoginDevice(
  tx: Tx,
  principal: Principal,
  input: { identity: DeviceIdentity; ip?: string | null },
): Promise<DeviceRecord> {
  const rows = (await tx.execute(sql`
    insert into user_login_devices
      (id, org_id, branch_id, created_by, updated_by,
       user_id, fingerprint, label, last_ip, first_seen_at, last_seen_at, login_count)
    values (
      ${ulid()}, ${principal.orgId}, ${principal.branchId}, ${principal.userId}, ${principal.userId},
      ${principal.userId}, ${input.identity.fingerprint}, ${input.identity.label},
      ${input.ip ?? null}, now(), now(), 1)
    on conflict (org_id, user_id, fingerprint) do update set
      last_seen_at = now(),
      last_ip = ${input.ip ?? null},
      login_count = user_login_devices.login_count + 1,
      updated_by = ${principal.userId}
    returning id, label, (xmax = 0) as inserted
  `)) as unknown as { id: string; label: string; inserted: boolean }[]

  const row = rows[0]
  if (!row) {
    /* The upsert returns a row on both branches, so no row means the statement
     * did not run as written — never a quiet "not new", which would suppress
     * the alert this whole module exists to send. */
    throw new Error('recording the sign-in device returned no row')
  }
  return { isNew: row.inserted === true, label: row.label, id: row.id }
}
