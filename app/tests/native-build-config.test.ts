/** The packaged apps' build gate (`scripts/check-api-config.mjs` with
 *  `SALIS_BUILD_TARGET=native`) and the one promise the mobile workflow makes
 *  about demo builds: they are never signed, so neither store can take one. */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { API_CSP_ORIGINS, NATIVE_APP_ORIGINS } from '../api-config.mjs'

const APP = process.cwd()

function check(env: Record<string, string>) {
  const run = spawnSync(process.execPath, ['scripts/check-api-config.mjs'], {
    cwd: APP,
    encoding: 'utf8',
    env: { PATH: process.env.PATH, ...env },
  })
  return { status: run.status, output: run.stdout + run.stderr }
}

const live = (VITE_API_URL?: string) =>
  check({
    SALIS_BUILD_TARGET: 'native',
    SALIS_BUILD_KIND: 'production',
    ...(VITE_API_URL ? { VITE_API_URL } : {}),
  })

describe('native build gate', () => {
  it('fails a live build with no API address, naming the variable to set', () => {
    const run = live()
    expect(run.status).toBe(1)
    expect(run.output).toContain('MOBILE_API_URL')
  })

  it('passes a live https API without widening the web policy', () => {
    const run = live('https://api.example.test/api/v1')
    expect(run.status).toBe(0)
    expect(run.output).toContain(NATIVE_APP_ORIGINS.join(' and '))
    expect(API_CSP_ORIGINS).toEqual([])
  })

  it.each([
    '/api/v1',
    'http://api.example.test/api/v1',
    'https://localhost/api/v1',
    'https://api.example.test',
  ])('refuses %s for a live app', (url) => {
    expect(live(url).status).toBe(1)
  })

  it('builds a demo only with no API at all', () => {
    const demo = { SALIS_BUILD_TARGET: 'native', SALIS_BUILD_KIND: 'demo' }
    expect(check(demo).status).toBe(0)
    expect(check({ ...demo, VITE_API_URL: 'https://api.example.test/api/v1' }).status).toBe(1)
  })

  it('still refuses a cross-origin API the web policy does not name', () => {
    const run = check({ SALIS_BUILD_KIND: 'production', VITE_API_URL: 'https://api.example.test/api/v1' })
    expect(run.status).toBe(1)
    expect(run.output).toContain('API_CSP_ORIGINS')
  })
})

describe('mobile workflow', () => {
  const workflow = readFileSync(join(APP, '../.github/workflows/mobile.yml'), 'utf8')

  it('refuses to sign anything but a live build, in both jobs', () => {
    expect(workflow.match(/if \[ "\$BUILD_KIND" != "live" \]; then/g)).toHaveLength(2)
  })

  it('takes the API address from a variable, never from a literal', () => {
    expect(workflow.match(/VITE_API_URL: \$\{\{ env\.BUILD_KIND == 'live' && vars\.MOBILE_API_URL \|\| '' \}\}/g)).toHaveLength(2)
    expect(workflow).not.toMatch(/https:\/\/api\./)
  })
})
