import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Panel } from '@/components/ui/FieldGrid'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { nativeCaptureAvailable, scanCode } from '@/lib/capture'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { GatePassQr } from './GatePassQr'
import { gatePassApi, RepositoryError, type GatePassRow } from '@/data/repository'

const passKey = (jobCardId: string) => ['gate-pass', jobCardId] as const

/** What the person at the desk or the barrier is told when a request fails.
 *  The server's own sentence is English-only, so the screen picks the wording
 *  by status and keeps the server text for what it cannot name. */
function useFailureText() {
  const { t } = usePreferences()
  return (cause: unknown): string => {
    if (cause instanceof RepositoryError) {
      if (cause.status === 404) return t('No gate pass matches this code.')
      if (cause.status === 409) return t('This pass was already used or has expired, or the vehicle is not ready for collection.')
      if (cause.status === 403) return t('Your role cannot release vehicles.')
      return cause.message
    }
    return t('The request could not be completed.')
  }
}

/** The advisor's half (MM-09): issue the pass the customer shows at the
 *  barrier. Shown on the delivery screen, where the vehicle is handed back.
 *  Asking again returns the same unspent pass rather than a second code. */
export function GatePassIssuePanel({ jobCardId }: { jobCardId: string }) {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const failure = useFailureText()

  const current = useQuery({
    queryKey: passKey(jobCardId),
    queryFn: () => gatePassApi!.forJob(jobCardId),
    enabled: gatePassApi !== null && jobCardId !== '',
  })
  const issue = useMutation({
    mutationFn: () => gatePassApi!.issue(jobCardId),
    onSuccess: (row) => client.setQueryData(passKey(jobCardId), row),
    onError: (cause) => toast.show({ title: t('Could not issue the gate pass'), description: failure(cause), error: true }),
  })

  if (gatePassApi === null) return null
  const pass = current.data
  const live = pass?.status === 'issued' && new Date(pass.expiresAt).getTime() > Date.now()

  return (
    <Panel icon="QrCode" title={t('Gate Pass')}>
      {current.isLoading ? (
        <Loading label={t('Loading gate pass...')} />
      ) : current.isError ? (
        <ErrorState
          title={t('The gate pass could not be loaded')}
          description={current.error?.message}
          onRetry={() => void current.refetch()}
        />
      ) : pass ? (
        <PassDetails pass={pass} live={live} language={language} />
      ) : (
        <p className="text-[13px] text-muted">{t('No gate pass has been issued for this vehicle yet.')}</p>
      )}
      {can('jobcards', 'e') && !live ? (
        <Button size="sm" onClick={() => issue.mutate()} disabled={issue.isPending || jobCardId === ''}>
          <Icon name="QrCode" size={14} />
          {issue.isPending ? t('Saving...') : t('Issue Gate Pass')}
        </Button>
      ) : null}
    </Panel>
  )
}

function PassDetails({ pass, live, language }: { pass: GatePassRow; live: boolean; language: 'en' | 'ar' }) {
  const { t } = usePreferences()
  const state = pass.status === 'used' ? t('Vehicle left the yard') : live ? t('Ready to scan') : t('Expired')
  return (
    <div className="flex flex-wrap items-center gap-4">
      {live ? <GatePassQr code={pass.code} /> : null}
      <div className="flex flex-col gap-1.5">
        <span dir="ltr" className="font-mono text-2xl font-extrabold tracking-[0.2em] text-heading">
          {pass.code}
        </span>
        <span className="text-[13px] font-semibold text-heading">{state}</span>
        <span className="text-[11px] text-muted" dir="ltr">
          {pass.status === 'used' && pass.usedAt
            ? formatDate(pass.usedAt, language, DATE_TIME)
            : formatDate(pass.expiresAt, language, DATE_TIME)}
        </span>
        <span className="text-[11px] text-muted">
          {pass.status === 'used' ? t('Left the yard at') : t('Valid until')}
        </span>
      </div>
    </div>
  )
}

/** The guard's half (MM-09): scan or type the code, and the vehicle is marked
 *  out of the yard. The server spends the pass in one conditional update, so a
 *  code scanned twice answers once and refuses once. */
export function GatePassScanPanel() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const failure = useFailureText()
  const [code, setCode] = useState('')
  const [released, setReleased] = useState<GatePassRow | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)

  const scan = useMutation({
    mutationFn: (value: string) => gatePassApi!.scan(value),
    onSuccess: (row) => {
      setReleased(row)
      setRefusal(null)
      setCode('')
    },
    onError: (cause) => {
      setReleased(null)
      setRefusal(failure(cause))
    },
  })

  if (gatePassApi === null || !can('jobcards', 'e')) return null

  function submit(event: FormEvent) {
    event.preventDefault()
    const value = code.trim()
    if (value) scan.mutate(value)
  }

  async function openScanner() {
    try {
      const text = await scanCode({
        instructions: t('Point the camera at the gate pass QR code.'),
        cancel: t('Cancel'),
      })
      if (text) scan.mutate(text)
    } catch (cause) {
      toast.show({
        title: t('Could not scan'),
        description: cause instanceof Error ? cause.message : t('Type the code instead.'),
        error: true,
      })
    }
  }

  return (
    <Panel icon="ScanBarcode" title={t('Gate Pass Scanner')}>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <div className="flex min-w-[200px] flex-1 flex-col gap-1">
          <label htmlFor="gate-pass-code" className="font-action text-[11px] font-medium text-heading">
            {t('Gate pass code')}
          </label>
          <Input
            id="gate-pass-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            dir="ltr"
            inputSize="sm"
            className="font-mono"
            autoComplete="off"
            autoCapitalize="characters"
          />
        </div>
        {nativeCaptureAvailable() ? (
          <Button type="button" variant="outline" size="sm" onClick={() => void openScanner()} disabled={scan.isPending}>
            <Icon name="ScanBarcode" size={14} />
            {t('Scan QR')}
          </Button>
        ) : null}
        <Button type="submit" size="sm" disabled={scan.isPending || code.trim() === ''}>
          <Icon name="CheckCircle" size={14} />
          {scan.isPending ? t('Saving...') : t('Release Vehicle')}
        </Button>
      </form>
      <div role="status" aria-live="polite">
        {released ? (
          <div className="flex flex-col gap-0.5">
            <span className="text-[13px] font-semibold text-salis-blue-ink">{t('Vehicle released')}</span>
            <span className="text-[13px] text-heading">
              {[released.vehicleLabel, released.customerName].filter(Boolean).join(' · ')}
            </span>
            {released.usedAt ? (
              <span className="text-[11px] text-muted" dir="ltr">
                {formatDate(released.usedAt, language, DATE_TIME)}
              </span>
            ) : null}
          </div>
        ) : null}
        {refusal ? (
          <div className="flex items-start gap-2 text-[13px] font-semibold text-salis-orange-ink">
            <Icon name="AlertTriangle" size={14} />
            <span>{refusal}</span>
          </div>
        ) : null}
      </div>
    </Panel>
  )
}
