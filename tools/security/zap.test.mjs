import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { alertsOf, judge } from './zap-triage.mjs'
import { buildOpenApi } from './zap-openapi.mjs'

const report = {
  site: [
    {
      '@name': 'http://127.0.0.1:4100',
      alerts: [
        { pluginid: '40012', name: 'Cross Site Scripting (Reflected)', riskcode: '3', instances: [{ uri: 'http://127.0.0.1:4100/api/v1/public/leads' }] },
        { pluginid: '10038', name: 'CSP Header Not Set', riskcode: '2', instances: [{ uri: 'http://127.0.0.1:4100/health' }, { uri: 'http://127.0.0.1:4100/api/v1/x' }] },
        { pluginid: '10049', name: 'Storable and Cacheable Content', riskcode: '0', instances: [{ uri: 'http://127.0.0.1:4100/ready' }] },
      ],
    },
  ],
}

test('flattens alerts and keeps risk names', () => {
  const rows = alertsOf(report)
  assert.equal(rows.length, 3)
  assert.equal(rows[0].riskName, 'High')
  assert.deepEqual(rows[1].urls.length, 2)
})

test('fails untriaged High/Medium, passes Low/Info, narrows triage by URL, reports stale entries', () => {
  const triage = {
    entries: [
      { pluginId: '10038', urlContains: '/health', reason: 'plain-text health probe', decidedBy: 'test' },
      { pluginId: '99999', reason: 'gone', decidedBy: 'test' },
    ],
  }
  const result = judge([report], triage)
  assert.equal(result.verdict, 'FAIL')
  assert.deepEqual(result.failures.map((a) => a.pluginId).sort(), ['10038', '40012'])
  assert.deepEqual(result.failures.find((a) => a.pluginId === '10038').urls, ['http://127.0.0.1:4100/api/v1/x'])
  assert.equal(result.informational.length, 1)
  assert.deepEqual(result.stale.map((e) => e.pluginId), ['99999'])
})

test('passes once every High/Medium instance is triaged', () => {
  const triage = {
    entries: [
      { pluginId: '40012', reason: 'test', decidedBy: 'test' },
      { pluginId: '10038', reason: 'test', decidedBy: 'test' },
    ],
  }
  assert.equal(judge([report], triage).verdict, 'PASS')
})

test('an entry with no decision metadata does not suppress its alert', () => {
  const triage = { entries: [{ pluginId: '40012' }, { pluginId: '10038' }] }
  assert.equal(judge([report], triage).verdict, 'FAIL')
})

test('the OpenAPI target list holds parameterless GETs and every public route, and no authenticated write', () => {
  const registry = JSON.parse(readFileSync(new URL('../../project-control/API_REGISTRY.json', import.meta.url), 'utf8'))
  const { document, included } = buildOpenApi(registry, 'http://127.0.0.1:4100')
  assert.ok(included > 100, `only ${included} operations`)
  for (const [path, operations] of Object.entries(document.paths)) {
    for (const [method, operation] of Object.entries(operations)) {
      const isPublic = Array.isArray(operation.security) && operation.security.length === 0
      if (!isPublic) {
        assert.equal(method, 'get', `${method} ${path} is an authenticated write`)
        assert.ok(!path.includes('{'), `${path} has a parameter`)
      }
    }
  }
  assert.ok(document.paths['/api/v1/auth/login']?.post, 'login is public and must be in the target list')
})
