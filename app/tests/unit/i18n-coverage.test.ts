import { describe, expect, it } from 'vitest'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { I18N_COVERAGE } from '@/data/generated/i18n-coverage'
// @ts-expect-error — a build script, plain ESM with no type declarations.
import { computeI18nCoverage } from '../../scripts/lib/i18n-coverage.mjs'

const appDir = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/** Globalization Layer shows `I18N_COVERAGE`, which `npm run registry` writes.
 *  A figure on screen that no longer matches the source it claims to measure
 *  would be a stale claim presented as a measurement, so this recomputes it
 *  with the same scanner and fails when the committed file has drifted — run
 *  `npm run registry` to refresh it. */
describe('generated i18n coverage', () => {
  it('matches a fresh measurement of the source', () => {
    expect(computeI18nCoverage(appDir)).toEqual(I18N_COVERAGE)
  })

  it('reports every literal key as covered, as check-i18n requires', () => {
    expect(I18N_COVERAGE.coveredLiteralKeys).toBe(I18N_COVERAGE.literalKeys)
  })
})
