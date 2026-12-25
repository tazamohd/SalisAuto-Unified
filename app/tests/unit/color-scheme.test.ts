/** The page tells the browser which theme it is in.
 *
 *  Without a `color-scheme` declaration the browser paints its own parts — the
 *  date picker's icon, select popups, checkboxes, scrollbars — for a light page
 *  whatever the app's theme is, so the calendar icon is black on navy.
 *  `e2e/theme-quadrant.spec.ts` asserts the computed value in a browser, but CI
 *  does not run the quadrant projects; this holds the declaration itself. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = (file: string) =>
  readFileSync(resolve(process.cwd(), 'src/styles', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

describe('color-scheme', () => {
  it('is light by default and dark under `.dark`', () => {
    const base = css('tokens/base.css')
    expect(base).toMatch(/:root\s*\{\s*color-scheme:\s*light;?\s*\}/)
    expect(base).toMatch(/\.dark\s*\{\s*color-scheme:\s*dark;?\s*\}/)
  })

  it('is light on paper, where the page is always white', () => {
    const print = css('index.css').split('@media print')[1] ?? ''
    expect(print).toMatch(/html,\s*body\s*\{[^}]*color-scheme:\s*light !important/)
  })
})
