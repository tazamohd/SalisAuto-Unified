import { useRecord, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

type Supplier = RowOf<'suppliers'>

/** What the Purchasing boards print under a supplier's name — contact, phone,
 *  e-mail, VAT number, address and payment terms — from the records that hold
 *  them, and nothing else.
 *
 *  Contact, phone and e-mail are the supplier row's own. The VAT number and
 *  the address are its partner's (finance F1-05, `GET /partners/:id`, readable
 *  on `procurement:v`): stored identifiers, typed by a person and checked by
 *  shape only — nothing here asks ZATCA or the commercial registry about them
 *  (G-05, G-06). The payment term is a `paymentTerms` row, accounting's, so it
 *  is read only for a role that holds `accounting:v`.
 *
 *  A line whose value is not recorded is left out rather than drawn empty. A
 *  partner or term that cannot be read is treated the same way: these lines
 *  sit beside the supplier's own fields, which still show, and the partner
 *  form one click away (`?supplier=<code>`) reports its own read failure. */
export function SupplierFacts({ supplier, className }: { supplier: Supplier; className?: string }) {
  const { t } = usePreferences()
  const contact = [supplier.contact, supplier.contactPhone].filter(Boolean)
  return (
    <dl className={className ?? 'm-0 flex flex-col gap-1 text-[13px] text-muted'}>
      {contact.length ? (
        <div className="flex flex-wrap gap-x-1">
          <dt>{t('Contact')}:</dt>
          <dd className="m-0 text-body">
            {supplier.contact ?? null}
            {supplier.contact && supplier.contactPhone ? ' · ' : null}
            {supplier.contactPhone ? (
              <span dir="ltr" className="font-mono">
                {supplier.contactPhone}
              </span>
            ) : null}
          </dd>
        </div>
      ) : null}
      {supplier.contactEmail ? (
        <div className="flex flex-wrap gap-x-1">
          <dt>{t('Email')}:</dt>
          <dd dir="ltr" className="m-0 break-all text-body">
            {supplier.contactEmail}
          </dd>
        </div>
      ) : null}
      {supplier.partnerId ? <PartnerFacts partnerId={supplier.partnerId} /> : null}
    </dl>
  )
}

/** Rendered only with a partner id: `useRecord` with no ref would read the
 *  first partner of the list, which is someone else's. */
function PartnerFacts({ partnerId }: { partnerId: string }) {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const partner = useRecord('partners', partnerId)
  const row = partner.data
  const seesTerms = can('accounting', 'v')
  if (!row) return null

  const district = rtl ? row.districtAr ?? row.district : row.district ?? row.districtAr
  const city = rtl ? row.cityAr ?? row.city : row.city ?? row.cityAr
  const address = [district, city].filter(Boolean).join('، ')

  return (
    <>
      {address ? (
        <div className="flex flex-wrap gap-x-1">
          <dt className="sr-only">{t('Address')}</dt>
          <dd className="m-0">{address}</dd>
        </div>
      ) : null}
      {row.vatNumber ? (
        <div className="flex flex-wrap gap-x-1">
          <dt>{t('VAT No.')}:</dt>
          <dd dir="ltr" className="m-0 font-mono text-body">
            {row.vatNumber}
          </dd>
        </div>
      ) : null}
      {seesTerms && row.supplierPaymentTermId ? <TermFact termId={row.supplierPaymentTermId} /> : null}
    </>
  )
}

/** The supplier's payment term by name. Mounted only with an id, for the same
 *  reason as `PartnerFacts`. */
function TermFact({ termId }: { termId: string }) {
  const { t, rtl } = usePreferences()
  const term = useRecord('paymentTerms', termId).data
  if (!term) return null
  return (
    <div className="flex flex-wrap gap-x-1">
      <dt>{t('Payment terms')}:</dt>
      <dd className="m-0 text-body">{rtl && term.nameAr ? term.nameAr : term.name}</dd>
    </div>
  )
}
