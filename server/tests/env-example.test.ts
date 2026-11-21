import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { loadEnv } from '../src/env'

const SERVER = resolve(dirname(fileURLToPath(import.meta.url)), '..')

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
