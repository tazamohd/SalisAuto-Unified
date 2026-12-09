import type { T } from '../types'
import type { LedgerData } from '../landingData'

/** `#ledger` and `#roles` — the ZATCA Phase 2 invoice, and the approval
 *  ceiling table.
 *
 *  The invoice figures are the ones the homepage this page replaces already
 *  published (total `2,679.50`, a diagnostic line, labour, parts and VAT at
 *  15%) rather than the 2030 study's own larger invoice, so the site keeps
 *  telling one story about its sample invoice. The ceilings are the real
 *  configured ones — the same numbers `CommandDeck`'s `roles` command prints
 *  for all fourteen roles — shown for four of them, and still marked as a
 *  sample screen rather than a published price list. */
function ledgerData(t: T): LedgerData {
  return {
    total: '2,679.50',
    lines: [
      { label: t('Diagnostic read & inspection'), amount: '180.00' },
      { label: t('Labour — 2.4 h'), amount: '720.00' },
      { label: t('Front brake discs & pads'), amount: '1,430.00' },
      { label: t('VAT 15%'), amount: '349.50' },
    ],
  }
}

function guarantees(t: T): readonly { title: string; body: string; verdict: string; warn: boolean }[] {
  return [
    {
      title: t('Signed before the work'),
      body: t('The estimate is approved by SMS one-time code from the customer’s phone.'),
      verdict: t('Gate'),
      warn: false,
    },
    {
      title: t('One write, one journal'),
      body: t('The invoice posts its own entry. Nobody re-keys it into a second system.'),
      verdict: t('0 steps'),
      warn: false,
    },
    {
      title: t('Money in halalas'),
      body: t('Stored as integers, rounded once at the total, formatted only on screen.'),
      verdict: t('Exact'),
      warn: false,
    },
    {
      title: t('Kept for seven years'),
      body: t('Invoice, hash and signature retained and exportable, whole, at any time.'),
      verdict: t('7 yrs'),
      warn: true,
    },
  ]
}

function ceilings(t: T): readonly { role: string; scope: string; ceiling: string; none: boolean }[] {
  return [
    { role: t('Branch Manager'), scope: t('Purchase orders and expenses for one branch'), ceiling: '50,000', none: false },
    { role: t('Accountant'), scope: t('Payments, receipts and journal entries'), ceiling: '25,000', none: false },
    { role: t('Service Advisor'), scope: t('Estimates and additional work on a job card'), ceiling: '5,000', none: false },
    { role: t('Technician'), scope: t('Records findings and work done; approves no spend'), ceiling: t('Approves nothing'), none: true },
  ]
}

export function LedgerHud({ t }: { t: T }) {
  const ledger = ledgerData(t)

  return (
    <>
      <section id="ledger" aria-labelledby="ledger-h">
        <div className="sec-head rise">
          <span className="tag">{t('03 — The invoice')}</span>
          <h2 id="ledger-h">{t('ZATCA Phase 2, end to end')}</h2>
          <p>
            {t('Five steps, every invoice, no exceptions: UBL 2.1 XML, a TLV QR code carrying five tags, a SHA-256 hash chained to the invoice before it, an X.509 signature, and clearance through the Fatoora API — standard invoices cleared in real time, simplified ones reported. VAT is computed on the server at the ZATCA rate and never accepted from the browser. Tilt it.')}
          </p>
        </div>

        <div className="ledger-grid">
          <div className="holo-stage rise">
            <article className="holo tilt">
              <div className="hh">
                <b>SALIS AUTO</b>
                <span>
                  {t('ZATCA PHASE 2 · CLEARED')}
                  <br />
                  <span dir="ltr">INV-2026-004182</span>
                </span>
              </div>
              <div className="amt" dir="ltr">
                <em>SAR</em>
                <span>{ledger.total}</span>
              </div>
              <div className="lines">
                {ledger.lines.map((line) => (
                  <div key={line.label}>
                    <span>{line.label}</span>
                    <b dir="ltr">{line.amount}</b>
                  </div>
                ))}
              </div>
              <div className="seal">
                <div className="qr" aria-hidden="true" />
                <p>
                  {t('TLV QR · 5 tags')}
                  <br />
                  {t('Hash')} <span dir="ltr">7F2A·C41E·9B03</span>
                  <br />
                  {t('Signed X.509 · retained 7 years')}
                </p>
              </div>
            </article>
          </div>
          <div className="rise">
            <div className="dlist">
              {guarantees(t).map((row) => (
                <div key={row.title}>
                  <div>
                    <div className="t">{row.title}</div>
                    <div className="d">{row.body}</div>
                  </div>
                  <div className={row.warn ? 'v warn' : 'v'}>{row.verdict}</div>
                </div>
              ))}
            </div>
            <p className="fine-note">
              {t('SAMPLE DATA')} — {t('Illustrative invoice. Figures are examples, not customer data.')}
            </p>
          </div>
        </div>
      </section>

      <div className="rule" />

      <section id="roles" aria-labelledby="roles-h">
        <div className="sec-head rise">
          <span className="tag">{t('04 — Who may approve what')}</span>
          <h2 id="roles-h">{t('A ceiling no role can cross')}</h2>
          <p>
            {t('Fourteen roles across thirty-nine permission modules, and an approval ceiling in SAR on each one. The ceiling is checked on the server, against the role on the session — not hidden in the interface and hoped for. A role that may approve nothing is not a lesser role; it is a boundary.')}
          </p>
        </div>
        <div className="dlist rise">
          {ceilings(t).map((row) => (
            <div key={row.role}>
              <div>
                <div className="t">{row.role}</div>
                <div className="d">{row.scope}</div>
              </div>
              {row.none ? (
                <div className="v warn">{row.ceiling}</div>
              ) : (
                <div className="v" dir="ltr">
                  {row.ceiling} SAR
                </div>
              )}
            </div>
          ))}
        </div>
        <p className="fine-note rise">
          {t('SAMPLE DATA')} — {t('Four of the fourteen roles. Type')} <b translate="no">roles</b> {t('in the command deck below for all of them.')}
        </p>
      </section>
    </>
  )
}
