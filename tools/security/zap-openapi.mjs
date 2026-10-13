#!/usr/bin/env node
/** OpenAPI document for the DAST scan (RC1, Batch 12 S14-T2).
 *
 *  ZAP's API scan needs a description of the API to attack; the server does
 *  not publish one. `project-control/API_REGISTRY.json` already lists every
 *  route, regenerated from the routers by the docs toolchain, so the scan's
 *  target list is derived from it rather than written by hand — a new route
 *  is scanned the day it is registered.
 *
 *  Included: every GET with no path parameter (list and summary reads — the
 *  scanner cannot invent a valid ULID, and a 404 teaches it nothing) and every
 *  public endpoint, whatever its method, because those are the ones an
 *  anonymous attacker reaches. Excluded: authenticated writes. An active scan
 *  that fuzzes `POST /invoices/:id/payments` against a throwaway database
 *  proves little the server suites do not already pin, and costs minutes.
 *
 *  Usage: node tools/security/zap-openapi.mjs <server-url> <out.json>
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

const isPublic = (endpoint) => /^none|public|anonymous/i.test(String(endpoint.authentication ?? ''))

/** Representative request bodies for the public writes, keyed by `METHOD path`
 *  (the OpenAPI path, with `:id` rewritten `{id}`).
 *
 *  API_REGISTRY.json lists routes, not their request schemas, so a write would
 *  otherwise be emitted with a property-free `{ type: 'object' }` body — which
 *  ZAP imports as `{}`. Every required-field validator then rejects it with a
 *  400 before the handler runs, and the active scan never reaches the input
 *  vectors on the one surface an anonymous attacker can touch. These seeds give
 *  ZAP the real field names to fuzz; the values are synthetic (UAT ranges) and
 *  need not authenticate — shape is enough to clear validation and reach the
 *  handler. Field names mirror the contract/route schemas (packages/contract
 *  entities and server/src/auth/routes.ts); a seed that drifts stale simply
 *  degrades that one route to today's empty-body behaviour, never worse, and
 *  an unseeded write still falls back to `{ type: 'object' }` so a new public
 *  route is scanned the day it is registered, as the rest of this file is. */
const REQUEST_BODY_EXAMPLES = {
  'post /api/v1/auth/login': { email: 'owner@uat.salisauto.test', password: 'ScanOnly!0' },
  'post /api/v1/auth/register': { name: 'DAST Scan', email: 'scan@uat.salisauto.test', password: 'ScanOnly!0' },
  'post /api/v1/auth/forgot-password': { email: 'owner@uat.salisauto.test' },
  'post /api/v1/auth/reset-password': { token: 'scan-reset-token-0000000000', password: 'ScanOnly!0' },
  'post /api/v1/auth/request-otp': { channel: 'email', destination: 'owner@uat.salisauto.test' },
  'post /api/v1/auth/verify-otp': { destination: 'owner@uat.salisauto.test', otp: '000000' },
  'post /api/v1/auth/refresh': { refreshToken: 'scan-refresh-token-0000000000' },
  'post /api/v1/auth/invite/{token}/accept': { password: 'ScanOnly!0' },
  'post /api/v1/public/leads': { name: 'DAST Scan', email: 'scan@uat.salisauto.test' },
  'post /api/v1/public/customers/register': {
    garageId: '01ARZ3NDEKTSV4RRFFQ69G5FAV',
    name: 'DAST Scan',
    phone: '+966500000123',
    email: 'scan@uat.salisauto.test',
    password: 'ScanOnly!0',
  },
  'post /api/v1/public/customers/verify-otp': { phone: '+966500000123', code: '000000' },
  'post /api/v1/public/customers/resend-otp': { phone: '+966500000123' },
  'post /api/v1/public/estimates/{token}/verify-otp': { challengeId: '01ARZ3NDEKTSV4RRFFQ69G5FAV', code: '000000' },
}

/** The request body for a write operation: the open `{ type: 'object' }` schema
 *  as before, plus a representative `example` when one is seeded so ZAP sends a
 *  body that clears validation and exercises the handler. */
function requestBodyFor(method, openApiPath) {
  const example = REQUEST_BODY_EXAMPLES[`${method} ${openApiPath}`]
  const json = example ? { schema: { type: 'object' }, example } : { schema: { type: 'object' } }
  return { ...(example ? { required: true } : {}), content: { 'application/json': json } }
}

export function buildOpenApi(registry, serverUrl) {
  const paths = {}
  let included = 0
  for (const endpoint of registry.endpoints ?? []) {
    const method = String(endpoint.method ?? '').toLowerCase()
    const path = String(endpoint.path ?? '')
    if (!path.startsWith('/')) continue
    const hasParam = path.includes(':')
    const publicRoute = isPublic(endpoint)
    if (!(publicRoute || (method === 'get' && !hasParam))) continue
    const openApiPath = path.replace(/:([A-Za-z0-9_]+)/g, '{$1}')
    const parameters = [...path.matchAll(/:([A-Za-z0-9_]+)/g)].map((match) => ({
      name: match[1],
      in: 'path',
      required: true,
      schema: { type: 'string' },
    }))
    paths[openApiPath] ??= {}
    paths[openApiPath][method] = {
      operationId: endpoint.id,
      summary: endpoint.purpose ?? endpoint.id,
      ...(parameters.length > 0 ? { parameters } : {}),
      ...(method === 'post' || method === 'put' || method === 'patch'
        ? { requestBody: requestBodyFor(method, openApiPath) }
        : {}),
      ...(publicRoute ? { security: [] } : {}),
      responses: { default: { description: 'Any' } },
    }
    included += 1
  }
  return {
    document: {
      openapi: '3.0.3',
      info: {
        title: 'SALIS AUTO API (DAST target list)',
        version: registry.generatedAt ?? 'unknown',
        description: 'Generated from project-control/API_REGISTRY.json by tools/security/zap-openapi.mjs for the ZAP API scan. Not a published contract.',
      },
      servers: [{ url: serverUrl }],
      components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
      security: [{ bearer: [] }],
      paths,
    },
    included,
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [serverUrl, out] = process.argv.slice(2)
  if (!serverUrl || !out) {
    process.stderr.write('usage: node tools/security/zap-openapi.mjs <server-url> <out.json>\n')
    process.exit(2)
  }
  const registry = JSON.parse(readFileSync(join(ROOT, 'project-control', 'API_REGISTRY.json'), 'utf8'))
  const { document, included } = buildOpenApi(registry, serverUrl)
  writeFileSync(resolve(out), `${JSON.stringify(document, null, 2)}\n`)
  process.stdout.write(`Wrote ${included} operations to ${out}\n`)
}
