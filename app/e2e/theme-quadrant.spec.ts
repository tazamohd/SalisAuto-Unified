import { test, expect } from '@playwright/test'
import { gotoReady, quadrant } from './helpers'

/** The shared layer's contract in each of the four quadrants: light and dark
 *  × English and Arabic.
 *
 *  This file exists because the suite had no way to fail on a dark-mode or
 *  mirrored-layout regression. `default-storage-state.json` seeded
 *  `salis-lang` and never `salis-theme`, so `initialTheme()` fell through to
 *  `prefers-color-scheme` — light, under Playwright — and every one of the
 *  suite's blocks was a light-English block regardless of what it was called.
 *  Grepping `e2e/` for `salis-theme`, `colorScheme` or a seeded `'dark'`
 *  returned nothing at all. Three of the four quadrants were not merely
 *  under-tested; they were never loaded.
 *
 *  What is asserted here is only what genuinely changes with theme or
 *  direction, and only at the shared layer — a screen's own appearance is its
 *  own sweep's job. Each ported screen adds to `QUADRANT_SPECS` in
 *  playwright.config.ts as it lands.
 *
 *  The quadrant comes from the project name via `quadrant()`, so the same file
 *  is the light-English test and the dark-Arabic test with no branching beyond
 *  the direction a value is expected to move in. */

/** Relative luminance, to compare two fills without asserting a literal hex.
 *  The tokens' exact values are the design system's business; what this file
 *  cares about is that hover moves *away* from the page in whichever theme is
 *  rendered, which is a comparison rather than a value. */
function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) throw new Error(`not a six-digit hex colour: ${JSON.stringify(hex)}`)
  const n = parseInt(m[1], 16)
  const channel = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return (
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * (n & 255)
  )
}

async function cssVar(page: import('@playwright/test').Page, name: string): Promise<string> {
  return page.evaluate(
    (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim(),
    name,
  )
}

test.describe('theme and direction quadrant', () => {
  test('renders the theme the session asked for', async ({ page }, info) => {
    const { theme } = quadrant(info)
    await gotoReady(page, '/')

    // `.dark` on <html> is the single switch every token file keys off. If the
    // seeded preference did not reach it, nothing else in this file means
    // anything — the page would be light and still pass a luminance check
    // against light's own tokens.
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(theme === 'dark')
  })

  test('declares color-scheme, so native controls match the page', async ({ page }, info) => {
    const { theme } = quadrant(info)
    await gotoReady(page, '/')

    // The P7(1) gap: `color-scheme` was read in PreferencesProvider and in
    // test-setup, and declared in neither `src/` nor index.html. Undeclared it
    // computes to `normal`, which leaves scrollbars, autofill, date pickers
    // and select popups painted from the OS preference while the page is
    // painted from `.dark`. Asserted as the computed value on the root so this
    // fails if the declaration is removed from tokens/base.css, not merely if
    // the stylesheet stops being loaded.
    await expect.poll(() => cssVar(page, 'color-scheme')).toBe(theme)
  })

  test('mirrors the document for the language the session asked for', async ({ page }, info) => {
    const { lang } = quadrant(info)
    await gotoReady(page, '/')

    await expect
      .poll(() => page.evaluate(() => document.documentElement.dir))
      .toBe(lang === 'ar' ? 'rtl' : 'ltr')
    await expect
      .poll(() => page.evaluate(() => document.documentElement.lang))
      .toBe(lang)
  })

  test('moves a solid ink hover away from the page, in both themes', async ({ page }, info) => {
    const { theme } = quadrant(info)
    await gotoReady(page, '/')

    // The P7(2) gap. `DESTRUCTIVE_BUTTON` hovered with `brightness-90`, a
    // single multiplier for a token that inverts between themes: deep orange
    // on white, light orange on navy. Dimming is right in light and wrong in
    // dark, where it pulled the fill toward the page and read as disabled.
    // Two tokens replace the filter, and the assertion is directional rather
    // than a hex, so a palette revision does not have to come here.
    const [base, hover] = await Promise.all([
      cssVar(page, '--salis-orange-ink'),
      cssVar(page, '--salis-orange-ink-hover'),
    ])
    expect(base, '--salis-orange-ink must resolve').not.toBe('')
    expect(hover, '--salis-orange-ink-hover must resolve').not.toBe('')

    const delta = luminance(hover) - luminance(base)
    if (theme === 'dark') {
      expect(delta, `dark hover must lighten: ${base} → ${hover}`).toBeGreaterThan(0)
    } else {
      expect(delta, `light hover must darken: ${base} → ${hover}`).toBeLessThan(0)
    }
  })
})
