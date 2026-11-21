import type { T } from '../types'

/** `#fleet` — branches on one tenancy: the 2030 study's branch map (its
 *  animated canvas scene redrawn as static SVG from the same fractional
 *  coordinates) and its dispatch log.
 *
 *  The log's clock is frozen at fixed sample values rather than re-timed on
 *  an interval: a stream that re-times itself reads as live telemetry, and
 *  there is no tenant behind this page. Both panels carry the sample-data
 *  disclosure. */

/** Twelve sample locations on the study's own fractional map coordinates,
 *  projected into a 620 × 420 viewBox. `attn` marks the three it draws in
 *  ember. */
const BRANCH_POINTS: readonly { x: number; y: number; attn: boolean }[] = [
  { x: 321, y: 190, attn: true },
  { x: 170, y: 238, attn: false },
  { x: 461, y: 156, attn: false },
  { x: 116, y: 88, attn: true },
  { x: 191, y: 177, attn: false },
  { x: 202, y: 320, attn: false },
  { x: 137, y: 109, attn: false },
  { x: 245, y: 129, attn: false },
  { x: 175, y: 136, attn: false },
  { x: 396, y: 299, attn: false },
  { x: 504, y: 75, attn: true },
  { x: 472, y: 184, attn: false },
]

/** Stock transfers drawn between branches — index pairs into BRANCH_POINTS. */
const TRANSFERS: readonly [number, number][] = [
  [0, 1],
  [0, 2],
  [0, 4],
  [0, 9],
  [2, 11],
  [3, 6],
  [0, 10],
]

function activity(t: T): readonly { time: string; text: string; detail: string; attn: boolean }[] {
  return [
    { time: '09:41:12', text: t('Job card opened'), detail: 'JC-4821', attn: false },
    { time: '09:39:58', text: t('Estimate sent for signature'), detail: 'RUH 1157', attn: false },
    { time: '09:37:04', text: t('Estimate approved by customer'), detail: 'SAR 2,679.50', attn: false },
    { time: '09:34:21', text: t('Parts issued to job'), detail: t('front pads ×4'), attn: false },
    { time: '09:31:47', text: t('ATTENTION — awaiting approval'), detail: 'PO 4471', attn: true },
    { time: '09:28:16', text: t('Quality check passed'), detail: 'JC-9930', attn: false },
    { time: '09:24:53', text: t('Invoice cleared by ZATCA'), detail: 'INV-2026-004182', attn: false },
    { time: '09:22:09', text: t('Payment recorded · Mada'), detail: 'SAR 2,679.50', attn: false },
    { time: '09:18:40', text: t('ATTENTION — below reorder point'), detail: t('18 SKUs'), attn: true },
    { time: '09:15:02', text: t('Branch transfer received'), detail: t('Jeddah → Riyadh'), attn: false },
    { time: '09:11:35', text: t('Vehicle delivered'), detail: 'RUH 1157', attn: false },
    { time: '09:07:18', text: t('Service reminder sent'), detail: t('WhatsApp · 42 customers'), attn: false },
  ]
}

export function NetworkHud({ t }: { t: T }) {
  const log = activity(t)

  return (
    <section id="fleet" aria-labelledby="fleet-h">
      <div className="sec-head rise">
        <span className="tag">{t('05 — Across the Kingdom')}</span>
        <h2 id="fleet-h">{t('Branches, on one tenancy')}</h2>
        <p>
          {t('One organisation, many branches, one set of books. Every row carries its organisation and its branch, and PostgreSQL row-level security — not application code — decides who may read it. Stock transfers between branches, a call centre answers for all of them, and a branch manager still sees only their own floor.')}
        </p>
      </div>

      <div className="fleet-wrap">
        <div className="panel map rise">
          <i className="corner tl" aria-hidden="true" />
          <i className="corner tr" aria-hidden="true" />
          <i className="corner bl" aria-hidden="true" />
          <i className="corner br" aria-hidden="true" />
          <svg
            viewBox="0 0 620 420"
            role="img"
            aria-label={t('Map of twelve sample branches across the Kingdom, with stock-transfer lines drawn between them.')}
          >
            {TRANSFERS.map(([a, b]) => (
              <path
                key={`${a}-${b}`}
                d={`M${BRANCH_POINTS[a].x} ${BRANCH_POINTS[a].y} Q ${(BRANCH_POINTS[a].x + BRANCH_POINTS[b].x) / 2} ${
                  Math.min(BRANCH_POINTS[a].y, BRANCH_POINTS[b].y) - 46
                } ${BRANCH_POINTS[b].x} ${BRANCH_POINTS[b].y}`}
                fill="none"
                stroke="var(--hair-strong)"
                strokeWidth="1"
              />
            ))}
            {BRANCH_POINTS.map((point) => (
              <g key={`${point.x}-${point.y}`}>
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={point.attn ? 16 : 11}
                  fill={point.attn ? 'rgba(249,115,22,.14)' : 'rgba(11,179,255,.12)'}
                />
                <circle cx={point.x} cy={point.y} r="4" fill={point.attn ? 'var(--ember)' : 'var(--cyan)'} />
              </g>
            ))}
          </svg>
          <div className="map-legend">
            <span>
              <b>◆</b> {t('BRANCH')}
            </span>
            <span>
              <b>—</b> {t('TRANSFER')}
            </span>
            <span>
              <b className="e">◆</b> {t('ATTENTION')}
            </span>
          </div>
        </div>

        <div className="panel log rise">
          <i className="corner tl" aria-hidden="true" />
          <i className="corner br" aria-hidden="true" />
          <h3>{t('Activity stream')}</h3>
          <ul>
            {log.map((entry) => (
              <li className={entry.attn ? 'e' : undefined} key={entry.time}>
                <time dir="ltr">{entry.time}</time>
                <span>
                  {entry.text} <b dir="ltr">{entry.detail}</b>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="fine-note rise">
        {t('SAMPLE DATA')} — {t('Sample tenant. No tenant data reaches this page.')}
      </p>
    </section>
  )
}
