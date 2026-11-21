// Design: project/partner-portals/PartnerInvite.Web.dc.html
import { Link } from 'react-router'
import { Input } from '@/components/ui/Input'
import { usePreferences } from '@/providers/PreferencesProvider'
import { OnboardingCard, FieldBlock, SummaryRow } from './parts'
import { fill } from './text-onboarding'

/** Invite acceptance for a partner-portal teammate: the board's demo is Saad,
 *  invited by Walid as a fleet "service requester". The card shows the role,
 *  scope and request-limit the invite grants before the accept CTA, which
 *  opens the fleet portal home. */
export function PartnerInvite() {
  const { t } = usePreferences()

  const heading = fill(t('Join the {org} team'), { org: t('Al Nukhba Car Rental') })
  const invitedBy = fill(t('{name} invited you as a "{role}" on the SALIS fleet portal'), {
    name: t('Walid Al-Anzi'),
    role: t('Service requester'),
  })

  return (
    <OnboardingCard>
      <h1 className="m-0 font-display text-2xl font-bold leading-8 text-heading">{heading}</h1>
      <span className="text-sm leading-6 text-muted">{invitedBy}</span>
      <FieldBlock id="invite-name" label={t('Name')}>
        <Input id="invite-name" size="lg" autoComplete="name" defaultValue={t('Saad Al-Dossari')} />
      </FieldBlock>
      <FieldBlock id="invite-email" label={t('Email')}>
        <Input id="invite-email" type="email" size="lg" autoComplete="email" defaultValue="saad@alnukhba.sa" dir="ltr" />
      </FieldBlock>
      <FieldBlock id="invite-password" label={t('New password')}>
        <Input id="invite-password" type="password" size="lg" autoComplete="new-password" dir="ltr" />
      </FieldBlock>
      <span className="flex flex-col">
        <SummaryRow label={t('Role')} value={t('Service requester')} />
        <SummaryRow label={t('Vehicles')} value={t('Riyadh branch · 9 vehicles')} />
        <SummaryRow label={t('Request limit')} value={t('Up to 1,500.00 without approval')} />
      </span>
      <span className="text-[13px] leading-6 text-muted">
        {t('Two-step verification is required after your first sign-in. The invitation is valid for 7 days.')}
      </span>
      <Link
        to="/fleet-partner"
        className="inline-flex h-13 items-center justify-center rounded-md bg-salis-orange px-6 text-[15px] font-semibold text-on-orange no-underline hover:brightness-[.96] hover:no-underline"
      >
        {t('Accept the invitation')}
      </Link>
      <span className="flex justify-center">
        <Link to="/partners/sign-in" className="text-[13px] font-semibold">
          {t('Not Saad?')}
        </Link>
      </span>
    </OnboardingCard>
  )
}
