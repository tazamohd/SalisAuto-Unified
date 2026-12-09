import { useRef } from 'react'
import { Link } from 'react-router'
import { useT } from '@/providers/PreferencesProvider'
import { usePageMeta } from './usePageMeta'
import { useRevealMotion } from './landing/useRevealMotion'
import { HeroHud } from './landing/hud/HeroHud'
import { ProofHud } from './landing/hud/ProofHud'
import { FloorHud } from './landing/hud/FloorHud'
import { LedgerHud } from './landing/hud/LedgerHud'
import { NetworkHud } from './landing/hud/NetworkHud'
import { ReleaseHud } from './landing/hud/ReleaseHud'
import { ExploreHud } from './landing/hud/ExploreHud'
import { CommandDeck } from './landing/CommandDeck'
import './landing/landing.css'

/** PublicPortal.Landing — the homepage, on the "SALIS AUTO" HUD visual
 *  system restored from the dark sci-fi design artifact in
 *  `app/public/2030/`: the artifact's own hero, instrument rail, bay board,
 *  diagnostic orb, branch map, dispatch log, holographic ZATCA invoice,
 *  release rail and local command deck (`landing.css`, `hud/*`,
 *  `CommandDeck.tsx`).
 *
 *  Restored on the product owner's instruction, replacing the light-first
 *  enterprise-SaaS homepage that had superseded it — with two conditions
 *  they set, both of which shape what is here:
 *
 *  1. *All of the current website's data comes with it.* Where the artifact
 *     and the live site disagreed about a fact, the live site wins: thirty-
 *     eight permission modules rather than the artifact's twenty-eight, the
 *     ZATCA pipeline described as implemented with production onboarding in
 *     progress rather than certified, the live site's own sample invoice
 *     (`2,679.50`), its proof section, its release rail and its CTAs. The
 *     artifact's `pricing` console command published list prices and a
 *     "Starter" plan that exist nowhere else in this codebase and contradict
 *     `Pricing.tsx`'s deliberate no-published-numbers policy; it now answers
 *     with the real plan names and no numbers.
 *
 *  2. *The "2030" framing goes, and so do the invented KPIs.* Nothing here is
 *     dated to 2030 and the wordmark is the product line, not `SALIS AUTO
 *     2030`. The artifact's fabricated headline metrics — bay utilisation,
 *     job cards today, median turnaround, a throughput spectrum, "98.6% of
 *     inspection points cleared" — are gone, replaced by figures that are
 *     real and checkable (13 domains, 14 × 39 roles and permission modules, 6
 *     separation-of-duty pairs, 6 stages of which 2 are gates). What remains
 *     with sample figures on it is a picture of a product screen — the bay
 *     board, the dispatch log, the invoice, the ceiling table — and every one
 *     of those carries its own `SAMPLE DATA` disclosure, the same discipline
 *     the previous homepage's mockups used.
 *
 *  Unlike the rest of the public site this page does not follow the light/
 *  dark toggle: it is a permanently dark HUD, a deliberate reading of the
 *  source artifact, which never had a light mode. See the doc comment at the
 *  top of `landing.css`.
 *
 *  Still exactly one `<h1>` (in `HeroHud`) and a clean h1→h2→h3 hierarchy —
 *  the same constraint `tests/public-pages.test.tsx` enforces on every Tier A
 *  public page. This screen introduces no new route or screen name, so the
 *  registry's three-place routing registration does not apply here. */
export function PublicLanding() {
  const t = useT()
  const root = useRef<HTMLDivElement>(null)
  useRevealMotion(root)

  usePageMeta({
    title: t('SALIS AUTO — Workshop Management, Saudi Standard'),
    description: t('One platform runs the workshop from check-in to invoice, in Arabic and English, with ZATCA e-invoicing built in and one audit trail.'),
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'SALIS AUTO',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      inLanguage: ['ar', 'en'],
      description:
        'Workshop management platform for Saudi automotive workshops: ZATCA Phase 2 e-invoicing, Arabic and English, one audit trail.',
      areaServed: { '@type': 'Country', name: 'Saudi Arabia' },
      publisher: {
        '@type': 'Organization',
        name: 'SALIS AUTO',
        email: 'info@salisauto.sa',
        address: { '@type': 'PostalAddress', addressLocality: 'Riyadh', addressCountry: 'SA' },
      },
    },
  })

  return (
    <div className="salis-landing" ref={root}>
      <HeroHud t={t} />
      <div className="rule" />
      <ProofHud t={t} />
      <div className="rule" />
      <FloorHud t={t} />
      <div className="rule" />
      <LedgerHud t={t} />
      <div className="rule" />
      <NetworkHud t={t} />
      <div className="rule" />
      <ReleaseHud t={t} />
      <div className="rule" />
      <ExploreHud t={t} />
      <div className="rule" />

      <section id="deck" aria-labelledby="deck-h">
        <div className="sec-head rise">
          <span className="tag">{t('07 — Ask the system')}</span>
          <h2 id="deck-h">{t('Command deck')}</h2>
          <p>
            {t('A console with no backend behind it — it answers from this page alone. Type')}{' '}
            <span className="mono" translate="no">help</span> {t('to see what it knows.')}
          </p>
        </div>
        <CommandDeck t={t} />
      </section>

      <div className="rule" />

      <section id="start" className="cta-end" aria-labelledby="start-h">
        <div className="sec-head rise">
          <span className="tag">{t('08 — Start')}</span>
          <h2 id="start-h">{t('Talk to sales, not a script')}</h2>
          <p>
            {t('Every plan is configured to your workshop — modules, branches, users and integrations. A specialist scopes it with you before any commitment.')}
          </p>
        </div>
        <div className="btn-row rise">
          <Link className="btn" to="/public-portal/request-demo">
            {t('Request a Demo')}
          </Link>
          <Link className="btn ghost" to="/public-portal/contact">
            {t('Contact Us')}
          </Link>
        </div>
      </section>
    </div>
  )
}
