/** Reads the fleet portal's screens share: the fleet's settings, its vehicles
 *  with their derived state, and where each car is right now. */
import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm'
import {
  FLEET_DEFAULT_DOCUMENT_WARNING_DAYS,
  FLEET_DEFAULT_SERVICE_WARNING_KM,
  fleetVehicleHealth,
  type FleetSettings,
  type FleetVehicle,
} from '@salis/contract'
import { fleetDrivers, fleetSettings, fleetVehicles, jobCards, organizations, vehicles } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import type { PartnerContext } from '..'
import { plateKey, todayUtc, vehicleScopeOf } from './shared'

/** Job statuses in which the car is still the workshop's to hand back. */
const IN_WORKSHOP_STATUSES = ['pending', 'in_progress', 'completed'] as const

export async function loadSettings(tx: Tx): Promise<FleetSettings> {
  const [row] = await tx.select().from(fleetSettings).where(isNull(fleetSettings.deletedAt)).limit(1)
  return {
    monthlyBudgetHalalas: row?.monthlyBudgetHalalas ?? null,
    serviceWarningKm: row?.serviceWarningKm ?? FLEET_DEFAULT_SERVICE_WARNING_KM,
    documentWarningDays: row?.documentWarningDays ?? FLEET_DEFAULT_DOCUMENT_WARNING_DAYS,
  }
}

export interface WorkshopHold {
  workshopOrgId: string
  workshopName: string
  jobStatus: string
}

/** Plate -> the workshop holding that car on an open job card. Read through the
 *  `p_partner_fleet` policies: the partner sees only the job cards of the
 *  customer account each linked workshop tied to it, and nothing else. */
export async function workshopHolds(tx: Tx): Promise<Map<string, WorkshopHold>> {
  const rows = await tx
    .select({
      plate: vehicles.plate,
      workshopOrgId: jobCards.orgId,
      workshopName: organizations.name,
      jobStatus: jobCards.status,
    })
    .from(jobCards)
    .innerJoin(vehicles, and(eq(vehicles.orgId, jobCards.orgId), eq(vehicles.id, jobCards.vehicleId)))
    .leftJoin(organizations, eq(organizations.id, jobCards.orgId))
    .where(and(isNull(jobCards.deletedAt), inArray(jobCards.status, [...IN_WORKSHOP_STATUSES])))
    .orderBy(desc(jobCards.createdAt))
  const holds = new Map<string, WorkshopHold>()
  for (const row of rows) {
    const key = plateKey(row.plate)
    if (!holds.has(key)) {
      holds.set(key, { workshopOrgId: row.workshopOrgId, workshopName: row.workshopName ?? '', jobStatus: row.jobStatus })
    }
  }
  return holds
}

export async function loadVehicles(
  tx: Tx,
  ctx: PartnerContext,
  settings: FleetSettings,
  options: { includeRetired?: boolean } = {},
): Promise<FleetVehicle[]> {
  const scope = vehicleScopeOf(ctx)
  const rows = await tx
    .select({ v: fleetVehicles, driverName: fleetDrivers.name })
    .from(fleetVehicles)
    .leftJoin(fleetDrivers, and(eq(fleetDrivers.orgId, fleetVehicles.orgId), eq(fleetDrivers.id, fleetVehicles.driverId)))
    .where(
      and(
        isNull(fleetVehicles.deletedAt),
        options.includeRetired ? undefined : eq(fleetVehicles.status, 'active'),
        scope,
      ),
    )
    .orderBy(asc(fleetVehicles.plate))
    .limit(500)
  const holds = await workshopHolds(tx)
  const today = todayUtc()
  return rows.map(({ v, driverName }) => {
    const health = fleetVehicleHealth(
      {
        odometerKm: v.odometerKm,
        serviceIntervalKm: v.serviceIntervalKm,
        lastServiceKm: v.lastServiceKm,
        registrationExpiresOn: v.registrationExpiresOn,
        insuranceExpiresOn: v.insuranceExpiresOn,
        inspectionExpiresOn: v.inspectionExpiresOn,
      },
      today,
      settings.serviceWarningKm,
      settings.documentWarningDays,
    )
    return {
      id: v.id,
      plate: v.plate,
      vin: v.vin,
      makeModel: v.makeModel,
      year: v.year,
      odometerKm: v.odometerKm,
      odometerAt: v.odometerAt ? v.odometerAt.toISOString() : null,
      driverId: v.driverId,
      driverName: driverName ?? null,
      costCenter: v.costCenter,
      status: v.status as FleetVehicle['status'],
      serviceIntervalKm: v.serviceIntervalKm,
      lastServiceKm: v.lastServiceKm,
      registrationExpiresOn: v.registrationExpiresOn,
      insuranceExpiresOn: v.insuranceExpiresOn,
      inspectionExpiresOn: v.inspectionExpiresOn,
      kmToService: health.kmToService,
      serviceDue: health.serviceDue,
      expiringDocuments: health.expiringDocuments,
      atWorkshop: holds.get(plateKey(v.plate)) ?? null,
      version: v.version,
    }
  })
}
