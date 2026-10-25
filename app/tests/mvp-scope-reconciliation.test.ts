/** The MVP scope ledger, the journey manifest and the registries must agree.
 *
 *  Three artefacts describe the same product from three angles: the screen
 *  registry says what was built, the scope ledger says which capability owns it
 *  and whether it is MVP, and the journey manifest says which screens and calls
 *  the three frozen journeys need. Each is generated, and each generator
 *  validates its own inputs — but nothing yet checks them *against each other*.
 *  This suite is that check.
 *
 *  The capability-by-capability assertion is the one that matters most. Until
 *  MVP-02 the registry attributed a screen by its permission module alone, so
 *  the customer app, the public website and the auth screens read zero while
 *  CAP-PLATFORM carried their 98 screens. The registry now applies the same
 *  surface-first rule as the ledger; if either side drifts, the counts stop
 *  matching and this suite fails — which is the only thing that keeps "441
 *  screens, all mapped" from being a sentence nobody verifies.
 */
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import classification from '../../project-control/mvp/MVP_SCREEN_CLASSIFICATION.json'
import counts from '../../project-control/mvp/MVP_CAPABILITY_MATRIX_COUNTS.json'
import manifest from '../../project-control/mvp/MVP_JOURNEY_MANIFEST.json'
import registry from '../../project-control/MASTER_REGISTRY.json'
import apiRegistry from '../../project-control/API_REGISTRY.json'
import capabilityRegistry from '../../project-control/CAPABILITY_REGISTRY.json'

const repoRoot = (() => {
  let dir = process.cwd()
  for (let depth = 0; depth < 6; depth += 1) {
    if (existsSync(path.join(dir, 'project-control', 'MASTER_REGISTRY.json'))) return dir
    dir = path.dirname(dir)
  }
  throw new Error(`could not locate the repository root from ${process.cwd()}`)
})()

const fileName = (entry: string) => {
  if (!entry.includes('*')) return entry
  const dir = path.dirname(entry)
  const prefix = path.basename(entry).replace('*', '')
  const absolute = path.join(repoRoot, dir)
  return existsSync(absolute) && readdirSync(absolute).some((name) => name.startsWith(prefix)) ? entry : ''
}

const exists = (entry: string) => Boolean(fileName(entry)) && (entry.includes('*') || existsSync(path.join(repoRoot, entry)))

describe('MVP scope ledger', () => {
  it('attributes every registered screen exactly once', () => {
    const registryIds = registry.entries.map((entry) => entry.screenId)
    const ledgerIds = classification.screens.map((screen) => screen.screenId)

    expect(new Set(ledgerIds).size).toBe(ledgerIds.length)
    expect(ledgerIds.length).toBe(registryIds.length)
    expect([...ledgerIds].sort()).toEqual([...registryIds].sort())
  })

  it('gives every screen one accountable domain, one owner and one scope class', () => {
    for (const screen of classification.screens) {
      expect(screen.domain, `${screen.screenId} has no domain`).toBeTruthy()
      expect(screen.accountAbilityOwner, `${screen.screenId} has no owner`).toBeTruthy()
      expect(['MVP', 'FULL', 'REFERENCE']).toContain(screen.scopeClass)
      expect(['MVP_REQUIRED', 'NOT_FROZEN', 'POST_MVP', 'REFERENCE_ONLY', 'EXTERNAL_DEPENDENCY', 'FUTURE']).toContain(screen.sliceScope)
    }
  })

  it('reconciles screen and endpoint totals with the registries', () => {
    expect(classification.reconciliation.screens.ok).toBe(true)
    expect(classification.reconciliation.screens.total).toBe(registry.entries.length)
    expect(classification.reconciliation.screens.attributed).toBe(registry.entries.length)

    expect(classification.reconciliation.endpoints.ok).toBe(true)
    expect(classification.reconciliation.endpoints.total).toBe(apiRegistry.endpoints.length)
    expect(classification.reconciliation.endpoints.attributed).toBe(apiRegistry.endpoints.length)

    const sliceScreens = counts.capabilitySlices.reduce((total, slice) => total + slice.screens, 0)
    const sliceEndpoints = counts.capabilitySlices.reduce((total, slice) => total + slice.endpoints, 0)
    expect(sliceScreens).toBe(registry.entries.length)
    expect(sliceEndpoints).toBe(apiRegistry.endpoints.length)
  })

  it('reconciles the four surface capabilities with their surfaces', () => {
    const surfaceSizes = new Map<string, number>()
    for (const entry of registry.entries) surfaceSizes.set(entry.surface, (surfaceSizes.get(entry.surface) ?? 0) + 1)

    for (const row of classification.reconciliation.surfaces) {
      expect(row.ok, `${row.surface} does not reconcile`).toBe(true)
      expect(row.screens).toBe(surfaceSizes.get(row.surface))
      const owned = classification.screens.filter((screen) => screen.capability === row.capability).length
      expect(owned).toBe(row.attributed)
    }
  })

  it('agrees with the generated capability registry, capability by capability', () => {
    for (const capability of capabilityRegistry.capabilities) {
      const ledgerScreens = classification.screens.filter((screen) => screen.capability === capability.id).length
      expect(ledgerScreens, `${capability.id} screens`).toBe(capability.screenCount)

      const ledgerEndpoints = counts.capabilitySlices
        .filter((slice) => slice.capability === capability.id)
        .reduce((total, slice) => total + slice.endpoints, 0)
      expect(ledgerEndpoints, `${capability.id} endpoints`).toBe(capability.endpointCount)
    }
  })

  it('accounts for all 441 screens without hiding one', () => {
    const byScope = classification.totals.byScopeClass
    const journeyScreens = manifest.totals.screensOnJourneys
    const supporting = manifest.supportingScreens.reduce((total, group) => total + group.screens.length, 0)

    expect(journeyScreens + supporting).toBe(byScope.MVP)
    expect(journeyScreens + supporting + byScope.FULL + byScope.REFERENCE).toBe(registry.entries.length)
    expect(manifest.totals.notOnJourneys.full).toBe(byScope.FULL)
    expect(manifest.totals.notOnJourneys.reference).toBe(byScope.REFERENCE)
  })
})

describe('MVP journey manifest', () => {
  it('describes three journeys and every step used a screen the ledger calls MVP', () => {
    expect(manifest.journeys.map((journey) => journey.id)).toEqual(['GP-MVP-01', 'GP-MVP-02', 'GP-MVP-03'])

    for (const journey of manifest.journeys) {
      const ledgerScreens = new Set<string>()
      for (const step of journey.steps) {
        expect(step.screens.length, `${step.id} has no screens`).toBeGreaterThan(0)
        for (const screenId of step.screens) {
          const ledger = classification.screens.find((screen) => screen.screenId === screenId)
          expect(ledger, `${step.id} names unregistered screen ${screenId}`).toBeDefined()
          expect(ledger?.scopeClass, `${step.id} names non-MVP screen ${screenId}`).toBe('MVP')
          ledgerScreens.add(screenId)
        }
      }
      expect(journey.counts.screens).toBe(ledgerScreens.size)
      expect(journey.screens.sort()).toEqual([...ledgerScreens].sort())
    }
  })

  it('names only endpoints that exist in the API registry', () => {
    const known = new Set(apiRegistry.endpoints.map((endpoint) => `${endpoint.method} ${endpoint.path}`))
    for (const journey of manifest.journeys) {
      for (const step of journey.steps) {
        expect(step.endpoints.length, `${step.id} names no calls`).toBeGreaterThan(0)
        for (const endpoint of step.endpoints) {
          expect(known.has(endpoint), `${step.id} names ${endpoint}, which is not in API_REGISTRY.json`).toBe(true)
        }
      }
    }
    expect(manifest.totals.screenCalls).toBe(
      manifest.journeys.reduce((total, journey) => total + journey.steps.reduce((n, step) => n + step.endpoints.length, 0), 0),
    )
  })

  it('points every acceptance check at a file that exists', () => {
    for (const journey of manifest.journeys) {
      for (const step of journey.steps) {
        expect(step.acceptance.length, `${step.id} names no acceptance check`).toBeGreaterThan(0)
        for (const entry of step.acceptance) {
          expect(exists(entry), `${step.id} points at missing ${entry}`).toBe(true)
        }
      }
    }
  })

  it('records at least one failure state per step, in words a reader can act on', () => {
    for (const journey of manifest.journeys) {
      for (const step of journey.steps) {
        expect(step.failureStates.length, `${step.id} has no failure state`).toBeGreaterThan(0)
        for (const failure of step.failureStates) expect(failure.length).toBeGreaterThan(30)
      }
    }
  })

  it('keeps every excluded screen out of the journeys, and every capability accounted for', () => {
    const journeyScreens = new Set(manifest.journeys.flatMap((journey) => journey.screens))
    const ledgerById = new Map(classification.screens.map((screen) => [screen.screenId, screen]))

    for (const exclusion of manifest.outOfScope) {
      expect(exclusion.reason.length).toBeGreaterThan(10)
      for (const screenId of exclusion.screens) {
        expect(ledgerById.has(screenId), `${exclusion.id} names unregistered ${screenId}`).toBe(true)
        expect(journeyScreens.has(screenId), `${exclusion.id} excludes ${screenId}, which is on a journey`).toBe(false)
        expect(ledgerById.get(screenId)?.scopeClass, `${exclusion.id} excludes ${screenId}, which the ledger calls MVP`).not.toBe('MVP')
      }
    }

    const reached = new Set(manifest.journeys.flatMap((journey) => journey.capabilities))
    const excluded = new Set(manifest.outOfScope.map((entry) => entry.capability).filter(Boolean))
    for (const capability of capabilityRegistry.capabilities) {
      const screens = classification.screens.filter((screen) => screen.capability === capability.id)
      const referenceOnly = screens.length > 0 && screens.every((screen) => screen.scopeClass === 'REFERENCE')
      if (!referenceOnly) {
        expect(reached.has(capability.id) || excluded.has(capability.id), `${capability.id} is on no journey and in no exclusion`).toBe(true)
      }
    }
  })

  it('claims no provider access it does not have', () => {
    expect(manifest.providers.length).toBeGreaterThan(0)
    for (const provider of manifest.providers) {
      expect(provider.status).toBe('NOT_ASSESSED')
      expect(provider.boundary.length).toBeGreaterThan(20)
      expect(provider.evidence.length).toBeGreaterThan(5)
    }
  })

  it('contains no placeholder language', () => {
    const text = JSON.stringify(manifest)
    for (const banned of ['TODO', 'FIXME', 'lorem ipsum', 'coming soon', 'placeholder text']) {
      expect(text.toLowerCase()).not.toContain(banned.toLowerCase())
    }
  })
})
