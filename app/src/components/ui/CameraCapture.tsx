import { useCallback, useRef, useState, type ReactNode } from 'react'
import { cameraAccess, nativeCaptureAvailable, requestCameraAccess, scanCode, takePhoto } from '@/lib/capture'
import { usePreferences } from '@/providers/PreferencesProvider'
import { cn } from '@/lib/cn'
import { Icon } from './Icon'
import { Loading } from './States'
import { useModal } from './Modal'
import { useToast } from './Toast'

/** Photo capture and barcode scanning, with the web fallback built in.
 *
 *  On a device the plugins in `lib/capture.ts` do the work, after the app has
 *  said — in the user's language — why it wants the camera. The OS shows its
 *  own prompt only once; after a refusal it answers for the user, so the first
 *  ask has to be one they understand.
 *
 *  In a browser nothing here touches a plugin. `PhotoCaptureButton` becomes a
 *  file input with `capture="environment"`, which opens the rear camera on a
 *  phone and a file picker on a desktop. `ScanButton` renders nothing: the
 *  field beside it is the fallback, and a typed code goes through the same
 *  lookup and validation a scanned one does. `e2e/native-capture.spec.ts`
 *  covers that browser path. */

export type CameraPurpose = 'photo' | 'scan'

/** Shown before the system prompt. English source strings, translated through
 *  `t` like every other string here; the Arabic is in `data/ar-supplement.ts`.
 *  The matching iOS system-prompt copy is `ios/App/App/{en,ar}.lproj/InfoPlist.strings`. */
export const CAMERA_RATIONALE: Record<CameraPurpose, string> = {
  photo:
    'SALIS AUTO uses the camera to photograph the vehicle, so its condition is on record with the job. Photos go only to this job card.',
  scan: 'SALIS AUTO uses the camera to read a barcode or VIN label, so you do not have to type it. Nothing is recorded or saved from the camera while scanning.',
}

/** Resolves `true` once the camera may be used — having explained why first
 *  when the OS has not been asked yet, and said how to turn it back on when it
 *  was refused. */
export function useCameraAccess(): (purpose: CameraPurpose) => Promise<boolean> {
  const { t } = usePreferences()
  const { confirm } = useModal()
  const toast = useToast()

  return useCallback(
    async (purpose) => {
      const refused = () =>
        toast.show({
          title: t('Camera access is off'),
          description: t('Turn on camera access for SALIS AUTO in your device settings, then try again.'),
          error: true,
        })

      let access = await cameraAccess()
      if (access === 'granted') return true
      if (access === 'denied') {
        refused()
        return false
      }
      const agreed = await confirm({
        title: 'Allow camera access',
        description: CAMERA_RATIONALE[purpose],
        icon: 'Camera',
        confirmLabel: 'Continue',
        cancelLabel: 'Not now',
      })
      if (!agreed) return false
      access = await requestCameraAccess()
      if (access !== 'granted') {
        refused()
        return false
      }
      return true
    },
    [confirm, t, toast]
  )
}

/** A button that yields one photo as a `File`. Native: the camera plugin.
 *  Browser: a file input that asks for the rear camera. Either way the caller
 *  receives the same `File` and uploads it the same way. */
export function PhotoCaptureButton({
  label,
  onFile,
  disabled,
  busy,
  title,
  className,
  children,
}: {
  /** English source string — the accessible name, translated at render. */
  label: string
  onFile: (file: File) => void | Promise<void>
  disabled?: boolean
  busy?: boolean
  title?: string
  className?: string
  children?: ReactNode
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const ensureAccess = useCameraAccess()
  const inputRef = useRef<HTMLInputElement>(null)
  const [capturing, setCapturing] = useState(false)
  const native = nativeCaptureAvailable()

  async function captureNative() {
    setCapturing(true)
    try {
      if (!(await ensureAccess('photo'))) return
      const file = await takePhoto()
      if (file) await onFile(file)
    } catch (cause) {
      toast.show({
        title: t('Could not take the photo'),
        description: cause instanceof Error ? cause.message : t('Something went wrong. Nothing was saved.'),
        error: true,
      })
    } finally {
      setCapturing(false)
    }
  }

  const working = busy || capturing
  return (
    <>
      {native ? null : (
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          aria-label={t(label)}
          // The button below is the control; this is its mechanism. Hidden
          // from assistive tech so the name is announced once, not twice.
          aria-hidden="true"
          className="sr-only"
          tabIndex={-1}
          disabled={disabled}
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void onFile(file)
          }}
        />
      )}
      <button
        type="button"
        disabled={disabled || working}
        onClick={() => (native ? void captureNative() : inputRef.current?.click())}
        aria-label={t(label)}
        title={title}
        className={cn(
          'flex h-11 min-w-11 flex-shrink-0 items-center justify-center gap-2 rounded-lg border border-dashed border-border px-3 text-muted transition-colors hover:border-salis-blue hover:text-salis-blue disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
      >
        {working ? <Loading inline /> : <Icon name="Camera" size={18} />}
        {children}
      </button>
    </>
  )
}

/** Scans one code into the field beside it. Renders nothing off native — the
 *  field itself is the fallback — so a browser never shows a control that
 *  cannot work. */
export function ScanButton({
  kind,
  onCode,
  disabled,
  className,
}: {
  kind: 'part' | 'vin'
  onCode: (code: string) => void
  disabled?: boolean
  className?: string
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const ensureAccess = useCameraAccess()
  const [scanning, setScanning] = useState(false)

  if (!nativeCaptureAvailable()) return null

  const label = kind === 'vin' ? t('Scan VIN barcode') : t('Scan part barcode')

  async function scan() {
    setScanning(true)
    try {
      if (!(await ensureAccess('scan'))) return
      const code = await scanCode({
        instructions:
          kind === 'vin'
            ? t('Point the camera at the VIN barcode on the door pillar or windscreen.')
            : t("Point the camera at the part's barcode."),
        cancel: t('Cancel'),
      })
      if (code) onCode(code)
    } catch (cause) {
      toast.show({
        title: t('Could not scan'),
        description: cause instanceof Error ? cause.message : t('Type the code instead.'),
        error: true,
      })
    } finally {
      setScanning(false)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void scan()}
      disabled={disabled || scanning}
      aria-label={label}
      title={label}
      className={cn(
        'flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border border-border text-salis-blue transition-colors hover:border-salis-blue disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
    >
      {scanning ? <Loading inline /> : <Icon name="ScanBarcode" size={18} />}
    </button>
  )
}
