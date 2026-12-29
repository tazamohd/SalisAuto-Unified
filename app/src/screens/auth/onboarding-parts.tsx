import { useState } from 'react'
import { BRAND_IMAGE_MAX_BYTES, BRAND_IMAGE_MIME } from '@contract'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { Icon } from '@/components/ui/Icon'
import { adminRemainderApi, brandingApi, RepositoryError, type BrandProfileState } from '@/data/repository'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { EnglishPair } from './EnglishPair'

/** The board's four steps (`WorkshopSetup.dc.html`): business details, branch
 *  and bays (with the working week), team, ready. `en` is the dictionary key;
 *  `heading` and `sub` are the main column's title and the line under it. */
export const STEPS = [
  { key: 'business', en: 'Business details', heading: 'Business details', sub: 'Printed on your tax invoices', subEn: 'Printed on your tax invoices' },
  { key: 'branch', en: 'Branch and bays', heading: 'Branch and bays', sub: 'Used by the appointment calendar', subEn: 'Used by the appointment calendar' },
  { key: 'team', en: 'Team', heading: 'Invite your team', sub: 'Invite technicians and advisors', subEn: 'Invite technicians and advisors' },
  { key: 'ready', en: 'Ready', heading: 'Review and start', sub: 'Review the setup, then start', subEn: 'Review, then start' },
] as const
export type StepKey = (typeof STEPS)[number]['key']

/** A refused write, said in the reading language. The server's own sentence
 *  is English and sometimes carries a value, so it is never shown; the code
 *  and status it came with decide which catalogue key answers. */
export function saveFailureKey(error: unknown): string {
  if (error instanceof RepositoryError) {
    if (error.status === 0 || error.code === 'network') return 'The server could not be reached.'
    if (error.status === 403 || error.code === 'forbidden') return 'Your role cannot change this. Ask the workshop owner.'
    if (error.status === 409 || error.code === 'conflict' || error.code === 'version_conflict') {
      return 'This was changed somewhere else. Reload the page and try again.'
    }
    if (error.status === 503) return 'The server needs a provider that is not configured for this.'
    if (error.status === 400 || error.field) return 'The server refused one of the values. Check them and try again.'
  }
  return 'The change could not be saved. Try again.'
}

/** The stepper. Done steps are a blue disc with a check and can be revisited;
 *  the current one is orange with `aria-current="step"`; later ones are a
 *  numbered chip. Never told by colour alone — the check, the number and the
 *  label carry it too. Compact on a phone, on the navy header: a bar and the
 *  step's name. */
export function SetupStepper({ step, compact, onPick }: { step: number; compact: boolean; onPick: (index: number) => void }) {
  const { t } = usePreferences()
  return (
    <ol
      className={cn('m-0 flex list-none gap-1 p-0', compact ? 'flex-row' : 'flex-col')}
      aria-label={t('Workshop setup steps')}
    >
      {STEPS.map((item, index) => {
        const state = index < step ? 'done' : index === step ? 'current' : 'future'
        return (
          <li key={item.key} aria-current={state === 'current' ? 'step' : undefined} className={cn(compact && 'flex-1')}>
            <button
              type="button"
              disabled={state === 'future'}
              onClick={() => onPick(index)}
              aria-label={compact ? `${t('Step')} ${index + 1} ${t('of')} ${STEPS.length}: ${t(item.en)}` : undefined}
              className={cn(
                'flex w-full items-center rounded-lg border text-start font-ui disabled:cursor-default',
                compact ? 'min-h-11 flex-col items-stretch gap-1.5 border-transparent bg-transparent px-0 pb-1 pt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright' : 'min-h-14 gap-3 px-3 py-2',
                !compact && state === 'current' ? 'border-border bg-card text-heading' : 'border-transparent bg-transparent',
                !compact && state === 'done' && 'text-body',
                !compact && state === 'future' && 'text-muted'
              )}
            >
              {compact ? (
                <>
                  <span
                    aria-hidden
                    className={cn(
                      'h-1 w-full rounded-full',
                      state === 'done' && 'bg-salis-blue',
                      state === 'current' && 'bg-salis-orange',
                      state === 'future' && 'bg-navy-line'
                    )}
                  />
                  <span aria-hidden className={cn('text-[11px] font-semibold leading-4', state === 'current' ? 'text-on-navy' : 'text-on-navy-idle')}>
                    {t(item.en)}
                  </span>
                </>
              ) : (
                <>
                  <span
                    aria-hidden
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-sm font-semibold',
                      state === 'done' && 'bg-salis-blue text-white',
                      state === 'current' && 'bg-salis-orange text-on-orange',
                      state === 'future' && 'bg-chip text-muted'
                    )}
                  >
                    {state === 'done' ? <Icon name="Check" size={16} strokeWidth={3} /> : index + 1}
                  </span>
                  <span className="flex flex-col">
                    <span className="text-sm font-semibold">{t(item.en)}</span>
                    <EnglishPair text={item.en} className="text-end" />
                    <span className="sr-only">{`${t('Step')} ${index + 1} ${t('of')} ${STEPS.length}`}</span>
                  </span>
                </>
              )}
            </button>
          </li>
        )
      })}
    </ol>
  )
}

export const MIN_BAYS = 1
export const MAX_BAYS = 20

/** `min` is how many bays the workshop already has: this step adds bays and
 *  never removes one, so the count cannot go below it. Registration creates
 *  five starter bays, so a new workshop starts there.
 *
 *  The board's bay count: − and + around a left-to-right figure, with one
 *  chip per bay so the number reads as bays rather than a bare digit. */
export function BayStepper({
  value,
  min = 0,
  compact = false,
  onChange,
}: {
  value: number
  min?: number
  /** On a phone the count sits beside its label and the chips are left out. */
  compact?: boolean
  onChange: (next: number) => void
}) {
  const { t } = usePreferences()
  const button =
    'inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-card text-heading hover:bg-blue-tint disabled:cursor-not-allowed disabled:bg-chip disabled:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue'
  return (
    <div role="group" aria-labelledby="ob-bays-label" className="flex flex-col gap-2">
      <div className={cn('flex gap-2', compact ? 'items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-3' : 'flex-col')}>
        <span className="flex flex-col">
          <span id="ob-bays-label" className="text-sm font-semibold leading-5 text-heading">
            {t('Service Bays')}
          </span>
          <EnglishPair text="Service bays" className="text-end" />
        </span>
        <span className="flex items-center gap-3">
          <button type="button" className={button} aria-label={t('Fewer bays')} disabled={value <= Math.max(min, MIN_BAYS)} onClick={() => onChange(value - 1)}>
            <Icon name="Minus" size={18} aria-hidden />
          </button>
          <output id="ob-bays" aria-live="polite" dir="ltr" className="min-w-10 text-center font-mono text-xl font-semibold text-heading">
            {value}
          </output>
          <button type="button" className={button} aria-label={t('More bays')} disabled={value >= MAX_BAYS} onClick={() => onChange(value + 1)}>
            <Icon name="Plus" size={18} aria-hidden />
          </button>
        </span>
      </div>
      {compact ? null : (
        <span aria-hidden className="flex flex-wrap gap-1.5">
          {Array.from({ length: value }, (_, index) => (
            <span key={index} className="rounded-md bg-blue-tint px-2 py-1 text-xs font-semibold text-salis-blue-ink">
              {t('Bay')} <span dir="ltr">{index + 1}</span>
            </span>
          ))}
        </span>
      )}
      <span className="text-xs text-muted">{t('How many cars can be worked on at once.')}</span>
      {min >= MIN_BAYS ? (
        <span className="text-xs text-muted">
          {t('Bays already set up')}: <span dir="ltr">{min}</span>. {t('To take one out of use, block it from Service Bays.')}
        </span>
      ) : null}
    </div>
  )
}

/** A new brand profile carries the defaults the Brand identity screen starts
 *  from; only the names and the logo come from this wizard. */
function profileWithLogo(state: BrandProfileState, logoDocumentId: string, names: { ar: string; en: string }) {
  const p = state.profile
  if (p) {
    return {
      nameAr: p.nameAr, nameEn: p.nameEn, taglineAr: p.taglineAr, taglineEn: p.taglineEn,
      primaryColour: p.primaryColour, accentColour: p.accentColour, textColour: p.textColour,
      fontFamily: p.fontFamily, baseFontPt: p.baseFontPt, paper: p.paper, headerAlign: p.headerAlign,
      logoDocumentId, stampDocumentId: p.stampDocumentId, signatureDocumentId: p.signatureDocumentId,
      letterheadDocumentId: p.letterheadDocumentId, signatoryNameAr: p.signatoryNameAr, signatoryNameEn: p.signatoryNameEn,
      signatoryTitleAr: p.signatoryTitleAr, signatoryTitleEn: p.signatoryTitleEn,
      footerNoteAr: p.footerNoteAr, footerNoteEn: p.footerNoteEn,
      layouts: p.layouts, expectedVersion: p.version,
    }
  }
  return {
    nameAr: names.ar, nameEn: names.en, taglineAr: null, taglineEn: null,
    primaryColour: state.defaults.colours.primary, accentColour: state.defaults.colours.accent,
    textColour: state.defaults.colours.text, fontFamily: 'sans' as const, baseFontPt: 10, paper: 'a4' as const,
    headerAlign: 'start' as const, logoDocumentId, stampDocumentId: null, signatureDocumentId: null,
    letterheadDocumentId: null, signatoryNameAr: null, signatoryNameEn: null, signatoryTitleAr: null,
    signatoryTitleEn: null, footerNoteAr: null, footerNoteEn: null,
  }
}

type LogoState = { kind: 'idle' } | { kind: 'busy' } | { kind: 'saved'; name: string } | { kind: 'failed'; key: string }

/** The workshop logo, stored where invoices read it.
 *
 *  The file goes to `POST /documents/upload`, and the brand profile is then
 *  written with that document as its logo (`PUT /brand-profile`) — the same
 *  two calls the Brand identity screen makes, so the logo really appears on
 *  quotes and invoices. Both need a signed-in owner and the live server;
 *  without them the region says it is not available rather than offering a
 *  picker that keeps a file name and stores nothing. */
export function LogoPicker({ enabled, names }: { enabled: boolean; names: { ar: string; en: string } }) {
  const { t } = usePreferences()
  const [state, setState] = useState<LogoState>({ kind: 'idle' })

  if (!enabled || !brandingApi || !adminRemainderApi) {
    return (
      <NotAvailable
        title="Workshop logo"
        reason="The logo is stored with your workshop's documents, which needs a signed-in owner and the live server. You can add it later from Brand identity."
      />
    )
  }
  const branding = brandingApi
  const documents = adminRemainderApi

  async function pick(file: File | undefined) {
    if (!file) return
    if (!BRAND_IMAGE_MIME.includes(file.type)) return setState({ kind: 'failed', key: 'Use a PNG, JPEG or WebP image.' })
    if (file.size > BRAND_IMAGE_MAX_BYTES) return setState({ kind: 'failed', key: 'The image may not exceed 1 MB.' })
    setState({ kind: 'busy' })
    try {
      const current = await branding.state()
      const ar = names.ar.trim() || names.en.trim()
      const en = names.en.trim() || names.ar.trim()
      if (!current.profile && !ar) return setState({ kind: 'failed', key: 'Enter the trade name first, then add the logo.' })
      const row = await documents.uploadDocument(file, { title: 'Workshop logo', category: 'other' })
      const id = (row as { _id?: string })._id
      if (!id) return setState({ kind: 'failed', key: 'The change could not be saved. Try again.' })
      await branding.saveProfile(profileWithLogo(current, id, { ar, en }))
      setState({ kind: 'saved', name: file.name })
    } catch (error) {
      setState({ kind: 'failed', key: saveFailureKey(error) })
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="ob-logo" className="text-sm font-semibold leading-5 text-heading">
        {t('Workshop logo')}
      </label>
      <EnglishPair text="Logo (optional) — shown on invoices" className="text-end" />
      <span className="flex flex-wrap items-center gap-3">
        <span className="relative inline-flex h-11 items-center gap-2 rounded-lg border border-dashed border-border bg-card px-4 text-sm font-semibold text-salis-blue-ink focus-within:ring-2 focus-within:ring-salis-blue">
          <Icon name="Upload" size={16} aria-hidden />
          {t('Upload an image')}
          <input
            id="ob-logo"
            type="file"
            accept={BRAND_IMAGE_MIME.join(',')}
            disabled={state.kind === 'busy'}
            onChange={(e) => {
              void pick(e.target.files?.[0])
              e.target.value = ''
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </span>
        <span role="status" className={cn('text-[13px]', state.kind === 'failed' ? 'text-orange-ink' : 'text-muted')}>
          {state.kind === 'busy' ? t('Uploading...') : null}
          {state.kind === 'saved' ? (
            <>
              {t('Logo saved')}: <span dir="auto">{state.name}</span>
            </>
          ) : null}
          {state.kind === 'failed' ? t(state.key) : null}
        </span>
      </span>
      <span className="text-xs text-muted">{t('Optional. PNG, JPEG or WebP up to 1 MB. It appears on quotes and invoices.')}</span>
    </div>
  )
}
