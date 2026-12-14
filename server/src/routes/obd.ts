/** OBD device commands and the diagnostics integration status (§40, F-029).
 *
 *  Re-scanning a vehicle and clearing its trouble codes are commands to an
 *  external OBD bridge. The adapter is complete (`integrations/obd.ts`), the
 *  mock is explicit, and the unconfigured default refuses with a 503 naming what
 *  is missing — no handler here fabricates a scan. What *is* real is the reading
 *  a command produces: it is persisted to `obd_dtc_readings`, tenant-scoped, so
 *  a diagnostic report has a device history even while the live bridge is an
 *  EXTERNAL_DEPENDENCY.
 *
 *  The rules live in `modules/obd/obd.service.ts` and the queries in
 *  `obd.repository.ts`; this file is the HTTP layer and the integration
 *  status surface.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { collectionByKey } from '../registry'
import {
  ObdBridgeUnavailable,
  obdStatus,
  type ObdBridge,
} from '../integrations/obd'
/* The shared status shape lives in `integrations/config`, beside the
 * configuration it describes; the OBD module only uses it. */
import type { IntegrationStatus } from '../integrations/config'
import type { IntegrationConfig } from '../integrations/config'
import { messagingStatus, type MessagingTransport } from '../integrations/messaging'
import { pushStatus, type PushTransport } from '../notifications/push'
import { presentRow, type RouteDeps } from './collections'
import * as obd from '../modules/obd/obd.service'

export interface ObdRouteDeps extends RouteDeps {
  bridge: ObdBridge
  messaging: MessagingTransport
  push: PushTransport
  config: IntegrationConfig
  /** The other integrations' status rows (payments, messaging channels,
   *  email, storage), so one endpoint answers "what is live here". */
  extraStatuses?: () => IntegrationStatus[]
}

function readingsDef() {
  const def = collectionByKey('obdReadings')
  if (!def) throw new Error('collection "obdReadings" is not registered')
  return def
}

/** 503 with the dependency named — the same envelope the auth providers use for
 *  an unconfigured integration, so a client handles one shape for all of them. */
function unavailable(reply: FastifyReply, request: FastifyRequest, error: ObdBridgeUnavailable) {
  request.log.warn({ path: request.url, requires: error.requires }, error.message)
  return reply.code(503).send({
    error: {
      code: 'external_dependency_unavailable',
      message: `${error.message} ${error.detail}`,
      requestId: request.id,
    },
  })
}

export function registerObdRoutes(app: FastifyInstance, deps: ObdRouteDeps): void {
  /* A command changes device state, so it is gated on `jobcards:e` — edit, not
   * view. The same grant the workshop board's write actions require. */
  app.post('/diagnostics/devices/:id/rescan', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const { id } = request.params as { id: string }

    try {
      return await withTenant(deps.db, principal, (tx) => obd.rescan(tx, principal, deps.bridge, id, metaOf(request)))
    } catch (error) {
      if (error instanceof ObdBridgeUnavailable) return unavailable(reply, request, error)
      throw error
    }
  })

  app.post('/diagnostics/devices/:id/clear-codes', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const { id } = request.params as { id: string }

    try {
      return await withTenant(deps.db, principal, (tx) => obd.clearCodes(tx, principal, deps.bridge, id, metaOf(request)))
    } catch (error) {
      if (error instanceof ObdBridgeUnavailable) return unavailable(reply, request, error)
      throw error
    }
  })

  /* The device's reading history, newest first. A thin convenience over the
   * generic `diagnostics/readings?filter[deviceId]=` collection, scoped by path
   * so a screen need not know the device's ULID form. */
  app.get('/diagnostics/devices/:id/readings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }
    const rows = await withTenant(deps.db, principal, (tx) => obd.deviceReadings(tx, id))
    return { rows: rows.map((row) => presentRow(readingsDef(), principal, row as Record<string, unknown>)) }
  })

  /* The EXTERNAL_DEPENDENCY status surface — what a deployment check and the
   * diagnostics screen read to know which integrations are live. Gated on
   * `jobcards:v`; names each dependency and the config that would enable it. It
   * reports the honest state and never claims a live integration. */
  app.get('/diagnostics/integrations', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const otp = otpStatus(app)
    return {
      integrations: [
        obdStatus(deps.config, deps.bridge),
        otp,
        messagingStatus(deps.config, deps.messaging),
        pushStatus(deps.config, deps.push),
        ...(deps.extraStatuses?.() ?? []),
      ],
    }
  })
}

/** The OTP/SMS dependency status, read off the auth module's transport. The
 *  customer-approval OTP rides the same transport the auth codes do; an
 *  unconfigured transport is the honest default. */
function otpStatus(app: FastifyInstance): IntegrationStatus {
  const transport = app.auth.transport
  return {
    id: 'otp_sms',
    configured: transport.configured,
    requires: ['OTP_TRANSPORT', 'SMS provider credentials'],
    state: transport.configured
      ? `${transport.name} transport: codes are delivered`
      : 'unconfigured: approval OTP refuses with 503 until a messaging provider is set',
    dependency: 'SMS messaging provider',
  }
}
