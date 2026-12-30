import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection } from '@/data/useCollection'
import type { InvoiceRow } from '@/data/repository'
import { InvoicePreview } from './DeliveryBilling'

/** One invoice on the card with its own lines. A failed read of the lines is
 *  said on the invoice it belongs to, never totalled as nothing. */
export function DeliveryInvoice({ invoice, ledgerNote }: { invoice: InvoiceRow; ledgerNote: boolean }) {
  const { t } = usePreferences()
  const lines = useCollection(
    'invoiceLines',
    { filter: { invoiceId: invoice._id ?? '' } },
    { enabled: Boolean(invoice._id) },
  )
  if (lines.isLoading) return <Loading label={t('Loading invoice...')} />
  if (lines.isError) {
    return (
      <ErrorState
        title={t('The invoice could not be loaded')}
        description={lines.error?.message}
        onRetry={() => void lines.refetch()}
      />
    )
  }
  return <InvoicePreview invoice={invoice} lines={lines.data ?? []} ledgerNote={ledgerNote} />
}
