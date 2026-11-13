import { useEffect, useState } from 'react'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The invoice's ZATCA QR as a scannable image.
 *
 *  The payload is the server's: `invoices.qr_code`, the base64 TLV the issue
 *  route stored. This draws that string as a QR and nothing else — it never
 *  builds, signs or checks a payload, and it talks to no authority. Without a
 *  payload (a draft, or a fixture build) it draws nothing and the caller says
 *  why. The encoder is imported lazily, as `GatePassQr` does, so it stays out
 *  of the entry chunk. */
export function InvoiceQr({ payload, size = 128 }: { payload: string | null | undefined; size?: number }) {
  const { t } = usePreferences()
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    setSrc(null)
    if (!payload) return
    void import('qrcode')
      .then((qr) => qr.toDataURL(payload, { errorCorrectionLevel: 'M', margin: 2, width: size * 2 }))
      .then((url) => {
        if (current) setSrc(url)
      })
      .catch(() => {
        if (current) setSrc(null)
      })
    return () => {
      current = false
    }
  }, [payload, size])

  if (!src) return null
  return (
    <img
      src={src}
      alt={t('ZATCA E-Invoice QR Code')}
      width={size}
      height={size}
      className="flex-shrink-0 rounded border border-border bg-white"
    />
  )
}
