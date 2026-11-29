import type { T } from '../types'
import type { EraRow } from '../landingData'

/** `#chrono` — the release rail on the 2030 study's `.chrono` treatment,
 *  carrying the *current* release history rather than the study's.
 *
 *  Two corrections the study's own rail did not have, both already made on
 *  the homepage this page replaces and kept here: the permission-module count
 *  is thirty-eight (the registry's figure, not the study's twenty-eight), and
 *  `0.8.0` says the ZATCA Phase 2 pipeline is implemented with production
 *  onboarding in progress — the study claimed certification against
 *  production, which has not happened. The study's `2025 → 2030` heading is
 *  gone with the rest of the 2030 framing. */
function releases(t: T): readonly EraRow[] {
  return [
    {
      year: '0.1.0',
      status: t('Alpha'),
      headline: t('Foundations'),
      body: t('Authentication, the fourteen roles and the thirty-eight permission modules, and the Arabic and English language packs with right-to-left layout built in rather than bolted on.'),
    },
    {
      year: '0.2.0',
      status: t('Alpha'),
      headline: t('The workshop lifecycle'),
      body: t('Check-in, inspection, estimate, repair, quality check and delivery — held in order by a server-side state machine that refuses a card trying to skip a stage.'),
    },
    {
      year: '0.4.0',
      status: t('Alpha'),
      headline: t('Finance, and the first cleared invoice'),
      body: t('Invoices, payments and receipts stored in halalas, VAT computed on the server at the ZATCA rate, and the ZATCA Phase 2 e-invoicing pipeline implemented.'),
    },
    {
      year: '0.6.0',
      status: t('Alpha'),
      headline: t('Parts and purchasing'),
      body: t('Stock derived from movements, reorder points, purchase orders with an approval chain and a ceiling per role, goods received against the order, and inter-branch transfer.'),
    },
    {
      year: '0.8.0',
      status: t('Beta'),
      headline: t('Production onboarding'),
      body: t('The ZATCA Phase 2 pipeline — UBL 2.1, TLV QR, hash chain, X.509 signature, Fatoora clearance — is implemented; production onboarding is in progress.'),
    },
    {
      year: '1.0.0',
      status: t('You are here'),
      headline: t('Thirteen domains, one platform'),
      body: t('Workshop, registry, finance, accounting, CRM, administration, authentication, AI, parts, call centre, reports, team and portals — one tenancy, two languages, one audit trail.'),
    },
    {
      year: '2.0.0',
      status: t('Next'),
      headline: t('Phase two'),
      body: t('Native mobile applications, offline mode for a workshop floor with no signal in the pit, and multi-currency for operators working outside the Kingdom.'),
    },
  ]
}

/** Compared on the untranslated version number rather than re-translating
 *  the "You are here" literal and matching it against the already-translated
 *  status. */
const CURRENT_VERSION = '1.0.0'

export function ReleaseHud({ t }: { t: T }) {
  const eras = releases(t)

  return (
    <section id="chrono" aria-labelledby="chrono-h">
      <div className="sec-head rise">
        <span className="tag">{t('Where it stands')}</span>
        <h2 id="chrono-h">{t('A version number, not a promise')}</h2>
        <p>
          {t('The platform ships in named releases, each one a working slice rather than a promise: the roles first, then the floor, then money, then parts, then production onboarding. Real releases, in order — including the one still ahead.')}
        </p>
      </div>
      <div className="chrono">
        {eras.map((era) => (
          <article className={era.year === CURRENT_VERSION ? 'era now' : 'era'} key={era.year}>
            <div className="yr" dir="ltr">
              {era.year}
              <small>{era.status}</small>
            </div>
            <div>
              <h3>{era.headline}</h3>
              <p>{era.body}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
