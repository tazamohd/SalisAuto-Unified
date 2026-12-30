import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { loadEnv } from '../src/env'
import { loadIntegrationConfig } from '../src/integrations/config'

const SERVER = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** `NAME=value` lines, as compose's `env_file:` hands them to the API: a name
 *  with nothing after it arrives as an empty string, not as unset. */
function valuesOf(path: string): Record<string, string> {
  return Object.fromEntries(
    readFileSync(path, 'utf8')
      .split('\n')
      .map((line) => /^([A-Z0-9_]+)=(.*)$/.exec(line))
      .filter((match): match is RegExpExecArray => match !== null)
      .map((match) => [match[1] as string, match[2] as string]),
  )
}

describe.each(['stage', 'delivery', 'production'])('the %s deployment template', (environment) => {
  const values = valuesOf(resolve(SERVER, '../deploy/env', environment, '.env.example'))
  const zatca = Object.fromEntries(Object.entries(values).filter(([name]) => name.startsWith('ZATCA_')))

  it('names the ZATCA settings, with the mode off and no key', () => {
    expect(Object.keys(zatca).sort()).toEqual([
      'ZATCA_API_BASE',
      'ZATCA_HTTP_TIMEOUT_MS',
      'ZATCA_KEY_ENCRYPTION_KEY',
      'ZATCA_MODE',
    ])
    expect(zatca.ZATCA_MODE).toBe('off')
    expect(zatca.ZATCA_KEY_ENCRYPTION_KEY).toBe('')
    expect(zatca.ZATCA_API_BASE).toBe('')
  })

  it('boots with those ZATCA lines copied as they are, and submits nothing', () => {
    const config = loadIntegrationConfig(zatca)
    expect(config.ZATCA_HTTP_TIMEOUT_MS).toBe(15_000)
    expect(config.zatcaConfigured).toBe(false)
  })
})

describe('the copied development environment example', () => {
  it('loads with the documented approval-link default', () => {
    const contents = readFileSync(resolve(SERVER, '.env.example'), 'utf8')
    const values = Object.fromEntries(
      contents
        .split('\n')
        .map((line) => /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line))
        .filter((match): match is RegExpExecArray => match !== null)
        .map((match) => [match[1], (match[2] ?? '').replace(/^["']|["']$/g, '')]),
    )

    expect(loadEnv(values).APPROVAL_LINK_URL_BASE).toBe('http://localhost:5173/estimate-approval')
  })
})
