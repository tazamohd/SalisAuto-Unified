import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error -- plain JS module shared with the claims gate
import { moduleCounts } from '../scripts/lib/site-2030-claims.mjs'

/** The static 2030 site is what salisauto.app opens on. */
const REPO = resolve(__dirname, '../..')
const SITE = resolve(__dirname, '../public/2030')
const values = (text: string) => (moduleCounts(text) as { value: number }[]).map((c) => c.value)
const pages = (readdirSync(SITE, { recursive: true }) as string[]).filter((f) => f.endsWith('.html'))

describe('published module count on the 2030 site', () => {
  it('reads digits and words in both languages', () => {
    expect(values('14 roles, 39 modules')).toEqual([39])
    expect(values('Fourteen roles, thirty-nine modules')).toEqual([39])
    expect(values('Forty modules')).toEqual([40])
    expect(values('١٤ دورًا، ٣٩ وحدة')).toEqual([39])
    expect(values('تسع وثلاثون وحدة')).toEqual([39])
    expect(values('إحدى وأربعين وحدة')).toEqual([41])
    expect(values('<div class="k">Modules</div><div class="v">39</div>')).toEqual([39])
  })

  it('ignores numbers that are not a module count', () => {
    expect(values('البطارية — الوحدة ٧ · Thirteen subsystems · 38 rows')).toEqual([])
  })

  it('finds the count on the pages, and it matches the registry', () => {
    const registry = JSON.parse(readFileSync(join(REPO, 'project-control/PERMISSION_REGISTRY.json'), 'utf8'))
    for (const page of ['index.html', 'system.html', 'ar/index.html', 'ar/system.html']) {
      const found = values(readFileSync(join(SITE, page), 'utf8'))
      expect(found.length, page).toBeGreaterThan(0)
      expect(new Set(found), page).toEqual(new Set([registry.totals.modules]))
    }
  })
})

describe('2030 site files', () => {
  it('versions every script and stylesheet, so no page runs with an older cached script', () => {
    for (const page of pages) {
      const html = readFileSync(join(SITE, page), 'utf8')
      const refs = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)].map((m) => m[1])
      expect(refs.length, page).toBeGreaterThan(0)
      for (const ref of refs) {
        expect(ref, page).toMatch(/\?v=\d+$/)
        const file = ref.replace(/\?.*/, '')
        const abs = file.startsWith('/') ? join(SITE, '..', file) : resolve(SITE, page, '..', file)
        expect(existsSync(abs), `${page} → ${ref}`).toBe(true)
      }
    }
  })

  it('uses absolute addresses on the 404 pages, which are served at any depth', () => {
    for (const page of ['404.html', 'ar/404.html']) {
      const html = readFileSync(join(SITE, page), 'utf8')
      const relative = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^(https?:|\/|#)/.test(u))
      expect(relative, page).toEqual([])
    }
  })

  it('is served by nginx without the app shell fallback or the one-year cache', () => {
    const conf = readFileSync(join(REPO, 'nginx.conf'), 'utf8')
    for (const [path, notFound] of [['/2030/', '/2030/404.html'], ['/2030/ar/', '/2030/ar/404.html']]) {
      const block = conf.split(`location ^~ ${path} {`)[1]?.split('}')[0] ?? ''
      expect(block).toContain('expires -1;')
      expect(block).toContain(`error_page 404 ${notFound};`)
      expect(block).toMatch(/try_files \$uri \$uri\.html \$uri\/index\.html =404;/)
      /* A nested add_header would drop every inherited security header. */
      expect(block).not.toContain('add_header')
    }
  })
})
