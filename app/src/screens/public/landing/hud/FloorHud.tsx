import type { T } from '../types'

/** `#lattice` and `#core` — the workshop floor as the product shows it, and
 *  the inspection that prices the estimate. Both are the 2030 study's own
 *  sections, kept because they illustrate real product screens; both carry
 *  the sample-data disclosure the honest public copy already uses, so neither
 *  reads as live telemetry.
 *
 *  Stripped from the study: the diagnostic orb's fabricated
 *  "98.6% inspection points cleared" headline figure. The orb now carries the
 *  one real number it can — the two stages of the six that are gates the
 *  server holds. Bay states, vehicles and ETAs stay as the study's labelled
 *  sample board: they are a picture of a screen, not a published metric. */
interface BayRow {
  readonly id: string
  readonly job: string
  readonly vehicle: string
  readonly state: string
  readonly eta: string
  readonly labour: string
  readonly alert: boolean
}

function bays(t: T): readonly BayRow[] {
  return [
    { id: 'BAY 01', job: t('Periodic service · 20,000 km'), vehicle: 'RUH 4821 · Toyota Camry', state: t('IN REPAIR'), eta: '45', labour: '2.5', alert: false },
    { id: 'BAY 02', job: t('Front pads and discs'), vehicle: 'RUH 1157 · Hyundai Sonata', state: t('QUALITY CHECK'), eta: '25', labour: '1.8', alert: false },
    { id: 'BAY 03', job: t('A/C diagnosis · weak cooling'), vehicle: 'JED 9930 · Nissan Patrol', state: t('INSPECTION'), eta: '70', labour: '1.2', alert: false },
    { id: 'BAY 04', job: t('Timing belt and water pump'), vehicle: 'DMM 2204 · Kia Sportage', state: t('PARTS ON ORDER'), eta: '180', labour: '5.4', alert: true },
    { id: 'BAY 05', job: t('Battery and alternator test'), vehicle: 'RUH 0071 · Toyota Hilux', state: t('AWAITING SIGNATURE'), eta: '35', labour: '0.9', alert: false },
    { id: 'BAY 06', job: t('Coolant flush · desert package'), vehicle: 'RUH 6612 · Ford Explorer', state: t('IN REPAIR'), eta: '60', labour: '2.1', alert: false },
    { id: 'BAY 07', job: t('Suspension arm, front left'), vehicle: 'JED 3390 · Lexus LX', state: t('READY FOR DELIVERY'), eta: '20', labour: '3.6', alert: false },
    { id: 'BAY 08', job: t('Four-wheel alignment'), vehicle: 'DMM 8115 · Chevrolet Tahoe', state: t('QUALITY CHECK'), eta: '30', labour: '1.4', alert: false },
    { id: 'BAY 09', job: t('Walk-in · fault not yet named'), vehicle: `RUH 5540 · ${t('Not on file')}`, state: t('CHECK-IN'), eta: '15', labour: '0.5', alert: true },
  ]
}

function findings(t: T): readonly { title: string; body: string; severity: string; warn: boolean }[] {
  return [
    { title: t('Front brake pads'), body: t('Lining down to 3 mm, both sides. Photographed on the card.'), severity: t('Now'), warn: true },
    { title: t('Battery under load'), body: t('Cranking voltage dips to 9.6 V. Replacement quoted on the estimate.'), severity: t('Now'), warn: true },
    { title: t('Engine oil and filter'), body: t('Service due at 20,000 km; the odometer reads 19,410.'), severity: t('Due'), warn: false },
    { title: t('Tyre tread, rear axle'), body: t('4 mm both sides. Logged, and quoted for the next visit.'), severity: t('Watch'), warn: false },
    { title: t('A/C refrigerant'), body: t('Vent temperature within range. No action, and it is recorded as such.'), severity: t('Pass'), warn: false },
  ]
}

export function FloorHud({ t }: { t: T }) {
  const bayRows = bays(t)
  const diag = findings(t)

  return (
    <>
      <section id="lattice" aria-labelledby="lattice-h">
        <div className="sec-head rise">
          <span className="tag">{t('01 — The floor')}</span>
          <h2 id="lattice-h">{t('Six stages, one job card')}</h2>
          <p>
            {t('Check-in, inspection, estimate, repair, quality check, delivery. The order is held by a server-side state machine, not by habit: a card that skips a stage is refused, and two of the six are gates — the customer signs the estimate before any work starts, and the technician who did the repair can never be the one who passes its quality check.')}
          </p>
        </div>
        <div className="bays">
          {bayRows.map((bay) => (
            <article className={bay.alert ? 'panel bay rise alert' : 'panel bay rise'} key={bay.id}>
              <i className="corner tl" aria-hidden="true" />
              <i className="corner br" aria-hidden="true" />
              <div className="id">
                <b dir="ltr">{bay.id}</b>
                <span>{t('Riyadh')}</span>
              </div>
              <h3>{bay.job}</h3>
              <div className="sub" dir="ltr">
                {bay.vehicle}
              </div>
              <div className="state">
                <i aria-hidden="true" />
                {bay.state}
              </div>
              <div className="foot">
                <span>
                  {t('ETA')}{' '}
                  <b dir="ltr">
                    {bay.eta} {t('min')}
                  </b>
                </span>
                <span>
                  {t('LABOUR')}{' '}
                  <b dir="ltr">
                    {bay.labour} {t('h')}
                  </b>
                </span>
              </div>
            </article>
          ))}
        </div>
        <p className="fine-note rise">
          {t('SAMPLE DATA')} — {t('Sample tenant. Nine illustrative bays, not customer data.')}
        </p>
      </section>

      <div className="rule" />

      <section id="core" aria-labelledby="core-h">
        <div className="sec-head rise">
          <span className="tag">{t('02 — Before the work starts')}</span>
          <h2 id="core-h">{t('Inspection, then an estimate')}</h2>
          <p>
            {t('A multi-point inspection writes findings against the vehicle, each with a severity and a photo. The findings become priced lines; the priced lines become an estimate; the estimate goes to the customer’s phone and comes back signed with an SMS one-time code. Nothing is dismantled on a verbal yes.')}
          </p>
        </div>

        <div className="core-grid">
          <div className="orb rise">
            <svg viewBox="0 0 400 400" aria-hidden="true" focusable="false">
              <circle cx="200" cy="200" r="188" fill="none" stroke="var(--hair)" />
              <circle
                cx="200"
                cy="200"
                r="188"
                fill="none"
                stroke="var(--cyan)"
                strokeWidth="1.5"
                strokeDasharray="6 10 40 14 90 30"
                opacity=".7"
              />
              <circle cx="200" cy="12" r="4" fill="var(--cyan)" />
              <circle
                cx="200"
                cy="200"
                r="146"
                fill="none"
                stroke="var(--ember)"
                strokeWidth="2"
                strokeDasharray="30 16 8 12"
                opacity=".6"
              />
              <circle cx="346" cy="200" r="3.5" fill="var(--ember)" />
              <circle cx="200" cy="200" r="108" fill="none" stroke="var(--hair-strong)" strokeWidth="1" strokeDasharray="2 8" />
              <circle cx="200" cy="200" r="76" fill="none" stroke="var(--blue)" strokeWidth="1" opacity=".7" />
              <circle cx="200" cy="200" r="58" fill="rgba(11,179,255,.06)" stroke="var(--hair-strong)" />
              <g stroke="var(--hair-strong)" strokeWidth="1">
                <line x1="200" y1="24" x2="200" y2="70" />
                <line x1="200" y1="330" x2="200" y2="376" />
                <line x1="24" y1="200" x2="70" y2="200" />
                <line x1="330" y1="200" x2="376" y2="200" />
              </g>
            </svg>
            <div className="orb-centre">
              <div className="n" dir="ltr">
                2 / 6
              </div>
              <div className="l">{t('Stages that are gates the server holds')}</div>
            </div>
          </div>

          <div className="rise">
            <div className="dlist">
              {diag.map((finding) => (
                <div key={finding.title}>
                  <div>
                    <div className="t">{finding.title}</div>
                    <div className="d">{finding.body}</div>
                  </div>
                  <div className={finding.warn ? 'v warn' : 'v'}>{finding.severity}</div>
                </div>
              ))}
            </div>
            <p className="fine-note">
              {t('SAMPLE DATA')} —{' '}
              {t('Sample vehicle. Every finding carries a severity, a photograph and a line on the estimate. The card cannot move to repair until the customer has signed, and every change to it writes an audit row: who, when, from what, to what.')}
            </p>
          </div>
        </div>
      </section>
    </>
  )
}
