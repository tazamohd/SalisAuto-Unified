import { ROLE_MODULE_MATRIX } from '@/data/generated/platform-figures'
import type { T } from '../types'

/** `#home-proof` — the credibility section, carried over from the homepage
 *  this page replaces and restyled onto the HUD skin. Every figure here is a
 *  real, checkable structural fact about the platform (the same three the
 *  permission registry itself reports, and the same four pillars `About.tsx`
 *  and `PlatformArchitecture.tsx` already publish), not a fabricated metric.
 *
 *  The three stat cells are asserted by `tests/public-pages.test.tsx` against
 *  `project-control/PERMISSION_REGISTRY.json`, so the role/module figure
 *  cannot silently drift from the registry that enforces it — and it is now
 *  derived from the matrix itself (`data/generated/platform-figures.ts`) rather than
 *  typed in, so there is nothing left to drift. The hero
 *  deliberately publishes no bare `13`/`6` of its own, so those assertions
 *  stay unambiguous. */
export function ProofHud({ t }: { t: T }) {
  const pillars: readonly { idx: string; title: string; body: string }[] = [
    {
      idx: 'I',
      title: t('One contract, both sides'),
      body: t('A shared package holds the Zod schemas, permission tables and business rules — one definition is the API type, the server guard and the form validator at once.'),
    },
    {
      idx: 'II',
      title: t('The tenant boundary'),
      body: t('PostgreSQL row-level security. Every row carries its organisation and branch, and the database decides who may read it — not a forgotten where clause.'),
    },
    {
      idx: 'III',
      title: t('ZATCA Phase 2, end to end'),
      body: t('UBL 2.1, TLV QR, a SHA-256 hash chain and an X.509 signature, cleared through Fatoora rather than filed after the fact.'),
    },
    {
      idx: 'IV',
      title: t('An audit row for every write'),
      body: t('Who changed what, when, from what, to what — for every write, and for every refusal too. Money moves as integer halalas, rounded once, at the total.'),
    },
  ]

  return (
    <section id="home-proof" aria-labelledby="home-proof-h">
      <div className="sec-head rise">
        <span className="tag">{t('Built on')}</span>
        <h2 id="home-proof-h">{t('Structure, not a slide')}</h2>
        <p>
          {t('What holds the platform up — the same facts a technical buyer would ask for, shown rather than asserted.')}
        </p>
      </div>

      <div className="stats rise">
        <div>
          <div className="k">{t('Functional domains, one tenancy')}</div>
          <div className="v" dir="ltr">
            13
          </div>
        </div>
        <div>
          <div className="k">{t('Roles and permission modules')}</div>
          <div className="v" dir="ltr">
            {ROLE_MODULE_MATRIX}
          </div>
        </div>
        <div>
          <div className="k">{t('Separation-of-duty pairs, enforced server-side')}</div>
          <div className="v" dir="ltr">
            6
          </div>
        </div>
      </div>

      <div className="cards wide hud-pillars">
        {pillars.map((pillar) => (
          <article className="panel card rise" key={pillar.idx}>
            <i className="corner tl" aria-hidden="true" />
            <i className="corner br" aria-hidden="true" />
            <div className="idx">
              <b dir="ltr">{pillar.idx}</b>
              <span>{t('STRUCTURE')}</span>
            </div>
            <h3>{pillar.title}</h3>
            <p>{pillar.body}</p>
          </article>
        ))}
      </div>

      <blockquote className="hud-quote rise">
        {t('“The hard part was never the diagnosis. It was that six people wrote the same number into four systems and one of them was wrong by Thursday.”')}
        <footer>{t('Design note — the problem the platform was built to end')}</footer>
      </blockquote>
    </section>
  )
}
