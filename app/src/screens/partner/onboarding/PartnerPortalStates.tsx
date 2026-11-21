// Design: project/partner-portals/PTStates.Web.dc.html
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'

/** One card of the reference board: an empty/permission state draws dashed on
 *  the page tint; a failure draws on the orange tint (never red — the palette
 *  has none). */
interface StateCard {
  title: string
  body: string
  action: string
  warn?: boolean
}

interface StateSection {
  heading: string
  cards: StateCard[]
}

/** The board's copy, every string a literal through `t` so the
 *  Arabic-completeness gate sees each one. */
function useStateBoard(): StateSection[] {
  const { t } = usePreferences()
  return [
    {
      heading: t('Insurance'),
      cards: [
        {
          title: t('No new claims'),
          body: t('Claims from network workshops appear here the moment they are submitted, ordered by deadline.'),
          action: t('Invite a workshop to the network'),
        },
        {
          title: t('Could not fetch the Najm report'),
          body: t('The service is not responding right now. The claim is saved and we retry every 5 minutes.'),
          action: t('Retry'),
          warn: true,
        },
        {
          title: t('Above your approval limit'),
          body: t('Claims above 10,000 need the claims manager. We sent it to them.'),
          action: t('View the claim'),
        },
      ],
    },
    {
      heading: t('Fleet'),
      cards: [
        {
          title: t('No vehicles yet'),
          body: t('Add your vehicles by plate number or upload an Excel file for the whole fleet.'),
          action: t('Add vehicles'),
        },
        {
          title: t('The workshop declined the appointment'),
          body: t('No bay is available on Sunday. The workshop suggested Monday 9 AM.'),
          action: t('Accept the alternative appointment'),
          warn: true,
        },
        {
          title: t('No approval permission'),
          body: t('Your role is "service requester". Approvals above 1,500 go to the fleet manager.'),
          action: t('Request approval'),
        },
      ],
    },
    {
      heading: t('Supplier'),
      cards: [
        {
          title: t('No parts requests right now'),
          body: t('Upload your catalogue to receive more requests. Workshops order by VIN.'),
          action: t('Upload the catalogue'),
        },
        {
          title: t('Catalogue upload failed'),
          body: t('38 rows have no part number. Fix them or skip them.'),
          action: t('View the errors'),
          warn: true,
        },
        {
          title: t('The quote window closed'),
          body: t('The request closed after 30 minutes and the workshop chose another supplier.'),
          action: t('Other requests'),
        },
      ],
    },
    {
      heading: t('Shared'),
      cards: [
        {
          title: t('You are offline'),
          body: t('We save photos and decisions on the device and send them when the connection returns.'),
          action: t('Reconnect'),
        },
        {
          title: t('Account under review'),
          body: t('We are reviewing your establishment documents. You can browse; submitting opens after activation.'),
          action: t('Request status'),
        },
        {
          title: t('Session expired'),
          body: t('Sign in again with two-step verification.'),
          action: t('Sign In'),
        },
        {
          title: t('Account suspended'),
          body: t("Suspended for an overdue subscription or at your account admin's request. Contact SALIS support."),
          action: t('Contact support'),
          warn: true,
        },
      ],
    },
  ]
}

/** The states reference board for the partner portals: the empty, error,
 *  connectivity and permission states of the insurer, fleet and supplier
 *  surfaces, grouped as the design groups them. The actions acknowledge with
 *  a toast — this gallery documents the states rather than running them. */
export function PartnerPortalStates() {
  const { t } = usePreferences()
  const toast = useToast()
  const sections = useStateBoard()

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t('Partner portal states')}
        subtitle={t(
          'Empty, error, connectivity and permission states for the insurer, fleet and supplier portals · implementation reference'
        )}
      />
      {sections.map((section) => (
        <section
          key={section.heading}
          className="flex flex-col gap-2.5 rounded-xl border border-border bg-card px-5 py-4"
        >
          <h2 className="m-0 text-base font-bold text-heading">{section.heading}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {section.cards.map((card) => (
              <div
                key={card.title}
                className={cn(
                  'flex min-h-[170px] flex-col items-center justify-center gap-2 rounded-xl p-5 text-center',
                  card.warn
                    ? 'border border-orange-tint-border bg-orange-tint'
                    : 'border border-dashed border-border-strong bg-inset',
                )}
              >
                <span className="text-[15px] font-bold text-heading">{card.title}</span>
                <span className="max-w-[320px] text-[13px] leading-6 text-muted">{card.body}</span>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => toast.show({ title: t('Noted'), description: card.action })}
                >
                  {card.action}
                </Button>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
