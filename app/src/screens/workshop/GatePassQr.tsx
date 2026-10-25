import { useEffect, useState } from 'react'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The gate pass code as a scannable QR image (MM-09).
 *
 *  The encoder is imported lazily so `qrcode` stays out of the entry chunk
 *  every first paint downloads. The QR carries only the pass code — the same
 *  string the guard can type — so the text beside it is a true fallback, not a
 *  second source of truth. Until the image is ready, or if encoding fails,
 *  nothing is drawn and the text code remains the way through the barrier. */
export function GatePassQr({ code, size = 160 }: { code: string; size?: number }) {
  const { t } = usePreferences()
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    setSrc(null)
    void import('qrcode')
      .then((qr) => qr.toDataURL(code, { errorCorrectionLevel: 'M', margin: 2, width: size * 2 }))
      .then((url) => {
        if (current) setSrc(url)
      })
      .catch(() => {
        if (current) setSrc(null)
      })
    return () => {
      current = false
    }
  }, [code, size])

  if (!src) return null
  return (
    <img
      src={src}
      alt={t('Gate pass QR code')}
      width={size}
      height={size}
      className="flex-shrink-0 rounded border border-border"
    />
  )
}
