/** The sidebar's load-bearing facts, pinned.
 *
 *  Two suites read the sidebar's text to prove RBAC: `e2e/navigation.spec.ts`
 *  and the smoke runner both require an owner to see WORKSHOP and ACCOUNTING
 *  and a technician to see no ACCOUNTING at all. The sidebar renders the
 *  design nav (`designNavFor`, Sidebar Redesign option B), not `navFor`'s
 *  generated groups, so those contracts are pinned on exactly what it draws —
 *  and on a group literally named Workshop, so they are not satisfied by
 *  accident through an item label such as "Workshop schedule".
 *
 *  The journey grouping below (`journeyNav`) is checked as data: it places
 *  every generated item once and names no key the generated nav lacks. It
 *  also checks what `check-i18n` cannot: its group labels would render through
 *  `t(group.label)` dynamically, so an untranslated one would slip past the
 *  gate. */
import { describe, expect, it } from 'vitest'
import { NAV } from '@/data/generated/nav'
import { AR } from '@/data/generated/ar'
import { AR_SUPPLEMENT } from '@/data/ar-supplement'
import { loadArOverrides } from '@/data/ar-overrides'
import { JOURNEY_GROUPS, journeyNav } from '@/data/nav-journey'
import { designNavFor } from '@/data/design-nav'
import { can, canScreen, featureOff } from '@/data/rbac'

const AR_OVERRIDES = await loadArOverrides()
/* The same three dictionaries `t()` merges. */
const dictionary = new Set([...Object.keys(AR), ...Object.keys(AR_SUPPLEMENT), ...Object.keys(AR_OVERRIDES)])
/** The sidebar a role sees, as `Sidebar` draws it: the design nav filtered by
 *  the same screen check, with no feature switched off. */
const sidebar = (role: string) =>
  designNavFor(
    (screen) => canScreen(screen, role),
    (screen) => featureOff(screen),
    (module, action) => can(module, action, role),
  )
const text = (role: string) =>
  sidebar(role)
    .flatMap((group) => [group.en, ...group.items.map((item) => item.en)])
    .join(' ')
    .toUpperCase()

describe('journey nav', () => {
  it('places every generated item exactly once', () => {
    const generated = NAV.flatMap((g) => g.items.map((i) => i.key)).filter(Boolean)
    const placed = journeyNav(NAV).flatMap((g) => g.items.map((i) => i.key)).filter(Boolean)
    expect([...placed].sort()).toEqual([...generated].sort())
    expect(new Set(placed).size).toBe(placed.length)
  })

  it('names no key the generated nav lacks (a stale journey would hide nothing, but should not lie)', () => {
    const generated = new Set(NAV.flatMap((g) => g.items.map((i) => i.key)))
    const stale = JOURNEY_GROUPS.flatMap((g) => g.keys).filter((k) => !generated.has(k))
    expect(stale).toEqual([])
  })

  it('keeps an item whose key the journey does not know, in its generated group', () => {
    const extra = [
      ...NAV,
      { label: 'Future', icon: 'Zap', items: [{ label: 'New Thing', key: 'new-thing', screen: null, route: '/new-thing' }] },
    ]
    const groups = journeyNav(extra)
    const future = groups.find((g) => g.label === 'Future')
    expect(future?.items.map((i) => i.key)).toEqual(['new-thing'])
    expect(groups[groups.length - 1].label).toBe('Future')
  })

  it('never shows one group name twice (leftovers join the journey group of the same name)', () => {
    const labels = journeyNav(NAV).map((g) => g.label)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('translates every group and item label', () => {
    const untranslated = journeyNav(NAV)
      .flatMap((g) => [g.label, ...g.items.map((i) => i.label)])
      .filter((label) => !dictionary.has(label))
    expect(untranslated).toEqual([])
  })
})

describe('RBAC contracts the e2e suites read from the sidebar text', () => {
  it('owner sees WORKSHOP and ACCOUNTING', () => {
    const owner = text('owner')
    expect(owner).toContain('WORKSHOP')
    expect(owner).toContain('ACCOUNTING')
  })

  it('technician never sees ACCOUNTING', () => {
    // A technician has a sidebar at all, so the absence below is a real one.
    expect(sidebar('technician').length).toBeGreaterThan(0)
    expect(text('technician')).not.toContain('ACCOUNTING')
  })

  it('has a group literally named Workshop, so the contract no longer rides on one item label', () => {
    expect(sidebar('owner').some((g) => g.en === 'Workshop')).toBe(true)
  })
})
