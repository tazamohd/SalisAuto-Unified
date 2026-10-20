import { lazy } from 'react'
import type { SpecRoute } from '@/data/generated/spec-routes'

/** A feature-map screen, loaded on the navigation that first reaches it.
 *
 *  `screens/feature/definitions.ts` is 160 kB of feature-map content — the
 *  single largest module in the app, and for a long time the largest thing in
 *  the entry chunk, because `routes/index.tsx` imported it statically to decide
 *  at route-declaration time whether a spec screen had a kit definition. That
 *  put every feature screen's stats, sections and empty states into the first
 *  paint of a login page that shows none of them.
 *
 *  The decision does not need to happen that early. The route still exists
 *  whatever the answer is; only what it renders differs, and that is not known
 *  until someone navigates. So the lookup moved behind `React.lazy`: the
 *  definitions and the kit that reads them arrive together, once, on the first
 *  feature-map navigation, and share one chunk for every screen after it.
 *
 *  `routes/index.tsx` still decides the other precedence — a domain that has
 *  built the real screen outranks the kit — because that comes from
 *  `SCREEN_ENTRIES`, which the route table already holds.
 *
 *  The same reasoning now covers the feature map itself. `spec-screens.ts` is
 *  the full table — title, purpose, roles, group and screenshot for all 233
 *  specs — and only the prose below reads it, so it is imported here rather
 *  than by the route table. The route table takes `spec-routes.ts` instead:
 *  the id, name, route and designScreen it needs to declare a route. That
 *  moved ~44 kB of generated JSON out of the entry chunk, which the 300 kB
 *  budget in `scripts/check-bundle.mjs` was 3 kB over — and while it was over,
 *  every gate after `check-bundle` in `npm run gates` was skipped. */
export const FeatureScreenRoute = lazy(async () => {
  const [{ FEATURE_DEF_BY_ROUTE }, { FeatureScreenView }, { PendingScreen }, { SPEC_SCREENS }] =
    await Promise.all([
      import('@/screens/feature/definitions'),
      import('@/screens/feature/FeatureScreenView'),
      import('@/screens/PendingScreen'),
      import('@/data/generated/spec-screens'),
    ])
  /* Built once per chunk load, not per render: every feature-map route shares
     this module instance. */
  const specById = new Map(SPEC_SCREENS.map((s) => [s.id, s]))
  return {
    default: function FeatureScreenOrPending({ spec }: { spec: SpecRoute }) {
      const def = FEATURE_DEF_BY_ROUTE.get(spec.route)
      if (def) return <FeatureScreenView def={def} />
      /* Both tables come from the same generator run, so the lookup holds.
         The fallback spells the name out of the route row rather than
         rendering an empty header if a future generator change breaks that. */
      const full = specById.get(spec.id)
      return (
        <PendingScreen
          screen={{
            name: full?.title ?? spec.name.replace(/-/g, ' '),
            route: spec.route,
            hasMobile: false,
            purpose: full?.purpose ?? null,
          }}
          specId={spec.id}
        />
      )
    },
  }
})
