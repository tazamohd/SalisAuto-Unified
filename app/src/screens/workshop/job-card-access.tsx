/** The job card's panels, and the reads behind them a role may not make.
 *
 *  A job card is assembled from several collections — the invoice and its
 *  lines, the estimate, the customer, the vehicle, the technician roster, the
 *  card's own work lines — and a role that may OPEN the card does not
 *  necessarily hold every grant behind it. The technician opens the card to
 *  work on it and holds no `invoices` grant at all.
 *
 *  Left alone, the panel whose read was refused showed one of two lies: a
 *  spinner that never resolved (the read was retried against a refusal that
 *  was never going to change), or an empty list that read as "this job has no
 *  parts". Both claim a fact about the job card that nobody established.
 *
 *  So a panel whose read this role may not make says **no access** instead.
 *  The client check only shapes what the screen shows — the server remains the
 *  boundary, and a refusal it sends is honoured the same way.
 */
import { PermissionDenied } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The server's refusals that mean "your role may not read this".
 *
 *  `forbidden` is what the collection router answers with when the role holds
 *  no grant for the collection's module; `unauthenticated` is the same
 *  refusal for a session the server no longer accepts. */
export function isAccessRefusal(error: unknown): boolean {
  const code = (error as { code?: string } | null | undefined)?.code
  return code === 'forbidden' || code === 'unauthenticated'
}

/** The panel's "no access" state — the shared one, in the panel's own shape. */
export function PanelNoAccess({ description }: { description?: string }) {
  const { t } = usePreferences()
  return <PermissionDenied description={description ?? t('Your role cannot read this part of the job card.')} />
}
