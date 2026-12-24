import { usePreferences } from '@/providers/PreferencesProvider'
import type { OnBehalfMethod, SignatureChannel } from '@/lib/customerSigning'

/** The signature columns the estimate row carries. `staff_on_behalf` fills the
 *  last three; every other channel leaves them null. */
export interface SignatureFields {
  customerSignedAt?: string | null
  customerSignatureChannel?: SignatureChannel | string | null
  customerSignedByUserId?: string | null
  customerSignedByName?: string | null
  customerSignatureNote?: string | null
  customerSignatureMethod?: OnBehalfMethod | string | null
}

/** How a signature was given, as the sentence a reader sees. A code delivered
 *  by WhatsApp or email is still a one-time code. An unknown channel reads as
 *  a plain signature rather than a guess. */
export function signatureChannelText(channel: string | null | undefined): string {
  switch (channel) {
    case 'sms':
    case 'whatsapp':
    case 'email':
      return 'Signed by one-time code'
    case 'passkey':
      return 'Signed with a passkey'
    case 'pin':
      return 'Signed with a PIN'
    case 'staff_on_behalf':
      return "Signed by a staff member on the customer's behalf"
    default:
      return 'Signed'
  }
}

const METHOD_TEXT: Record<string, string> = {
  in_person: 'In person',
  phone: 'By phone',
  written: 'In writing',
  other: 'Another way',
}

/** The channel of a recorded signature and, for one a staff member recorded,
 *  the way the customer agreed and the note. Renders nothing for an unsigned
 *  estimate. */
export function SignatureRecord({ estimate, className }: { estimate: SignatureFields; className?: string }) {
  const { t } = usePreferences()
  if (!estimate.customerSignedAt) return null
  const onBehalf = estimate.customerSignatureChannel === 'staff_on_behalf'
  const method = estimate.customerSignatureMethod ? METHOD_TEXT[estimate.customerSignatureMethod] : undefined
  return (
    <div className={className ?? 'flex flex-col gap-1 text-sm'}>
      <p className="m-0 font-semibold text-heading">{t(signatureChannelText(estimate.customerSignatureChannel))}</p>
      {onBehalf && estimate.customerSignedByName ? (
        <p className="m-0 text-muted">
          {t('Recorded by')}: {estimate.customerSignedByName}
        </p>
      ) : null}
      {onBehalf && method ? (
        <p className="m-0 text-muted">
          {t('How the customer agreed')}: {t(method)}
        </p>
      ) : null}
      {onBehalf && estimate.customerSignatureNote ? (
        <p className="m-0 text-body">
          <span className="font-semibold">{t('Note')}: </span>
          {estimate.customerSignatureNote}
        </p>
      ) : null}
    </div>
  )
}
