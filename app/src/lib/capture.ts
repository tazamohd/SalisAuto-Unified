import { isNative } from './native'

/** Camera capture and barcode scanning — native only, by design.
 *
 *  Two plugins back this: `@capacitor/camera` for walkaround and inspection
 *  photos, and `@capacitor/barcode-scanner` (Ionic's own, SPM-compatible on
 *  iOS) for part barcodes and VIN labels. Neither is used in a browser. The web
 *  has better fallbacks than a plugin's web shim could give it: a file input
 *  with `capture="environment"` opens the phone's camera directly, and a typed
 *  part number or VIN goes through exactly the same lookup and validation a
 *  scanned one does. See `components/ui/CameraCapture.tsx` for both halves.
 *
 *  Both plugins are **imported lazily**. The barcode scanner's definitions pull
 *  in `html5-qrcode` at module load, which would land in the entry chunk that
 *  every first paint downloads if it were imported statically here.
 *
 *  Unlike `native.ts`, failures are not swallowed: a photo the technician took
 *  and the app lost is exactly the kind of thing that must be said out loud.
 *  Cancelling is not a failure, though, and resolves to `null`.
 */

export type CameraAccess = 'granted' | 'prompt' | 'denied'

/** True where the plugins are the path taken. Everywhere else the caller uses
 *  its web fallback. */
export const nativeCaptureAvailable = (): boolean => isNative()

/** Both plugins report a user cancel as a rejection with a `…-0006` code and a
 *  "cancelled"/"canceled" message. That is the user changing their mind, and
 *  the caller should do nothing at all. */
function isCancel(error: unknown): boolean {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown }
  return (
    (typeof code === 'string' && /-0006$/.test(code)) ||
    (typeof message === 'string' && /cancel/i.test(message))
  )
}

/** The camera permission as the OS holds it. `'limited'` is an iOS photo-library
 *  state and never applies to the camera, but is folded into granted rather
 *  than trusted not to appear. */
export async function cameraAccess(): Promise<CameraAccess> {
  const { Camera } = await import('@capacitor/camera')
  const { camera } = await Camera.checkPermissions()
  if (camera === 'granted' || camera === 'limited') return 'granted'
  if (camera === 'denied') return 'denied'
  return 'prompt'
}

/** Shows the system camera prompt. Called only after the app's own rationale
 *  has been shown and accepted — a first request is the only one the user
 *  sees; after a refusal the OS answers on their behalf. */
export async function requestCameraAccess(): Promise<CameraAccess> {
  const { Camera } = await import('@capacitor/camera')
  const { camera } = await Camera.requestPermissions({ permissions: ['camera'] })
  if (camera === 'granted' || camera === 'limited') return 'granted'
  return camera === 'denied' ? 'denied' : 'prompt'
}

/** Takes one photo with the rear camera and returns it as a `File`, ready for
 *  the same multipart upload a file input would feed. `null` when the user
 *  cancelled. JPEG, long edge capped at 2048px: legible for a scratch or a
 *  tyre's tread and a fraction of the size of a full sensor frame over a
 *  workshop's mobile connection. */
export async function takePhoto(): Promise<File | null> {
  const { Camera, CameraDirection, EncodingType } = await import('@capacitor/camera')
  let result
  try {
    result = await Camera.takePhoto({
      quality: 80,
      targetWidth: 2048,
      targetHeight: 2048,
      correctOrientation: true,
      encodingType: EncodingType.JPEG,
      saveToGallery: false,
      cameraDirection: CameraDirection.Rear,
      editable: 'no',
    })
  } catch (error) {
    if (isCancel(error)) return null
    throw error
  }
  if (!result.webPath) throw new Error('The camera returned no photo.')
  const blob = await (await fetch(result.webPath)).blob()
  return new File([blob], `photo-${Date.now()}.jpg`, { type: blob.type || 'image/jpeg' })
}

/** Scans one barcode and returns its raw text, or `null` when the user
 *  cancelled. Every symbology is accepted: part labels here are EAN, UPC and
 *  Code 128 depending on the supplier, and VIN labels are Code 39, Data Matrix
 *  or QR depending on the manufacturer. What the text *means* is the caller's
 *  to check — a VIN through `lib/vin.ts`, a part against the catalogue. */
export async function scanCode(labels: { instructions: string; cancel: string }): Promise<string | null> {
  const { CapacitorBarcodeScanner, CapacitorBarcodeScannerTypeHintALLOption } = await import(
    '@capacitor/barcode-scanner'
  )
  try {
    const { ScanResult } = await CapacitorBarcodeScanner.scanBarcode({
      hint: CapacitorBarcodeScannerTypeHintALLOption.ALL,
      scanInstructions: labels.instructions,
      cancelButtonAccessibilityLabel: labels.cancel,
    })
    const text = ScanResult?.trim()
    return text ? text : null
  } catch (error) {
    if (isCancel(error)) return null
    throw error
  }
}
