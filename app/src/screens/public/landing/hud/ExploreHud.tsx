import { Link } from 'react-router'
import type { T } from '../types'

/** `#explore` — the 2030 study's six-page tour nav, rebuilt as what it should
 *  always have been: a rail of links to the five real routes that content
 *  became. The study's `System`, `Grid`, `Access`, `Origin` and `Channel`
 *  pages were cascaded into `PublicPortal.Platform`, `.SupplyChain`,
 *  `.ComparePlans`, `.CompanyStory` and `.GettingStarted`; this rail links
 *  those, so the tour's own navigation no longer points at pages that do not
 *  exist. Each `to` is a route the registry really serves — this introduces
 *  no new route and invents none. */
export function ExploreHud({ t }: { t: T }) {
  const rail: readonly { to: string; label: string; note: string }[] = [
    {
      to: '/public-portal/platform',
      label: t('Platform'),
      note: t('Thirteen domains, fourteen roles, one contract'),
    },
    {
      to: '/public-portal/supply-chain',
      label: t('Supply chain'),
      note: t('Parts, purchasing, suppliers and the portals'),
    },
    {
      to: '/public-portal/compare-plans',
      label: t('Plans'),
      note: t('The three plans, and what each one carries'),
    },
    {
      to: '/public-portal/story',
      label: t('Story'),
      note: t('Who builds this, what it holds to, who it is for'),
    },
    {
      to: '/public-portal/getting-started',
      label: t('Getting started'),
      note: t('Book a demo, ask a question, start a pilot'),
    },
  ]

  return (
    <section id="explore" aria-labelledby="explore-h">
      <div className="sec-head rise">
        <span className="tag">{t('06 — Keep reading')}</span>
        <h2 id="explore-h">{t('The rest of the platform, in five pages')}</h2>
      </div>
      <nav className="page-nav hud-rail rise" aria-label={t('SALIS AUTO sections')}>
        {rail.map((item) => (
          <Link key={item.to} to={item.to}>
            <b>{item.label}</b>
            <span>{item.note}</span>
          </Link>
        ))}
      </nav>
    </section>
  )
}
