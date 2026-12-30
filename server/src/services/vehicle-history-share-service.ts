/** Vehicle-history share service: mint, list, revoke, resolve (Brief 4).
 *
 *  Four rules this module enforces, each one the reason a previous one exists:
 *
 *  1. The plaintext token is returned exactly once, by `mint`. The database
 *     stores only its SHA-256 hash (`vehicle_history_shares.token_hash`), so
 *     neither a database leak nor a list response can share a live link.
 *  2. A share is live only inside its window: `resolveByToken` refuses with
 *     the *same* outcome — `ShareNotFound` — for an unknown hash, an expired
 *     share and a revoked one. The public route renders all three as a 404, so
 *     a probed URL can never distinguish "never existed" from "was pulled".
 *  3. The public history is built, not filtered: `buildPublicView` reads the
 *     share's own scope switches and shapes the payload server-side. The
 *     browser never holds a field the owner chose to withhold — there is no
 *     client-side redaction to get wrong.
 *  4. Every public read is counted on the share row (`access_count`,
 *     `last_accessed_at`) and audited by the route, so "who opened this link,
 *     and how often" is answerable from two ledgers, not one.
 */
import { createHash, randomBytes } from 'node:crypto'
import { and, desc, eq, isNotNull, isNull, notInArray, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  SHARE_MAX_RECORDS,
  type VehicleHistoryPublicView,
  type VehicleHistoryShareView,
} from '@salis/contract'
import {
  invoices,
  jobCards,
  organizations,
  vehicleHistoryShares,
  vehicles,
} from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { onAssignedVehicles } from '../modules/collections/own-scope.repository'
import { NOT_ISSUED } from './invoice-settlement'

/** 32 bytes of URL-safe entropy — 256 bits. The token is what a buyer clicks,
 *  so it must survive being forwarded in a chat message and must not be
 *  guessable in any practical timeframe. */
export const SHARE_TOKEN_BYTES = 32

function sha256(input: string): string {
  return createHash('sha256').update(input).digest('hex')
}

function generateToken(): string {
  return randomBytes(SHARE_TOKEN_BYTES).toString('base64url')
}

export class ShareNotFound extends Error {
  constructor() {
    super('vehicle history share not found, expired or revoked')
    this.name = 'ShareNotFound'
  }
}

export class VehicleNotFound extends Error {
  constructor() {
    super('vehicle not found')
    this.name = 'VehicleNotFound'
  }
}

/** The row as the staff routes see it. Dates stay `Date` until the route
 *  serialises them. */
type ShareRow = typeof vehicleHistoryShares.$inferSelect

/** The staff-side projection of a share row: everything except the hash.
 *  There is deliberately no token and no token-hash field on this shape —
 *  the list endpoint answers "which links are live", never "what are they". */
function toView(row: ShareRow): VehicleHistoryShareView {
  return {
    id: row.id,
    vehicleId: row.vehicleId,
    includePrices: row.includePrices,
    includeGarageIdentity: row.includeGarageIdentity,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    revokedReason: row.revokedReason ?? null,
    createdBy: row.createdBy ?? null,
    accessCount: row.accessCount,
    version: row.version,
  }
}

export interface MintedShare {
  view: VehicleHistoryShareView
  /** The plaintext token — this is the one time it exists outside the
   *  caller's browser. The `url` is ready to copy into a message. */
  token: string
  url: string
}

/** Mints a share for `vehicleId` under the caller's tenant. The vehicle must
 *  be visible through RLS already — an unknown or foreign id is the caller's
 *  `VehicleNotFound`, which the route renders as a 404. */
export async function mintShare(
  tx: Tx,
  principal: Principal,
  input: {
    vehicleId: string
    includePrices: boolean
    includeGarageIdentity: boolean
    expiresInDays: number
  },
  urlBase: string,
  now = new Date(),
): Promise<MintedShare> {
  const [vehicle] = await tx
    .select({ id: vehicles.id })
    .from(vehicles)
    .where(and(eq(vehicles.id, input.vehicleId), isNull(vehicles.deletedAt)))
    .limit(1)
  if (!vehicle) throw new VehicleNotFound()

  const id = ulid()
  const token = generateToken()
  const expiresAt = new Date(now.getTime() + input.expiresInDays * 24 * 60 * 60 * 1000)

  await tx.insert(vehicleHistoryShares).values({
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    vehicleId: vehicle.id,
    tokenHash: sha256(token),
    includePrices: input.includePrices,
    includeGarageIdentity: input.includeGarageIdentity,
    expiresAt,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  const [row] = await tx
    .select()
    .from(vehicleHistoryShares)
    .where(eq(vehicleHistoryShares.id, id))
    .limit(1)

  return {
    view: toView(row),
    token,
    url: `${urlBase.replace(/\/$/, '')}?token=${encodeURIComponent(token)}`,
  }
}

/** The owner's share list for one vehicle: newest first, every state shown —
 *  a revoked share stays listed (with its reason) so the screen can say what
 *  happened to a link that stopped working. */
export async function listShares(
  tx: Tx,
  principal: Principal,
  vehicleId: string,
): Promise<VehicleHistoryShareView[]> {
  const rows = await tx
    .select()
    .from(vehicleHistoryShares)
    .where(
      and(
        eq(vehicleHistoryShares.vehicleId, vehicleId),
        isNull(vehicleHistoryShares.deletedAt),
        onAssignedVehicles(tx, principal, vehicleHistoryShares.vehicleId),
      ),
    )
    .orderBy(desc(vehicleHistoryShares.createdAt))
    .limit(500)
  return rows.map(toView)
}

/** Revokes one share by id, under the caller's RLS. Returns `null` when the
 *  id is not a live share of the caller's tenant — already revoked, deleted,
 *  or never theirs — and the route decides between 404 and "already so". */
export async function revokeShare(
  tx: Tx,
  principal: Principal,
  shareId: string,
  reason: string,
  now = new Date(),
): Promise<{ view: VehicleHistoryShareView } | null> {
  const [row] = await tx
    .update(vehicleHistoryShares)
    .set({
      revokedAt: now,
      revokedReason: reason,
      updatedBy: principal.userId,
    })
    .where(
      and(
        eq(vehicleHistoryShares.id, shareId),
        isNull(vehicleHistoryShares.revokedAt),
        isNull(vehicleHistoryShares.deletedAt),
      ),
    )
    .returning()

  if (!row) return null
  return { view: toView(row) }
}

/** The two server-side principals the public flow runs under. Neither is
 *  forgeable from a request: `app.user_id` is set from the principal object in
 *  code, a signed-in user's id is a ULID, and only this file and the public
 *  route construct these two. Named identically in 0131's `r_external`
 *  policies, so the migration and this file have to change together. */
export const PUBLIC_HISTORY_USER_ID = 'public-history'
export const PUBLIC_HISTORY_LOOKUP_USER_ID = 'public-history-lookup'

/** The cross-tenant lookup principal: `external` scope, which 0131's
 *  `p_tenant` admits for the hash-only read. It knows no org — the org is
 *  what the lookup *finds*. */
export function historyLookupPrincipal(): Principal {
  return {
    userId: PUBLIC_HISTORY_LOOKUP_USER_ID,
    orgId: '00000000000000000000000000',
    branchId: null,
    role: 'customer',
    scope: 'external',
    name: 'public history lookup',
  }
}

/** The org-scoped principal for everything after the lookup: the share's own
 *  org and branch, still `external` — the strictest restrictive scope — so
 *  the read reaches exactly the rows the policies hand it and no others. */
export function historyPrincipal(orgId: string, branchId: string | null): Principal {
  return {
    userId: PUBLIC_HISTORY_USER_ID,
    orgId,
    branchId,
    role: 'customer',
    scope: 'external',
    name: 'public history read',
  }
}

/** The first hop: find the share row by hash, under the lookup principal.
 *  Unknown hash, expired and revoked are all `ShareNotFound` — the route
 *  renders each as the same 404. */
export async function resolveByToken(
  tx: Tx,
  token: string,
  now = new Date(),
): Promise<ShareRow> {
  const [row] = await tx
    .select()
    .from(vehicleHistoryShares)
    .where(
      and(eq(vehicleHistoryShares.tokenHash, sha256(token)), isNull(vehicleHistoryShares.deletedAt)),
    )
    .limit(1)

  if (!row) throw new ShareNotFound()
  if (row.revokedAt) throw new ShareNotFound()
  if (row.expiresAt.getTime() <= now.getTime()) throw new ShareNotFound()
  return row
}

/** Marks one public read on the share row. The count is the owner's
 *  "this link is being used" signal; the timestamp is the forensics one. */
export async function recordAccess(tx: Tx, shareId: string, now = new Date()): Promise<void> {
  await tx
    .update(vehicleHistoryShares)
    .set({
      accessCount: sql`${vehicleHistoryShares.accessCount} + 1`,
      lastAccessedAt: now,
      updatedBy: PUBLIC_HISTORY_USER_ID,
    })
    .where(eq(vehicleHistoryShares.id, shareId))
}

/** The public payload: the vehicle's own facts, its service events, and the
 *  two scope-gated extras. Built under the share's own tenant context — the
 *  caller has already re-scoped the transaction after the lookup hop.
 *
 *  What is *never* selected, at any scope setting: `org_id`, customer ids,
 *  names, phones, emails, complaint text, or any sealed identifier. The
 *  column lists below are the whole surface, so a new column on `job_cards`
 *  cannot start leaking by being added — a test pins the shape field by
 *  field (`tests/vehicle-history-share.test.ts`). */
export async function buildPublicView(
  tx: Tx,
  share: ShareRow,
  now = new Date(),
): Promise<VehicleHistoryPublicView> {
  const [vehicle] = await tx
    .select({
      plate: vehicles.plate,
      makeModel: vehicles.makeModel,
      vehicleBrand: vehicles.vehicleBrand,
      vehicleSeries: vehicles.vehicleSeries,
      vehicleModel: vehicles.vehicleModel,
      vehicleYear: vehicles.vehicleYear,
      mileageKm: vehicles.mileageKm,
    })
    .from(vehicles)
    .where(and(eq(vehicles.id, share.vehicleId), isNull(vehicles.deletedAt)))
    .limit(1)
  if (!vehicle) throw new ShareNotFound()

  const events = await tx
    .select({
      code: jobCards.code,
      createdAt: jobCards.createdAt,
      service: jobCards.service,
      status: jobCards.status,
      odometerKm: jobCards.odometerKm,
    })
    .from(jobCards)
    .where(
      and(
        eq(jobCards.vehicleId, share.vehicleId),
        isNull(jobCards.deletedAt),
        /* A card still on the board (`pending`, `in_progress`) is not history
         * yet — the car has not been through it — and `cancelled` never
         * happened. `completed` and `delivered` are the record of work done. */
        sql`${jobCards.status} in ('completed','delivered')`,
      ),
    )
    .orderBy(desc(jobCards.createdAt))
    .limit(SHARE_MAX_RECORDS)

  const priceEntries = share.includePrices
    ? await tx
        .select({ createdAt: invoices.createdAt, totalHalalas: invoices.totalHalalas })
        .from(invoices)
        /* Only invoices the garage actually issued. A draft is a working
         * figure and a cancelled, rejected or credited one is not owed: on a
         * page the owner forwards to a buyer, either would be a price the
         * garage never charged. Same rule as the stage gates and the gate
         * pass. */
        .where(
          and(
            eq(invoices.vehicleId, share.vehicleId),
            isNotNull(invoices.issuedAt),
            notInArray(invoices.status, [...NOT_ISSUED]),
            isNull(invoices.deletedAt),
          ),
        )
        .orderBy(desc(invoices.createdAt))
        .limit(SHARE_MAX_RECORDS)
    : null

  const garageRow = share.includeGarageIdentity
    ? (
        await tx
          .select({ nameEn: organizations.name, nameAr: organizations.nameAr })
          .from(organizations)
          .where(eq(organizations.id, share.orgId))
          .limit(1)
      )[0]
    : null

  return {
    vehicle: {
      plate: vehicle.plate,
      make: vehicle.vehicleBrand ?? vehicle.makeModel,
      series: vehicle.vehicleSeries,
      model: vehicle.vehicleModel,
      year: vehicle.vehicleYear,
      odometerKm: vehicle.mileageKm,
    },
    garage: garageRow ? { nameEn: garageRow.nameEn, nameAr: garageRow.nameAr } : null,
    records: events.map((event) => ({
      code: event.code,
      date: event.createdAt.toISOString(),
      service: event.service,
      status: event.status,
      odometerKm: event.odometerKm,
    })),
    prices: priceEntries
      ? priceEntries.map((entry) => ({
          date: entry.createdAt.toISOString(),
          totalHalalas: entry.totalHalalas,
        }))
      : null,
    expiresAt: share.expiresAt.toISOString(),
    generatedAt: now.toISOString(),
  }
}

/** SHA-256 of a token, for callers that hold the plaintext and want to audit
 *  or log it without the secret reaching a log line. */
export const hashShareToken = sha256
