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
        ? { requestBody: { content: { 'application/json': { schema: { type: 'object' } } } } }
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
