/** The fleet's own registry — vehicles, drivers, settings (module `partnerfleet`).
 *
 *    GET   /partner/fleet/vehicles                 the fleet's vehicles, with service and document state
 *    POST  /partner/fleet/vehicles                 add a vehicle
 *    PATCH /partner/fleet/vehicles/:id             odometer, driver, dates, retire
 *    POST  /partner/fleet/vehicles/registry-lookup the national registry look-up (503: no access)
 *    GET   /partner/fleet/drivers                  drivers and the vehicles each holds
 *    POST  /partner/fleet/drivers                  add a driver
 *    PATCH /partner/fleet/drivers/:id              rename, phone, deactivate
 *    GET   /partner/fleet/settings                 budget and warning windows
 *    PATCH /partner/fleet/settings                 change them
 *
 *  Every route runs `requirePermission` (the user role), `withPartner` (an
 *  active member of an active partner, second factor enrolled), then
 *  `requirePartnerKind('fleet')` and `requirePartnerGrant` (this member's role).
 *  These tables live in the partner's HOME organisation (`p_tenant` only), so
 *  RLS confines every query to this fleet; there is no workshop row here.
 *
 *  Reading needs the `v` grant; changing the registry needs `e` (fleet manager
 *  and account owner). A driver role is further confined to its own vehicles by
 *  `vehicleScopeOf`. */
import { and, asc, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  decodeVin,
  fleetDriverCreate,
  fleetDriverUpdate,
  fleetSettingsUpdate,
  fleetVehicleCreate,
  fleetVehicleRegistryLookup,
  fleetVehicleUpdate,
  type FleetDriver,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import { fleetDrivers, fleetSettings, fleetVehicles } from '../../db/schema'
import { GovAccessNotConfigured } from '../../gov/ports/document-verifier'
import { vehicleRegistry } from '../../gov/ports/vehicle-registry'
import type { Tx } from '../../db/tenant'
import { externalDependencyUnavailable, forbidden, notFound, ruleViolated } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { requirePartnerGrant, requirePartnerKind, withPartner, type PartnerContext } from '..'
import { loadSettings, loadVehicles } from './read'
import { idOf, isConfined, parse, vehicleScopeOf } from './shared'

export interface FleetRegistryDeps {
  db: Database
}

export function registerFleetRegistryRoutes(app: FastifyInstance, deps: FleetRegistryDeps): void {
  const { db } = deps

  /* ------------------------------------------------------------ vehicles */

  app.get('/partner/fleet/vehicles', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'v')
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'v')
      const settings = await loadSettings(tx)
      return { vehicles: await loadVehicles(tx, ctx, settings), settings }
    })
  })

  app.post('/partner/fleet/vehicles', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'e')
    const input = parse(fleetVehicleCreate, request.body)
    if (input.vin && !decodeVin(input.vin).valid) {
      throw ruleViolated('That chassis number does not check out. Re-read it from the registration card.', 'vin')
    }
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'e')
      /* A member confined to named vehicles could not see what they just made. */
      if (isConfined(ctx)) throw forbidden('A member confined to named vehicles cannot add vehicles.')
      const id = ulid()
      await tx.insert(fleetVehicles).values({
        id,
        orgId: principal.orgId,
        plate: input.plate.trim().toUpperCase(),
        vin: input.vin ?? null,
        makeModel: input.makeModel,
        year: input.year ?? null,
        odometerKm: input.odometerKm,
        odometerAt: new Date(),
        driverId: input.driverId ?? null,
        costCenter: input.costCenter ?? null,
        serviceIntervalKm: input.serviceIntervalKm ?? null,
        lastServiceKm: input.lastServiceKm ?? null,
        registrationExpiresOn: input.registrationExpiresOn ?? null,
        insuranceExpiresOn: input.insuranceExpiresOn ?? null,
        inspectionExpiresOn: input.inspectionExpiresOn ?? null,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'fleet_vehicle',
        entityId: id,
        after: { plate: input.plate, makeModel: input.makeModel },
        ...metaOf(request),
      })
      const settings = await loadSettings(tx)
      reply.code(201)
      return { vehicle: (await loadVehicles(tx, ctx, settings)).find((v) => v.id === id) }
    })
  })

  app.patch('/partner/fleet/vehicles/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'e')
    const id = idOf(request.params, 'Vehicle')
    const input = parse(fleetVehicleUpdate, request.body)
    if (input.vin && !decodeVin(input.vin).valid) {
      throw ruleViolated('That chassis number does not check out. Re-read it from the registration card.', 'vin')
    }
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'e')
      const [found] = await tx
        .select()
        .from(fleetVehicles)
        .where(and(eq(fleetVehicles.id, id), isNull(fleetVehicles.deletedAt), vehicleScopeOf(ctx)))
        .limit(1)
      if (!found) throw notFound('Vehicle')
      if (input.odometerKm !== undefined && input.odometerKm < found.odometerKm) {
        throw ruleViolated(
          'The odometer cannot go backwards. Check the reading, or ask your account owner to correct the vehicle.',
          'odometerKm',
        )
      }
      await tx
        .update(fleetVehicles)
        .set({
          ...(input.plate !== undefined ? { plate: input.plate.trim().toUpperCase() } : {}),
          ...(input.vin !== undefined ? { vin: input.vin } : {}),
          ...(input.makeModel !== undefined ? { makeModel: input.makeModel } : {}),
          ...(input.year !== undefined ? { year: input.year } : {}),
          ...(input.odometerKm !== undefined ? { odometerKm: input.odometerKm, odometerAt: new Date() } : {}),
          ...(input.driverId !== undefined ? { driverId: input.driverId } : {}),
          ...(input.costCenter !== undefined ? { costCenter: input.costCenter } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.serviceIntervalKm !== undefined ? { serviceIntervalKm: input.serviceIntervalKm } : {}),
          ...(input.lastServiceKm !== undefined ? { lastServiceKm: input.lastServiceKm } : {}),
          ...(input.registrationExpiresOn !== undefined ? { registrationExpiresOn: input.registrationExpiresOn } : {}),
          ...(input.insuranceExpiresOn !== undefined ? { insuranceExpiresOn: input.insuranceExpiresOn } : {}),
          ...(input.inspectionExpiresOn !== undefined ? { inspectionExpiresOn: input.inspectionExpiresOn } : {}),
          updatedBy: principal.userId,
        })
        .where(eq(fleetVehicles.id, id))
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'fleet_vehicle',
        entityId: id,
        before: { plate: found.plate, odometerKm: found.odometerKm, status: found.status },
        after: input,
        ...metaOf(request),
      })
      const settings = await loadSettings(tx)
      const vehicle = (await loadVehicles(tx, ctx, settings, { includeRetired: true })).find((v) => v.id === id)
      return { vehicle }
    })
  })

  /* The national vehicle registry. No access exists, so this is the explicit
   * refusal and never a made-up record. The grant is the same as adding a
   * vehicle, because that is what the answer would be used for. */
  app.post('/partner/fleet/vehicles/registry-lookup', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'e')
    const input = parse(fleetVehicleRegistryLookup, request.body)
    return withPartner(db, principal, async (_tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'e')
      try {
        return { record: await vehicleRegistry().lookup({ plate: input.plate, vin: input.vin ?? null }) }
      } catch (cause) {
        if (cause instanceof GovAccessNotConfigured) {
          throw externalDependencyUnavailable(cause.messageEn, { en: cause.messageEn, ar: cause.messageAr })
        }
        throw cause
      }
    })
  })

  /* ------------------------------------------------------------- drivers */

  async function driversOf(tx: Tx, ctx: PartnerContext) {
    const rows = await tx
      .select()
      .from(fleetDrivers)
      .where(isNull(fleetDrivers.deletedAt))
      .orderBy(asc(fleetDrivers.name))
    const cars = await tx
      .select({ id: fleetVehicles.id, plate: fleetVehicles.plate, makeModel: fleetVehicles.makeModel, driverId: fleetVehicles.driverId })
      .from(fleetVehicles)
      .where(and(isNull(fleetVehicles.deletedAt), eq(fleetVehicles.status, 'active'), vehicleScopeOf(ctx)))
    return rows.map(
      (d): FleetDriver => ({
        id: d.id,
        name: d.name,
        phone: d.phone,
        status: d.status as FleetDriver['status'],
        vehicles: cars.filter((c) => c.driverId === d.id).map(({ id, plate, makeModel }) => ({ id, plate, makeModel })),
      }),
    )
  }

  app.get('/partner/fleet/drivers', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'v')
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'v')
      /* A confined member (a driver) has no business with the roster. */
      if (isConfined(ctx)) return { drivers: [] as FleetDriver[] }
      return { drivers: await driversOf(tx, ctx) }
    })
  })

  app.post('/partner/fleet/drivers', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'e')
    const input = parse(fleetDriverCreate, request.body)
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'e')
      const id = ulid()
      await tx.insert(fleetDrivers).values({
        id,
        orgId: principal.orgId,
        name: input.name,
        phone: input.phone ?? null,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
      await writeAudit(tx, { actor: principal, action: 'create', entity: 'fleet_driver', entityId: id, after: { name: input.name }, ...metaOf(request) })
      reply.code(201)
      return { driver: (await driversOf(tx, ctx)).find((d) => d.id === id) }
    })
  })

  app.patch('/partner/fleet/drivers/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'e')
    const id = idOf(request.params, 'Driver')
    const input = parse(fleetDriverUpdate, request.body)
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'e')
      const [found] = await tx
        .select()
        .from(fleetDrivers)
        .where(and(eq(fleetDrivers.id, id), isNull(fleetDrivers.deletedAt)))
        .limit(1)
      if (!found) throw notFound('Driver')
      await tx
        .update(fleetDrivers)
        .set({
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          updatedBy: principal.userId,
        })
        .where(eq(fleetDrivers.id, id))
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'fleet_driver',
        entityId: id,
        before: { name: found.name, status: found.status },
        after: input,
        ...metaOf(request),
      })
      return { driver: (await driversOf(tx, ctx)).find((d) => d.id === id) }
    })
  })

  /* ------------------------------------------------------------ settings */

  app.get('/partner/fleet/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'v')
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'v')
      return { settings: await loadSettings(tx) }
    })
  })

  app.patch('/partner/fleet/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerfleet', 'e')
    const input = parse(fleetSettingsUpdate, request.body)
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'fleet')
      requirePartnerGrant(ctx, 'partnerfleet', 'e')
      const before = await loadSettings(tx)
      const [existing] = await tx.select({ id: fleetSettings.id }).from(fleetSettings).where(isNull(fleetSettings.deletedAt)).limit(1)
      const values = {
        ...(input.monthlyBudgetHalalas !== undefined ? { monthlyBudgetHalalas: input.monthlyBudgetHalalas } : {}),
        ...(input.serviceWarningKm !== undefined ? { serviceWarningKm: input.serviceWarningKm } : {}),
        ...(input.documentWarningDays !== undefined ? { documentWarningDays: input.documentWarningDays } : {}),
      }
      if (existing) {
        await tx.update(fleetSettings).set({ ...values, updatedBy: principal.userId }).where(eq(fleetSettings.id, existing.id))
      } else {
        await tx.insert(fleetSettings).values({
          id: ulid(),
          orgId: principal.orgId,
          ...values,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
      }
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'fleet_settings',
        entityId: existing?.id ?? principal.orgId,
        before,
        after: input,
        ...metaOf(request),
      })
      return { settings: await loadSettings(tx) }
    })
  })
}
