import { Link } from 'react-router'
import type { T } from '../types'
import { CornerBrackets } from '../../sections/CornerBrackets'

/** The homepage hero, on the "SALIS AUTO" HUD skin restored from the 2030
 *  design study (`landing.css`) — the study's own hero shape: a kicker, a
 *  two-weight headline, a lede, two real CTAs, the wireframe service-vehicle
 *  SVG, and a three-panel instrument rail beneath.
 *
 *  Two deliberate departures from the study, both on the product owner's
 *  instruction to strip the "2030" framing:
 *   - the headline is the live product line ("One number, entered once,
 *     carried everywhere.") rather than the study's `SALIS AUTO 2030`
 *     wordmark, and nothing on the page is dated to 2030;
 *   - the rail carries no invented telemetry. The study's rail published a
 *     bay-utilisation meter, a job-count and a median-turnaround figure, all
 *     fabricated; these three panels publish only things the server actually
 *     enforces — the six stages, the two gates, and what a write leaves
 *     behind. The one bare figure here is `6`, the number of stages.
 *
 *  `h1` lives here and nowhere else on the page. */
export function HeroHud({ t }: { t: T }) {
  const stages = [
    t('Check-in'),
    t('Inspection'),
    t('Estimate'),
    t('Repair'),
    t('Quality check'),
    t('Delivery'),
  ]

  const gates: readonly { title: string; body: string; verdict: string; warn: boolean }[] = [
    {
      title: t('Estimate signed before the work'),
      body: t('Approved by SMS one-time code from the customer’s own phone.'),
      verdict: t('Gate'),
      warn: false,
    },
    {
      title: t('Quality check by another technician'),
      body: t('The technician who did the repair can never pass its own check.'),
      verdict: t('Gate'),
      warn: false,
    },
    {
      title: t('A card trying to skip a stage'),
      body: t('Refused by a server-side state machine, not held in order by habit.'),
      verdict: t('Refused'),
      warn: true,
    },
  ]

  return (
    <section id="hero" className="hero" aria-labelledby="home-hero-h">
      <div className="hero-grid">
        <div>
          <div className="hero-kicker rise">
            <span>◈ {t('SALIS AUTO · Workshop management, Saudi standard')}</span>
          </div>
          <h1 id="home-hero-h" className="rise">
            <span className="thin">{t('One number, entered once,')}</span>{' '}
            <span className="glow">{t('carried everywhere.')}</span>
          </h1>
          <p className="hero-lede rise">
            {t('SALIS AUTO runs the workshop from check-in to a ZATCA Phase 2 e-invoice — one job card, one audit trail, in Arabic and English on the same day. Thirteen domains, fourteen roles, one tenancy.')}{' '}
            <b>{t('Figures on the panels below are sample data.')}</b>
          </p>
          <div className="hero-actions rise">
            <Link className="btn" to="/public-portal/request-demo">
              {t('Request a Demo')}
            </Link>
            <a className="btn ghost" href="#home-proof">
              {t('See how it works')}
            </a>
          </div>
        </div>

        <div className="hero-stage rise">
          {/* The study's WebGL service vehicle, drawn once at rest from the
              same profile coordinates: a side section extruded across the
              width, with rungs between the two faces. Decorative only. */}
          <svg viewBox="0 0 520 300" aria-hidden="true" focusable="false">
            <polygon
              points="35.2,120.1 66.4,89.7 167.8,77.2 253.6,50.7 323.8,48.3 394.0,78.8 442.4,97.5 450.2,124.0 409.6,150.5 284.8,163.0 128.8,163.0 50.8,144.3"
              fill="none"
              stroke="var(--hair)"
              strokeWidth="1"
            />
            <polygon
              points="69.2,146.1 100.4,115.7 201.8,103.2 287.6,76.7 357.8,74.3 428.0,104.8 476.4,123.5 484.2,150.0 443.6,176.5 318.8,189.0 162.8,189.0 84.8,170.3"
              fill="none"
              stroke="var(--cyan)"
              strokeWidth="1.3"
            />
            <g stroke="var(--hair-strong)" strokeWidth="1">
              <line x1="69.2" y1="146.1" x2="35.2" y2="120.1" />
              <line x1="201.8" y1="103.2" x2="167.8" y2="77.2" />
              <line x1="357.8" y1="74.3" x2="323.8" y2="48.3" />
              <line x1="476.4" y1="123.5" x2="442.4" y2="97.5" />
              <line x1="443.6" y1="176.5" x2="409.6" y2="150.5" />
              <line x1="162.8" y1="189.0" x2="128.8" y2="163.0" />
            </g>
            <ellipse cx="315" cy="103" rx="48" ry="23" fill="none" stroke="var(--blue)" strokeWidth="1" />
            <circle cx="139.4" cy="189" r="26" fill="none" stroke="var(--ember)" strokeWidth="1" opacity=".55" />
            <circle cx="396.8" cy="189" r="26" fill="none" stroke="var(--ember)" strokeWidth="1" opacity=".55" />
            <line x1="20" y1="222" x2="500" y2="222" stroke="var(--hair)" strokeWidth="1" strokeDasharray="4 10" />
          </svg>
          <p className="cap">
            {t('Service vehicle · wireframe study.')} <b>{t('Drawn in SVG on this page')}</b> —{' '}
            {t('decorative, and not a photograph of anything.')}
          </p>
        </div>
      </div>

      <div className="panel hero-rail rise">
        <div>
          <span className="tag">{t('The job card · six stages')}</span>
          <p className="cap">
            {t('Six stages in order, two of them gates the server will not let a card past.')}
          </p>
          <ol className="deck-stages">
            {stages.map((stage, i) => (
              <li key={stage}>
                <b dir="ltr">{String(i + 1).padStart(2, '0')}</b> {stage}
              </li>
            ))}
          </ol>
        </div>

        <div style={{ position: 'relative' }}>
          <CornerBrackets />
          <span className="tag">{t('What the server refuses')}</span>
          <div className="dlist-plain">
            {gates.map((gate) => (
              <div key={gate.title}>
                <div>
                  <div className="t">{gate.title}</div>
                  <div className="d">{gate.body}</div>
                </div>
                <div className={gate.warn ? 'v warn' : 'v'}>{gate.verdict}</div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <span className="tag">{t('What every write leaves behind')}</span>
          <ul className="deck-facts">
            <li>{t('An audit row: who changed what, when, from what, to what — and every refusal too.')}</li>
            <li>{t('Money as integer halalas, rounded once, at the total.')}</li>
            <li>{t('A tenant and a branch on the row itself, with PostgreSQL row-level security deciding who may read it.')}</li>
            <li>{t('Arabic and English as equals, right-to-left built in rather than bolted on.')}</li>
          </ul>
          <p className="fine-note">
            {t('NO TENANT DATA')}
            <br />
            {t('nothing on this page reads from a live tenant')}
          </p>
        </div>
      </div>
    </section>
  )
}
