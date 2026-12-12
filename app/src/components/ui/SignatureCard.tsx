/** The customer's signature, drawn or typed — the capture step both signing
 *  surfaces share: the one-time approval link page (`EstimateApproval`) and
 *  the signed-in counter/portal screen (`CustomerApproval`).
 *
 *  The signature surface is the customer's choice. Drawn, the pad emits an SVG
 *  path; typed, the customer writes their full name and ticks a consent line.
 *  The same evidence row on the server records whichever was used, so the
 *  audit trail is honest about the surface — which is why this card owns no
 *  submit logic: it only reports what the customer captured, and the parent
 *  decides when that is enough to send. */
import { Card } from './Card'
import { Input } from './Input'
import { Tabs, Tab, TabList, TabPanel } from './Tabs'
import { SignaturePad } from './SignaturePad'
import { usePreferences } from '@/providers/PreferencesProvider'

export type SignatureMode = 'drawn' | 'typed'

/** Whether the customer has captured a signature on the surface they are on:
 *  a drawn stroke, or a typed name with the consent tick. The same conditions
 *  the server's contract enforces, so a screen offers its action only once the
 *  request would be accepted. */
export function signatureCaptured(input: {
  mode: SignatureMode
  drawnPath: string
  typedName: string
  typedConsent: boolean
}): boolean {
  return input.mode === 'drawn'
    ? input.drawnPath.length > 0
    : input.typedName.trim().length > 0 && input.typedConsent
}

export interface SignatureCardProps {
  mode: SignatureMode
  onModeChange: (mode: SignatureMode) => void
  onDrawnPathChange: (path: string) => void
  typedName: string
  onTypedNameChange: (name: string) => void
  typedConsent: boolean
  onTypedConsentChange: (consent: boolean) => void
  /** What signing means on this surface, translated by the caller — the link
   *  page and the counter promise different things around it. */
  subtitle: string
}

export function SignatureCard({
  mode,
  onModeChange,
  onDrawnPathChange,
  typedName,
  onTypedNameChange,
  typedConsent,
  onTypedConsentChange,
  subtitle,
}: SignatureCardProps) {
  const { t } = usePreferences()
  return (
    <Card className="rounded-xl p-4">
      <p className="m-0 mb-1 text-[15px] font-bold text-heading">{t('Your signature')}</p>
      <p className="m-0 mb-3 text-xs leading-relaxed text-muted">{subtitle}</p>
      <Tabs value={mode} onChange={(value) => onModeChange(value as SignatureMode)} variant="pill" className="mb-1">
        <TabList>
          <Tab id="drawn">{t('Draw')}</Tab>
          <Tab id="typed">{t('Type')}</Tab>
        </TabList>
        <TabPanel id="drawn">
          <SignaturePad onChange={onDrawnPathChange} hint={t('Sign here')} />
        </TabPanel>
        <TabPanel id="typed">
          <div className="flex flex-col gap-3 rounded-xl border border-border-strong bg-inset p-4">
            <Input
              value={typedName}
              onChange={(event) => onTypedNameChange(event.target.value)}
              placeholder={t('Type your full name')}
              inputSize="md"
              aria-label={t('Full name')}
            />
            <label className="flex items-start gap-2 text-xs text-body">
              <input
                type="checkbox"
                checked={typedConsent}
                onChange={(event) => onTypedConsentChange(event.target.checked)}
                className="mt-0.5 h-4 w-4 cursor-pointer rounded-sm border-border-strong accent-salis-blue"
              />
              <span>{t('I confirm my typed name is my legally binding signature.')}</span>
            </label>
            {typedName.trim() ? (
              <p
                className="m-0 rounded-lg bg-card p-3 text-[26px] text-salis-blue"
                style={{ fontFamily: "'Brush Script MT', cursive" }}
              >
                {typedName}
              </p>
            ) : null}
          </div>
        </TabPanel>
      </Tabs>
    </Card>
  )
}
