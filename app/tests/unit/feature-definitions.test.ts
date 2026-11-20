/** The feature kit's per-route layout choices, pinned.
 *
 *  `layouts.ts` is data, and data drifts: a quick link to a route that was
 *  renamed, a collection key that no longer exists, two primary actions on
 *  one screen. Each is a broken screen the type checker cannot see. */
import { describe, expect, it } from 'vitest'
import { FEATURE_DEFS } from '@/screens/feature/definitions'
import { FEATURE_LAYOUTS, withLayout } from '@/screens/feature/layouts'
import { SCREENS } from '@/data/generated/screens'
import { SPEC_SCREENS } from '@/data/generated/spec-screens'
import { mockRepository } from '@/data/repository'

const routes = new Set([...SCREENS.map((s) => s.route), ...SPEC_SCREENS.map((s) => s.route)])
const defRoutes = new Set(FEATURE_DEFS.map((d) => d.route))

/** Routes `layouts.ts` still names although the kit no longer renders them.
 *  Each graduated to its own component (BLK-013 and the batches after it)
 *  before #260 landed `layouts.ts`, which was written against an older,
 *  48-screen kit. The entries are dead data — delete them from `layouts.ts`
 *  and from this list together. Nothing may be added here: a new stale key
 *  still fails the test below. */
const GRADUATED = new Set([
  '/vin-decoder', '/loaner-vehicles', '/digital-vehicle-walkaround', '/vehicle-checklist',
  '/vehicle-health-monitoring', '/customer-loyalty', '/referral-program', '/appointment-reminders',
  '/service-bay-dashboard', '/computer-vision-qc', '/routing-optimizer', '/quality-control',
  '/service-templates', '/live-service-tracking', '/video-estimates', '/vehicle-storage',
  '/towing-services', '/tire-management', '/diagnostics-obd-hub', '/oem-software-subscriptions',
])

/** How many kit screens are shaped (not a plain list) today. The original
 *  bar — more than half of `FEATURE_DEFS` — was set against that 48-screen
 *  kit; main's kit has ~185 definitions, so it is a ratchet now: shaping more
 *  screens raises it, and losing one fails. 24 since /ar-repair-guide
 *  graduated to its own screen (workshop/RepairGuide.tsx) and left the kit. */
const SHAPED_FLOOR = 24

describe('feature layouts', () => {
  it('only name routes the kit renders', () => {
    const stale = Object.keys(FEATURE_LAYOUTS).filter((route) => !defRoutes.has(route) && !GRADUATED.has(route))
    expect(stale).toEqual([])
  })

  it('list as graduated only routes that left the kit and are still served on their own', () => {
    const wrong = [...GRADUATED].filter((route) => defRoutes.has(route) || !routes.has(route))
    expect(wrong).toEqual([])
  })

  it('link only to routes that exist', () => {
    const broken = FEATURE_DEFS.flatMap((def) =>
      (withLayout(def).quickLinks ?? []).filter((link) => !routes.has(link.to)).map((link) => `${def.route} → ${link.to}`)
    )
    expect(broken).toEqual([])
  })

  it('bind only to collections the repository has', () => {
    const missing = FEATURE_DEFS.filter((def) => {
      const binding = withLayout(def).collection
      return binding && !(binding.key in mockRepository)
    }).map((def) => def.route)
    expect(missing).toEqual([])
  })

  it('carry at most one primary action per screen', () => {
    const doubled = FEATURE_DEFS.filter((def) => {
      const primaries = (withLayout(def).actions ?? []).filter((a) => a.intent === 'primary')
      return primaries.length > 1
    }).map((def) => def.route)
    expect(doubled).toEqual([])
  })

  it('give every layout the block it renders from', () => {
    const incomplete = FEATURE_DEFS.map(withLayout)
      .filter((def) => (def.layout === 'board' && !def.board) || (def.layout === 'monitor' && !def.monitor) || (def.layout === 'wizard' && !def.wizard))
      .map((def) => def.route)
    expect(incomplete).toEqual([])
  })

  it('open a wizard only from a wizard action', () => {
    const orphan = FEATURE_DEFS.map(withLayout)
      .filter((def) => (def.actions ?? []).some((a) => a.kind === 'wizard') && !def.wizard)
      .map((def) => def.route)
    expect(orphan).toEqual([])
  })

  it('give the sameness review something to show: the shaped screens never shrink', () => {
    const shaped = FEATURE_DEFS.map(withLayout).filter((def) => (def.layout && def.layout !== 'list') || def.collection || def.hero)
    expect(shaped.length).toBeGreaterThanOrEqual(SHAPED_FLOOR)
  })
})
