import { Link } from 'react-router'
import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PlateTag } from '@/components/ui/PlateTag'
import { Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useEntity } from '@/data/useCollection'
import { useLastVisit } from '@/screens/crm/useLastVisit'
import { CLOSED_STAGES, CLOSED_STATUSES } from './shared'

interface VehicleLike {
  _id?: string
  plate?: string
  make?: string
  customerId?: string | null
}

interface JobLike {
  _id?: string
  id?: string
  cust?: string
  veh?: string
  stage?: string | null
  st?: string
}

/** Who the customer is and what of theirs is in the workshop. Vehicles are
 *  read by `customerId`, an exact link. A job card is shown when the record
 *  names it; otherwise open cards are found by the customer's name — the jobs
 *  collection carries no customer id — and labelled as a name match for the
 *  advisor to confirm. */
export function CustomerAside({
  customerId,
  customerName,
  jobCode,
}: {
  customerId: string | null
  customerName: string
  jobCode: string | null
}) {
  const { t } = usePreferences()
  const lastVisit = useLastVisit()
  const { can } = useSession()
  const customer = useEntity('customers', customerId ?? undefined)
  const name = customer.data?.name ?? customerName
  const vehicles = useCollection(
    'vehicles',
    { filter: { customerId: customerId ?? '' }, pageSize: 10 },
    { enabled: Boolean(customerId) && can('vehicles', 'v') },
  )
  const jobs = useCollection('jobs', { q: name, pageSize: 20 }, { enabled: !jobCode && Boolean(name) && can('jobcards', 'v') })
  const ownVehicles = ((vehicles.data ?? []) as readonly VehicleLike[]).filter((v) => !v.customerId || v.customerId === customerId)
  const openJobs = ((jobs.data ?? []) as readonly JobLike[]).filter(
    (j) => j.cust === name && !CLOSED_STAGES.has(j.stage ?? '') && !CLOSED_STATUSES.has(j.st ?? ''),
  )

  const phone = customer.data?.phone
  const jobLinks: { code: string; vehicle?: string }[] = jobCode
    ? [{ code: jobCode }]
    : openJobs.slice(0, 3).flatMap((job) => (job.id ? [{ code: job.id, vehicle: job.veh }] : []))

  return (
    <Card padded dense className="flex flex-col gap-3">
      <Bilingual en="Context" as="h2" inline className="m-0 text-base font-bold text-heading" />
      {customerId ? (
        customer.isLoading ? (
          <Loading inline label="Loading…" />
        ) : (
          <div className="flex flex-wrap items-start justify-between gap-2">
            <Link
              to={`/customer-detail?name=${encodeURIComponent(name)}`}
              className="flex min-w-0 flex-col gap-0.5 text-body no-underline hover:underline"
            >
              <span className="truncate text-sm font-semibold text-heading">{name || '—'}</span>
              {phone ? (
                <span dir="ltr" className="self-start font-mono text-xs text-muted">
                  {phone}
                </span>
              ) : null}
            </Link>
            {phone ? (
              <a
                href={`tel:${phone.replace(/\s+/g, '')}`}
                className="inline-flex h-11 items-center gap-2 rounded border border-border bg-card px-4 text-sm font-semibold text-body no-underline hover:border-salis-blue focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
              >
                <Icon name="Phone" size={16} />
                {t('Call')}
              </a>
            ) : null}
          </div>
        )
      ) : (
        <p className="m-0 text-[13px] text-muted">{t('This record is not linked to a customer.')}</p>
      )}

      {/*  Inbox.dc.html writes one line here — «11 زيارة · رصيد 1,546.75 ·
           يفضّل واتساب» — so the advisor answers knowing who this is to the
           workshop. Two of its three facts have no source this screen's roles
           may read: a customer balance exists only as the aging report
           (`GET /accounting/reports/aging`), gated on `accounting:v`, which the
           call-centre agent, advisor and receptionist do not hold; and the
           preferred channel lives in the customer's own notification
           preferences, whose routes refuse staff outright (403) rather than
           hand one person the whole tenant's switches. The visit count is not
           a field anywhere. These two are on the customer row this card has
           already fetched, so they answer the same question at no cost. */}
      {customer.data ? (
        <p className="m-0 text-xs text-muted">
          {t('Last visit')}: {lastVisit(customer.data) ?? '—'} &middot; {t('Lifetime')}{' '}
          <span dir="ltr" className="font-mono">
            {customer.data.spent}
          </span>
        </p>
      ) : null}

      {jobLinks.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {jobLinks.map((job) => (
            <li key={job.code}>
              <Link
                to={`/job-card-detail?id=${encodeURIComponent(job.code)}`}
                className="flex flex-col gap-0.5 rounded-md bg-blue-tint px-3 py-2.5 text-body no-underline hover:brightness-[.96]"
              >
                <span dir="ltr" className="self-start font-mono text-[13px] font-semibold text-blue-ink">
                  {job.code}
                </span>
                {job.vehicle ? <span className="text-xs">{job.vehicle}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : jobs.isLoading ? (
        <Loading inline label="Loading…" />
      ) : (
        <p className="m-0 text-[13px] text-muted">{t('No open job card found for this customer.')}</p>
      )}
      {!jobCode && jobLinks.length > 0 ? (
        <p className="m-0 text-xs text-muted">{t('Matched by customer name — confirm before acting.')}</p>
      ) : null}

      {customerId ? (
        vehicles.isLoading ? null : vehicles.error ? (
          <p role="alert" className="m-0 text-[13px] text-orange-ink">{t('Could not load the vehicles.')}</p>
        ) : ownVehicles.length === 0 ? (
          <p className="m-0 text-[13px] text-muted">{t('No vehicle on file for this customer.')}</p>
        ) : (
          <ul aria-label={t('Vehicles')} className="m-0 flex list-none flex-col gap-2 p-0">
            {ownVehicles.map((vehicle) => (
              <li key={vehicle._id ?? vehicle.plate} className="flex flex-wrap items-center gap-2">
                {vehicle.plate ? <PlateTag plate={vehicle.plate} /> : null}
                <span className="text-[13px] text-body">{vehicle.make}</span>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </Card>
  )
}

