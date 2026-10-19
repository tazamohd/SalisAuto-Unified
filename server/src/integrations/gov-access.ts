/** Government and regulated-provider access — the shared boundary (GV-01).
 *
 *  Some of what this product is designed around sits behind a Saudi authority
 *  or a licensed provider: accident reports, vehicle registration, damage
 *  assessment, vehicle history. None of them can be called without an access
 *  agreement and credentials this project does not hold, and none of them has
 *  published an interface this code has seen. So this module fixes the one
 *  shape every such dependency takes until access is granted:
 *
 *   - **our own port and our own types**, in this product's vocabulary, so a
 *     screen or a route can be written against something stable;
 *   - **no transport at all** — not a live client, not a mock. A mock would
 *     have to invent a shape for the authority's answer, which is the guess
 *     this boundary exists to refuse. Every method of an unconfigured port
 *     throws `GovAccessNotConfigured`;
 *   - **one honest status row** per authority on `GET /diagnostics/integrations`
 *     (`configured: false`, no environment keys claimed), and one row in
 *     `docs/gov-access/REGISTER.md` naming where the code stops.
 *
 *  The rules themselves live in the root `AGENTS.md` ("Government or
 *  third-party access"). This file is the code those rules point at.
 */
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { IntegrationStatus } from './obd'

/** One authority or provider this product needs access to. Everything here is
 *  descriptive and public: who they are and what we would ask them for. There
 *  is deliberately no URL, no credential name and no field list — those are
 *  not ours to decide and are recorded as open questions in `doc`. */
export interface GovAuthority {
  /** Stable id, also the status row id: `gov_najm`, `gov_moroor`, … */
  readonly id: string
  /** Short name as the product shows it (English). */
  readonly name: string
  /** Short name in Arabic. */
  readonly nameAr: string
  /** What this product needs from them, in our words. */
  readonly purpose: string
  /** The doc with the open questions, repository-relative. */
  readonly doc: string
  /** The source file whose port stops at the boundary, repository-relative. */
  readonly source: string
}

/** Thrown by every method of an unconfigured government port. A route maps it
 *  to the same 503 `external_dependency_unavailable` envelope every other
 *  unconfigured integration answers with, so a client handles one shape.
 *  Nothing is sent to the authority and nothing is recorded. */
export class GovAccessNotConfigured extends Error {
  readonly authority: GovAuthority
  readonly operation: string
  readonly detail: string
  constructor(authority: GovAuthority, operation: string) {
    super(`${authority.name} access is not configured in this deployment.`)
    this.name = 'GovAccessNotConfigured'
    this.authority = authority
    this.operation = operation
    this.detail =
      `No access agreement or credentials exist for ${authority.name}; ` +
      `"${operation}" was refused before any request was built. ` +
      `Open questions: ${authority.doc}.`
  }
}

/** Builds a port whose every method refuses. `methods` is the port's full
 *  method list, so a port gains no behaviour by accident: a method not named
 *  here is simply absent, and TypeScript says so at the call site. */
export function unconfiguredGovPort<T extends object>(
  authority: GovAuthority,
  methods: readonly (keyof T & string)[],
): T {
  const port: Record<string, unknown> = {}
  for (const method of methods) {
    port[method] = async () => {
      throw new GovAccessNotConfigured(authority, method)
    }
  }
  return port as T
}

/** The honest status row. `configured` is false, `requires` is empty — there
 *  are no environment keys because no credential format has been agreed — and
 *  `state` points at the doc rather than at a setting that would turn it on. */
export function govAccessStatus(authority: GovAuthority): IntegrationStatus {
  return {
    id: authority.id,
    configured: false,
    requires: [],
    state: `not connected: no access agreement; every call refuses with 503 (see ${authority.doc})`,
    dependency: `${authority.name} — ${authority.purpose}`,
  }
}

/** 503 with the authority named, in the envelope the other unconfigured
 *  integrations use (`routes/obd.ts` `unavailable`). The authority id goes to
 *  the log line; the client gets the message and our request id. */
export function govAccessUnavailable(reply: FastifyReply, request: FastifyRequest, error: GovAccessNotConfigured) {
  request.log.warn(
    { path: request.url, authority: error.authority.id, operation: error.operation },
    error.message,
  )
  return reply.code(503).send({
    error: {
      code: 'external_dependency_unavailable',
      message: `${error.message} ${error.detail}`,
      requestId: request.id,
    },
  })
}
