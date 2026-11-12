import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CHECK = resolve(APP, 'scripts/check-production-delivery.mjs')

function checkProductionDelivery(apiUrl?: string) {
  const env = { ...process.env, SALIS_PRODUCTION_DELIVERY: '1' }
  if (apiUrl === undefined) delete env.VITE_API_URL
  else env.VITE_API_URL = apiUrl
  return spawnSync(process.execPath, [CHECK], { cwd: APP, env, encoding: 'utf8' })
}

describe('production delivery API validation', () => {
  it('accepts a rooted same-origin API when the shipped CSP allows self', () => {
    const result = checkProductionDelivery('/api/v1')
    expect(result.status, result.stderr).toBe(0)
    expect(result.stdout).toContain("API 'self'")
  })

  it('refuses a production build with no API configured', () => {
    const result = checkProductionDelivery()
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('VITE_API_URL is not set')
  })

  it('refuses an external API absent from the shipped CSP', () => {
    const result = checkProductionDelivery('https://api.example.sa/api/v1')
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('https://api.example.sa')
  })

  it('refuses malformed and protocol-relative API values', () => {
    for (const value of ['not a url', '//api.example.sa/api/v1', 'javascript:alert(1)']) {
      const result = checkProductionDelivery(value)
      expect(result.status, value).toBe(1)
    }
  })
})
