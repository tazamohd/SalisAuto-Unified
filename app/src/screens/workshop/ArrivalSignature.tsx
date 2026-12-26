import { useEffect } from 'react'
import { BiLabel } from '@/components/ui/BiLabel'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { SignaturePad } from '@/components/ui/SignaturePad'
import { ErrorState, Loading } from '@/components/ui/States'
import { useCollection } from '@/data/useCollection'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { ArrivalSignatureState } from './useArrivalSignature'

export const SIGNATURE_NAME_ID = 'arrival-signed-by'
export const SIGNATURE_PAD_ID = 'arrival-signature'

/** The customer signs for the condition the car is left in. */
export function ArrivalSignature({
  state,
  customerName,
  error,
  disabled,
}: {
  state: ArrivalSignatureState
  customerName: string
  /** Which part the last press found wanting. */
  error: 'path' | 'name' | null
  disabled: boolean
}) {
  const { t } = usePreferences()
  /* The drawing is on the pad and cannot be redrawn. When an error screen takes
   * the form's place the pad goes with it, and a signature nobody can see must
   * not be sent. */
  const { withdraw } = state
  useEffect(() => withdraw, [withdraw])
  return (
    <div role="group" aria-labelledby="arrival-signature-label" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <span id="arrival-signature-label" className="text-heading">
          <BiLabel label="Customer signature on arrival" inline className="flex-wrap" />
        </span>
        <span className="text-xs text-muted">
          {t('Optional. Fill in the condition, photos and damage first, show them to the customer, then have them sign.')}
        </span>
      </div>

      {/* Said where the pad has just gone blank, and announced: the person who
        * changed the odometer is not looking at the pad. */}
      <p role="status" className="m-0 flex items-start gap-1.5 text-xs font-semibold text-orange-ink empty:hidden">
        {state.withdrawn ? (
          <>
            <Icon name="AlertTriangle" size={14} className="flex-shrink-0" />
            {t('The signature was cleared because the page or the recorded condition changed. Ask the customer to sign again.')}
          </>
        ) : null}
      </p>

      <div>
        <SignaturePad
          id={SIGNATURE_PAD_ID}
          describedBy={error === 'path' ? `${SIGNATURE_PAD_ID}-error` : undefined}
          key={state.padKey}
          onChange={state.capture}
          hint={t('Sign here')}
          disabled={disabled}
          note={t('Signs for the condition of the car, not for a repair or a price.')}
        />
        {error === 'path' ? (
          <p id={`${SIGNATURE_PAD_ID}-error`} className="m-0 mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-orange-ink">
            <Icon name="AlertTriangle" size={14} className="flex-shrink-0" />
            {t('The signature is incomplete. Clear it and sign again.')}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={SIGNATURE_NAME_ID} className="text-sm font-semibold text-heading">
          {t('Signed by')}
        </label>
        <Input
          id={SIGNATURE_NAME_ID}
          value={state.name ?? customerName}
          onChange={(event) => state.setName(event.target.value)}
          maxLength={200}
          disabled={disabled}
          autoComplete="off"
          dir="auto"
          invalid={error === 'name'}
          aria-describedby={`${SIGNATURE_NAME_ID}-help`}
        />
        <span
          id={`${SIGNATURE_NAME_ID}-help`}
          className={error === 'name' ? 'text-xs font-semibold text-orange-ink' : 'text-xs text-muted'}
        >
          {t(error === 'name' ? 'Enter the name of the person who signed.' : 'Change it when someone else brought the car.')}
        </span>
      </div>
    </div>
  )
}

/** The box around a stored path, with room for the stroke. The path carries no
 *  size of its own: it is in the pixels of whatever pad it was drawn on. */
function pathBox(path: string): string {
  const numbers = (path.match(/\d+(?:\.\d+)?/g) ?? []).map(Number)
  const xs = numbers.filter((_, index) => index % 2 === 0)
  const ys = numbers.filter((_, index) => index % 2 === 1)
  const edge = (values: number[], pick: (a: number, b: number) => number) => values.reduce((a, b) => pick(a, b), values[0] ?? 0)
  const left = edge(xs, Math.min) - 4
  const top = edge(ys, Math.min) - 4
  return `${left} ${top} ${edge(xs, Math.max) + 4 - left} ${edge(ys, Math.max) + 4 - top}`
}

/** The signature stored with the check-in, read back from the server. */
export function RecordedArrivalSignature({ jobId }: { jobId: string }) {
  const { t, language } = usePreferences()
  const signoffs = useCollection('arrivalSignoffs', { filter: { jobCardId: jobId } }, { enabled: Boolean(jobId) })
  const signoff = signoffs.data?.[0]

  let body
  if (signoffs.isLoading) body = <Loading inline label="Loading signature..." />
  else if (signoffs.isError) {
    body = (
      <ErrorState
        title={t('The signature could not be loaded')}
        description={signoffs.error?.message}
        onRetry={() => void signoffs.refetch()}
      />
    )
  } else if (!signoff) body = <span className="text-sm text-muted">{t('Nobody signed on arrival.')}</span>
  else {
    body = (
      <div className="flex flex-col gap-2 rounded-md border border-border bg-inset p-3">
        {signoff.svgPath ? (
          <svg
            role="img"
            aria-label={t('Customer signature on arrival')}
            viewBox={pathBox(signoff.svgPath)}
            className="h-24 w-full text-blue-ink"
          >
            <path
              d={signoff.svgPath}
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        ) : (
          <span className="text-sm text-muted">{t('The drawing was removed with the customer’s personal data.')}</span>
        )}
        <span className="flex flex-wrap justify-between gap-2 text-xs text-muted">
          <span dir="auto" className="font-semibold text-heading">{signoff.signedByName}</span>
          <span>{formatDate(signoff.agreedAt, language, DATE_TIME)}</span>
        </span>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-semibold text-heading">
        <BiLabel label="Customer signature on arrival" inline className="flex-wrap" />
      </span>
      {body}
    </div>
  )
}
