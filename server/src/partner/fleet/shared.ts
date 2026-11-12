/** Helpers the fleet portal's route files share. */
import { type SQL, inArray, sql } from 'drizzle-orm'
import { z } from 'zod'
import { PARTNER_ROLE_META, ulid as ulidSchema } from '@salis/contract'
import { badRequest, notFound } from '../../http/errors'
import type { PartnerContext } from '..'
import { fleetVehicles } from '../../db/schema'

export function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data
}

/** A path id that is not a ULID is a record that cannot exist: 404, not 400. */
export function idOf(params: unknown, what: string): string {
  const parsed = ulidSchema.safeParse((params as { id?: string }).id ?? '')
  if (!parsed.success) throw notFound(what)
  return parsed.data
}

/** Today as a calendar date, UTC. The board's dates are calendar days, and the
 *  server's clock is the one place "today" is decided. */
export function todayUtc(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

/** `2026-11-01T00:00:00.000Z` for the month containing `now`. */
export function monthStartUtc(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
}

/** A plate as two systems might each have typed it: case and spaces removed. */
export function plateKey(plate: string): string {
  return plate.replace(/[\s-]+/g, '').toUpperCase()
}

/** The vehicles a member may see. A driver role, or any member whose scope names
 *  vehicles, is confined to those vehicles; everyone else sees the fleet. This
 *  is an application filter (see 0161): the registry is the fleet's own data. */
export function vehicleScopeOf(ctx: PartnerContext): SQL | undefined {
  const confined = PARTNER_ROLE_META[ctx.role].vehicleScoped || ctx.scope.vehicleIds.length > 0
  if (!confined) return undefined
  return ctx.scope.vehicleIds.length > 0 ? inArray(fleetVehicles.id, ctx.scope.vehicleIds) : sql`false`
}

export function isConfined(ctx: PartnerContext): boolean {
  return PARTNER_ROLE_META[ctx.role].vehicleScoped || ctx.scope.vehicleIds.length > 0
}
