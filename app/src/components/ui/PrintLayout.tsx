import { type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from './Button'
import { Icon } from './Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { organizationApi } from '@/data/repository'
import { ORG_TAX_PROFILE_KEY } from '@/screens/compliance/taxIdentity'

/** Reusable print-optimized wrapper for document views (invoices, estimates,
 *  job cards). Provides the issuing workshop's header, document title/number/
 *  date, print-ready CSS, and a footer naming SALIS AUTO as the software.
 *
 *  The document belongs to the workshop, not to SALIS AUTO: the header shows
 *  the organization's own name, CR and VAT numbers from `GET /organization`
 *  (the same row `POST /invoices/:id/issue` stamps onto the invoice). Where the
 *  row records none — or there is no API, as in the demo build — the header
 *  says "Not recorded" rather than printing a stand-in registration number.
 *
 *  The "Print" button calls `window.print()` and is hidden in print output.
 *  RTL is handled via the document `dir` attribute set by PreferencesProvider. */

export interface PrintLayoutProps {
  /** Document type label, e.g. "TAX INVOICE", "ESTIMATE". */
  documentTitle: string
  /** Document number, e.g. "INV-2026-0142". */
  documentNumber: string
  /** Document date string. */
  date?: string
  /** Optional status badge rendered beside the title. */
  status?: ReactNode
  /** Customer information block. */
  customerInfo?: ReactNode
  /** Vehicle information block. */
  vehicleInfo?: ReactNode
  /** Main body content — line items, totals, etc. */
  children: ReactNode
  /** Footer content — terms, signature lines, etc. */
  footer?: ReactNode
  /** QR code placeholder content. */
  qrCode?: ReactNode
  /** Additional header content (e.g. validity period). */
  headerExtra?: ReactNode
  /** Optional notice above the footer. */
  notice?: ReactNode
  /** The seller VAT number stamped onto an issued invoice. When given it wins
   *  over the organization's current number: an issued invoice is immutable,
   *  so it prints what it was issued with. */
  sellerVatNumber?: string | null
}

export function PrintLayout({
  documentTitle,
  documentNumber,
  date,
  status,
  customerInfo,
  vehicleInfo,
  children,
  footer,
  qrCode,
  headerExtra,
  notice,
  sellerVatNumber,
}: PrintLayoutProps) {
  const { t, rtl, language } = usePreferences()
  const profile = useQuery({
    queryKey: ORG_TAX_PROFILE_KEY,
    queryFn: () => organizationApi!.taxProfile(),
    enabled: organizationApi !== null,
  })
  const org = profile.data
  const sellerName = org ? (language === 'ar' && org.nameAr ? org.nameAr : org.name) : null
  const registration = (value: string | null | undefined) =>
    value ? (
      <span className="font-mono text-heading" dir="ltr">{value}</span>
    ) : (
      <span className="text-muted">{t('Not recorded')}</span>
    )

  return (
    <div className="print-layout mx-auto max-w-[850px] bg-white p-6 text-heading print:max-w-none print:p-0">
      {/* Print button — hidden when printing */}
      <div className="mb-6 flex items-center justify-between print:hidden">
        <Button variant="outline" size="md" onClick={() => window.history.back()}>
          <Icon name="ArrowLeft" size={15} className={rtl ? 'rotate-180' : ''} />
          {t('Back')}
        </Button>
        <Button size="md" onClick={() => window.print()}>
          <Icon name="Printer" size={15} />
          {t('Print')}
        </Button>
      </div>

      {/* Document container */}
      <div className="rounded-xl border border-border bg-white shadow-sm print:rounded-none print:border-0 print:shadow-none">
        {/* Issuing workshop */}
        <div className="border-b-2 border-salis-navy px-8 py-6 print:px-10 print:py-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              {sellerName ? (
                <h1 className="font-display text-xl font-black text-salis-navy">{sellerName}</h1>
              ) : (
                <h1 className="font-display text-xl font-black text-muted">{t('Workshop name not recorded')}</h1>
              )}
            </div>
            <dl className="grid grid-cols-[auto_auto] gap-x-2 gap-y-0.5 text-xs text-body">
              <dt>{t('CR No.')}:</dt>
              <dd>{registration(org?.crNumber)}</dd>
              <dt>{t('VAT No.')}:</dt>
              <dd>{registration(sellerVatNumber ?? org?.vatNumber)}</dd>
            </dl>
          </div>
        </div>

        {/* Document Title Band */}
        <div className="bg-salis-navy px-8 py-3 print:px-10">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold uppercase tracking-wide text-white">
              {documentTitle}
            </h2>
            <div className="flex items-center gap-4">
              {status}
              <span className="font-mono text-sm font-semibold text-white" dir="ltr">
                {documentNumber}
              </span>
            </div>
          </div>
        </div>

        {/* Date and meta row */}
        {(date || headerExtra) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-8 py-3 print:px-10">
            {date && (
              <p className="text-sm text-body">
                <span className="font-semibold text-heading">{t('Date')}:</span>{' '}
                <span dir="ltr" className="font-mono">{date}</span>
              </p>
            )}
            {headerExtra}
          </div>
        )}

        {/* Customer & Vehicle Info */}
        {(customerInfo || vehicleInfo) && (
          <div className="grid grid-cols-1 gap-4 border-b border-border px-8 py-5 sm:grid-cols-2 print:px-10">
            {customerInfo && (
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-salis-blue">
                  {t('Customer Information')}
                </h3>
                {customerInfo}
              </div>
            )}
            {vehicleInfo && (
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-salis-blue">
                  {t('Vehicle Information')}
                </h3>
                {vehicleInfo}
              </div>
            )}
          </div>
        )}

        {/* Main Content */}
        <div className="px-8 py-5 print:px-10">
          {children}
        </div>

        {/* Notice */}
        {notice && (
          <div className="mx-8 mb-4 rounded border border-salis-blue/20 bg-salis-blue/[.04] px-4 py-2.5 text-xs text-heading print:mx-10">
            {notice}
          </div>
        )}

        {/* QR Code */}
        {qrCode && (
          <div className="border-t border-border px-8 py-4 print:px-10">
            {qrCode}
          </div>
        )}

        {/* Footer */}
        {footer && (
          <div className="border-t border-border px-8 py-5 print:px-10">
            {footer}
          </div>
        )}

        {/* Page footer — the software that produced the document */}
        {/* Text, not the logo: the logo's minimum print size (30 mm, brand
            guidelines) would compete with the workshop's own header. */}
        <div className="border-t-2 border-salis-navy bg-inset px-8 py-3 text-center text-[10px] text-muted print:px-10">
          <span className="font-display font-bold tracking-wide text-salis-navy">{t('Issued with SALIS AUTO')}</span>
        </div>
      </div>
    </div>
  )
}

/** A labeled info row for the customer/vehicle blocks. */
export function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return (
    <p className="text-sm text-heading">
      <span className="text-muted">{label}:</span>{' '}
      <span className="font-medium">{value}</span>
    </p>
  )
}

/** Signature line with a label underneath. */
export function SignatureLine({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="h-px w-48 border-b border-dashed border-faint" />
      <p className="text-xs text-muted">{label}</p>
    </div>
  )
}
