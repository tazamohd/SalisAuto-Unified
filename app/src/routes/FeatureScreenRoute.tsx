import { lazy } from 'react'
import type { SpecScreenRef } from '@/data/types'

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
 *  `SCREEN_ENTRIES`, which the route table already holds. */
export const FeatureScreenRoute = lazy(async () => {
  const [{ FEATURE_DEF_BY_ROUTE }, { FeatureScreenView }, { PendingScreen }, { SPEC_SCREEN_DETAILS }] =
    await Promise.all([
      import('@/screens/feature/definitions'),
      import('@/screens/feature/FeatureScreenView'),
      import('@/screens/PendingScreen'),
      // The feature map's prose (purpose, roles, screenshot) rides the same
      // lazy boundary: the route table holds only the slim refs, so the entry
      // chunk never pays for 232 screens' descriptions (check-bundle.mjs).
      import('@/data/generated/spec-screen-details'),
    ])
  return {
    default: function FeatureScreenOrPending({ spec }: { spec: SpecScreenRef }) {
      const def = FEATURE_DEF_BY_ROUTE.get(spec.route)
      if (def) return <FeatureScreenView def={def} />
      return (
        <PendingScreen
          screen={{
            name: spec.title,
            route: spec.route,
            hasMobile: false,
            purpose: SPEC_SCREEN_DETAILS[spec.id]?.purpose ?? null,
          }}
          specId={spec.id}
        />
      )
    },
  }
})
