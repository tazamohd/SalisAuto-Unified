/** Shared fixtures for the estimate-signature alternatives suites
 *  (`estimate-sign-on-behalf.test.ts`, `customer-pin-passkey.test.ts`).
 *
 *  Tokens are minted like `estimate-otp.test.ts` does, fixture SQL runs as the
 *  application role under an explicit tenant context (RLS still applies), and
 *  each test signs its own cloned estimate so no test depends on another's
 *  leftovers. The software authenticator is the one `mfa-sso.test.ts` uses
 *  (P-256, `none` attestation), copied rather than imported because that file
 *  is a suite, not a module. */
import { createHash, createSign, generateKeyPairSync, randomBytes } from 'node:crypto'
import { sql } from 'drizzle-orm'
import { SignJWT } from 'jose'
import { isoCBOR } from '@simplewebauthn/server/helpers'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import type { DbHandle } from '../src/db/client'
import type { Tx } from '../src/db/tenant'
import type { Env } from '../src/env'
import { SEED } from './harness'

export const RP_ID = 'localhost'
export const ORIGIN = 'http://localhost:5173'

export interface TokenClaims {
  sub: string
  orgId?: string
  branchId?: string
  customerId?: string | null
}

export function tokenFor(env: Env, role: RoleId, claims: TokenClaims): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  return new SignJWT({
    role,
    org_id: claims.orgId ?? SEED.orgId,
    branch_id: claims.branchId ?? SEED.mainBranchId,
    name: `${role} tester`,
    ...(claims.customerId ? { customer_id: claims.customerId } : {}),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(claims.sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

export function asOrg<T>(handle: DbHandle, orgId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx as unknown as Tx)
  })
}

export async function one<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T> {
  const rows = (await tx.execute(query)) as unknown as T[]
  if (!rows[0]) throw new Error('fixture query returned no row')
  return rows[0]
}

let cloneSeq = 0

/** A fresh, unsigned, `sent` estimate in the main branch for `customerId`,
 *  copied from a seeded one so every column the routes read is realistic. */
export async function cloneEstimate(
  handle: DbHandle,
  customerId: string,
  over: { status?: string; jobCardId?: string | null } = {},
): Promise<{ id: string; code: string; totalHalalas: number; version: number }> {
  cloneSeq += 1
  const id = ulid()
  const code = `EST-SIGN-${process.pid}-${cloneSeq}`
  await asOrg(handle, SEED.orgId, async (tx) => {
    const source = await one<{ row: Record<string, unknown> }>(
      tx,
      sql`select to_jsonb(e) as row from estimates e
           where branch_id = ${SEED.mainBranchId} and deleted_at is null and total_halalas > 0
           order by code limit 1`,
    )
    const copy = {
      ...source.row,
      id,
      code,
      customer_id: customerId,
      status: over.status ?? 'sent',
      job_card_id: over.jobCardId ?? null,
      valid_until: null,
      approved_by: null,
      approved_at: null,
      customer_signed_at: null,
      customer_signature_channel: null,
      customer_signature_challenge_id: null,
      customer_signed_by_user_id: null,
      customer_signed_by_name: null,
      customer_signature_note: null,
      customer_signature_method: null,
      version: 1,
    }
    await tx.execute(
      sql`insert into estimates select * from jsonb_populate_record(null::estimates, ${JSON.stringify(copy)}::jsonb)`,
    )
  })
  const row = await asOrg(handle, SEED.orgId, (tx) =>
    one<{ total_halalas: string | number; version: number }>(tx, sql`select total_halalas, version from estimates where id = ${id}`),
  )
  return { id, code, totalHalalas: Number(row.total_halalas), version: Number(row.version) }
}

export interface SignatureState {
  status: string
  approved_by: string | null
  /** As the driver returns it from a raw select: a string. */
  customer_signed_at: string | null
  customer_signature_channel: string | null
  customer_signature_challenge_id: string | null
  customer_signed_by_user_id: string | null
  customer_signed_by_name: string | null
  customer_signature_note: string | null
  customer_signature_method: string | null
}

export function signatureState(handle: DbHandle, id: string): Promise<SignatureState> {
  return asOrg(handle, SEED.orgId, (tx) =>
    one<SignatureState>(
      tx,
      sql`select status, approved_by, customer_signed_at, customer_signature_channel, customer_signature_challenge_id,
                 customer_signed_by_user_id, customer_signed_by_name, customer_signature_note, customer_signature_method
            from estimates where id = ${id}`,
    ),
  )
}

/* ------------------------------------------------- software authenticator */

export class SoftAuthenticator {
  readonly credentialId = randomBytes(16)
  private readonly keys = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  counter = 0

  private rpIdHash() {
    return createHash('sha256').update(RP_ID).digest()
  }

  private coseKey(): Uint8Array {
    const jwk = this.keys.publicKey.export({ format: 'jwk' }) as { x: string; y: string }
    return isoCBOR.encode(
      new Map<number, number | Uint8Array>([
        [1, 2],
        [3, -7],
        [-1, 1],
        [-2, new Uint8Array(Buffer.from(jwk.x, 'base64url'))],
        [-3, new Uint8Array(Buffer.from(jwk.y, 'base64url'))],
      ]),
    )
  }

  register(challenge: string) {
    const clientData = Buffer.from(JSON.stringify({ type: 'webauthn.create', challenge, origin: ORIGIN, crossOrigin: false }))
    const idLength = Buffer.alloc(2)
    idLength.writeUInt16BE(this.credentialId.length)
    const authData = Buffer.concat([
      this.rpIdHash(),
      Buffer.from([0x45]),
      Buffer.alloc(4),
      Buffer.alloc(16),
      idLength,
      this.credentialId,
      Buffer.from(this.coseKey()),
    ])
    const attestationObject = isoCBOR.encode(
      new Map<string, unknown>([
        ['fmt', 'none'],
        ['attStmt', new Map()],
        ['authData', new Uint8Array(authData)],
      ]) as never,
    )
    const id = this.credentialId.toString('base64url')
    return {
      id,
      rawId: id,
      type: 'public-key',
      response: {
        clientDataJSON: clientData.toString('base64url'),
        attestationObject: Buffer.from(attestationObject).toString('base64url'),
        transports: ['internal'],
      },
      clientExtensionResults: {},
    }
  }

  assert(challenge: string) {
    this.counter += 1
    const clientData = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge, origin: ORIGIN }))
    const counter = Buffer.alloc(4)
    counter.writeUInt32BE(this.counter)
    const authData = Buffer.concat([this.rpIdHash(), Buffer.from([0x05]), counter])
    const signer = createSign('SHA256')
    signer.update(Buffer.concat([authData, createHash('sha256').update(clientData).digest()]))
    const signature = signer.sign(this.keys.privateKey)
    const id = this.credentialId.toString('base64url')
    return {
      id,
      rawId: id,
      type: 'public-key',
      response: {
        clientDataJSON: clientData.toString('base64url'),
        authenticatorData: authData.toString('base64url'),
        signature: signature.toString('base64url'),
      },
      clientExtensionResults: {},
    }
  }
}

let jobSeq = 0

/** A seeded main-branch job card with every other estimate detached from it,
 *  so the repair gate on it reads only the estimate the test attaches. Each
 *  call takes the next card, so two tests never share one. */
export async function isolatedJobCard(handle: DbHandle): Promise<string> {
  const offset = jobSeq++
  return asOrg(handle, SEED.orgId, async (tx) => {
    const job = await one<{ id: string }>(
      tx,
      sql`select id from job_cards where branch_id = ${SEED.mainBranchId} and deleted_at is null
           order by id desc offset ${offset} limit 1`,
    )
    await tx.execute(sql`update estimates set job_card_id = null where job_card_id = ${job.id}`)
    return job.id
  })
}
