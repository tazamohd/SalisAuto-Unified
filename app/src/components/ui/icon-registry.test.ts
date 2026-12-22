import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ICONS } from './icon-registry'

const srcDir = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = resolve(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(full)
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : []
  })
}

/** `Icon` renders `null` for a name it cannot resolve, warning only in dev — so
 *  a missing glyph is invisible in production rather than loud. Eight screens
 *  shipped with `CheckCircle`, `AlertTriangle`, `Home` and `FileDown` drawing
 *  nothing, because the generator gated on lucide's canonical-name map and
 *  those are deprecated aliases. This keeps that class of bug from returning. */
describe('icon registry covers every name the screens ask for', () => {
  /* Two forms, because only matching the first let one through. `name="Foo"`
   * is the common one; `name={expanded ? 'ChevronUp' : 'ChevronDown'}` is a
   * JSX expression, and `ChevronUp` was absent from the registry and drawing
   * nothing on the inspection screen for as long as that line existed. The
   * generator has the same blind spot — `scripts/port-design-data.mjs` harvests
   * `name="…"` and `icon: '…'` only — so a name written as an expression has to
   * be added to its `extra` list by hand, and this is what says so. */
  const ATTRIBUTE = /\bname="([A-Z][A-Za-z0-9]{2,})"/g
  /* Every quoted name inside the braces, not just the first: a ternary names
   * two glyphs — `name={ok ? 'CircleCheck' : 'TriangleAlert'}` — and the second
   * one was the one that went missing from the registry, because this regex
   * stopped at the first match inside the same braces. */
  const EXPRESSION = /\bname=\{[^}]*\}/g
  const referenced = new Map<string, string[]>()
  for (const file of sourceFiles(srcDir)) {
    const text = readFileSync(file, 'utf8')
    for (const [, name] of text.matchAll(ATTRIBUTE)) {
      referenced.set(name, [...(referenced.get(name) ?? []), file.replace(srcDir, 'src')])
    }
    for (const [expression] of text.matchAll(EXPRESSION)) {
      for (const [, name] of expression.matchAll(/['"]([A-Z][A-Za-z0-9]{2,})['"]/g)) {
        referenced.set(name, [...(referenced.get(name) ?? []), file.replace(srcDir, 'src')])
      }
    }
  }

  it('finds icon references to check', () => {
    expect(referenced.size).toBeGreaterThan(50)
  })

  it('resolves every referenced name', () => {
    const missing = [...referenced.entries()]
      .filter(([name]) => !ICONS[name])
      .map(([name, files]) => `${name} (${files[0]})`)
    expect(missing, 'these would render nothing at runtime').toEqual([])
  })
})
