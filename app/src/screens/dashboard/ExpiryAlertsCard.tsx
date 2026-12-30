import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { documentExpiryApi, type ExpiryAlertRow } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** Documents close to their expiry date — the list the daily job feeds.
 *
 *  **What it says.** Which document, whose it is, when it runs out and how
 *  many days are left. Nothing else: what an expired registration permits and
 *  what an inspection must be reissued against are questions this system has
 *  not been able to answer, so the card states the date and stops there. The
 *  urgency is a count of days, not a verdict.
 *
 *  **Where the rows come from.** The server's daily job raises them, once per
 *  lead time, and this card reads the list the server holds. It does not
 *  compute anything: the days left are the server's, so the card and the
 *  notification the job filed can never disagree.
 *
 *  The palette has no green. A date close enough to act on is **orange**;
 *  anything further out is **blue**, which is this product's colour for "all
 *  right", not a severity scale borrowed from somewhere else.
 */

/** The five documents, in the words the rest of the product uses. The same
 *  names the server, the driver's roster and the expiry engine use. */
const KIND_LABEL: Record<ExpiryAlertRow['kind'], string> = {
  registration: 'Registration',
  insurance: 'Insurance',
  periodic_inspection: 'Periodic Inspection',
  driving_licence: 'Driving Licence',
  iqama: 'Residence Permit',
  certificate: 'Certificate',
}

/** The days left, in the words a reader needs. Past the date, the card says
 *  so — it does not round a negative number down to zero and call it today. */
function daysLeftLabel(t: (key: string) => string, daysLeft: number): string {
  if (daysLeft < 0) return t('Expired')
  if (daysLeft === 0) return t('Expires Today')
  if (daysLeft === 1) return t('One Day Left')
  return `${daysLeft} ${t('Days Left')}`
}

export function ExpiryAlertsCard() {
  const { t } = usePreferences()
  const { can } = useSession()

  const alerts = useQuery({
    queryKey: ['document-expiries'],
    queryFn: () => documentExpiryApi!.listAlerts(),
    enabled: documentExpiryApi !== null && can('vehicles', 'v'),
  })

  if (documentExpiryApi === null) {
    return null
  }

  /* The role may not read the vehicles register, and so may not read the
   * alerts about its documents. The card says nothing rather than showing an
   * empty list that would read as "nothing is expiring". */
  if (!can('vehicles', 'v')) {
    return null
  }

  const rows = alerts.data?.rows ?? []
  const critical = alerts.data?.bySeverity.critical ?? 0

  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-heading">
          <Icon name="CalendarClock" size={16} />
          {t('Documents Close to Expiry')}
          {critical > 0 ? (
            <span className="rounded-full bg-tint-orange px-2 py-0.5 text-xs font-semibold text-salis-orange-ink">
              {critical}
            </span>
          ) : null}
        </h3>
        {/* The same alerts are filed in the inbox. A driver's is filed there
         *  without the name, the document or the date, because every role
         *  reads the inbox; those are on this card, for the roles the server
         *  gives them to. */}
        <Link
          to="/notifications"
          className="inline-flex items-center gap-1 font-action text-[13px] font-medium text-salis-blue no-underline hover:no-underline"
        >
          {t('View All')}
          <Icon name="ArrowUpRight" size={14} />
        </Link>
      </div>
      {alerts.isError ? (
        <p className="px-5 py-6 text-sm text-muted">{t('The list of documents could not be loaded.')}</p>
      ) : rows.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted">{t('No documents close to expiry')}</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.slice(0, 6).map((row) => {
            const daysLeft = daysUntil(row.expiryDate)
            const urgent = daysLeft <= 7
            return (
              <li key={row._id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-heading">{row.subjectLabel}</p>
                  <p className="truncate text-xs text-muted">
                    {t(KIND_LABEL[row.kind])} · {row.expiryDate}
                  </p>
                </div>
                <span className={urgent ? 'text-sm font-semibold text-salis-orange-ink' : 'text-sm text-muted'}>
                  {daysLeftLabel(t, daysLeft)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {alerts.data?.truncated ? (
        <p className="border-t border-border px-5 py-3 text-xs text-muted">
          {t('Showing the first alerts. There are more.')}
        </p>
      ) : null}
    </Card>
  )
}

/** The days left, from the expiry date and today. The server counts them in
 *  calendar days and in UTC; the card counts them the same way, so the two
 *  never disagree by a day across a timezone. */
function daysUntil(expiryDate: string): number {
  const expiry = Date.parse(`${expiryDate}T00:00:00Z`)
  const now = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(expiry) || Number.isNaN(now)) return 0
  return Math.round((expiry - now) / 86_400_000)
}
