import { useEffect, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Toggle } from '@/components/ui/Toggle'
import { useToast } from '@/components/ui/Toast'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { aiApi, type AiSettings } from '@/data/repository'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate, DATE_TIME } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AiApiGap, AiLabel, aiErrorMessage } from './AiShared'

/** Model Settings (batch 8, AI1) — the per-organization AI switch.
 *
 *  Replaces the honest GAP state this screen showed while no settings
 *  collection existed. Everything here is the server's record, not local form
 *  state presented as saved:
 *
 *  - **On/off, default off.** Turning AI on needs two explicit ticks in the
 *    same save — the PDPL opt-in and the acknowledgement of the sub-processor
 *    the server names — and the server records who consented and when.
 *    Turning it off withdraws the consent.
 *  - **Monthly token budget**, with the month's use beside it, counted by the
 *    server from the same append-only output log shown below.
 *  - **The automation kill switch**, independent of the AI switch.
 *  - **The output log**: every model output with its template id, model and
 *    token counts, labelled AI-generated.
 *
 *  The model itself is deployment configuration (`AI_MODEL`), shown read-only:
 *  an org can turn AI on or off, not point it at a different provider. */
export function ModelSettings() {
  const { t, language } = usePreferences()
  /* Action-level RBAC (S3-3): `PUT` on the AI settings requires `aiadmin:e`
   * (`server/src/routes/ai.ts`). Without it the switches, the consent ticks
   * and the budget save are hidden — the read-only facts still render. */
  const { can } = useSession()
  const mayEdit = can('aiadmin', 'e')
  const isMobile = useIsMobile()
  const toast = useToast()
  const queryClient = useQueryClient()

  const settings = useQuery({ queryKey: ['ai', 'settings'], queryFn: () => aiApi!.settings(), enabled: aiApi !== null })
  const outputs = useQuery({ queryKey: ['ai', 'outputs'], queryFn: () => aiApi!.outputs(), enabled: aiApi !== null })

  const [pdpl, setPdpl] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const [budget, setBudget] = useState('')
  useEffect(() => {
    if (settings.data) setBudget(String(settings.data.monthlyTokenBudget))
  }, [settings.data])

  const save = useMutation({
    mutationFn: (next: Partial<AiSettings>) => {
      const current = settings.data as AiSettings
      const enabled = next.enabled ?? current.enabled
      return aiApi!.updateSettings({
        enabled,
        /* Re-affirmed on every save while AI stays on, so a budget change
         * never silently fails the consent rule. */
        ...(enabled ? { pdplOptIn: current.enabled ? true : pdpl, subProcessorAcknowledged: current.enabled ? true : acknowledged } : {}),
        monthlyTokenBudget: Number.parseInt(budget, 10) || 0,
        automationEnabled: next.automationEnabled ?? current.automationEnabled,
      })
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['ai', 'settings'], data)
      setPdpl(false)
      setAcknowledged(false)
      toast.show({ title: t('AI settings saved') })
    },
    onError: (error) => toast.show({ title: aiErrorMessage(error, t) }),
  })

  const header = isMobile ? (
    <MobilePageHeader icon="SlidersHorizontal" title={t('Model Settings')} subtitle={t('AI Platform')} />
  ) : (
    <PageHeader icon="SlidersHorizontal" title={t('Model Settings')} subtitle={t('AI Platform')} />
  )

  const wrap = (body: ReactNode) => (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {header}
      {body}
    </div>
  )

  if (!aiApi) return wrap(<AiApiGap icon="SlidersHorizontal" />)
  if (settings.isLoading) return wrap(<Loading />)
  if (settings.isError || !settings.data) {
    return wrap(<ErrorState onRetry={() => void settings.refetch()} description={aiErrorMessage(settings.error, t)} />)
  }

  const s = settings.data
  const canEnable = s.enabled || (pdpl && acknowledged)
  const usedShare = s.monthlyTokenBudget > 0 ? Math.min(100, Math.round((s.tokensUsedThisMonth / s.monthlyTokenBudget) * 100)) : 100

  return wrap(
    <>
      {!s.providerConfigured ? (
        <Alert variant="warning" title={t('No AI provider is configured on this deployment')}>
          {t('Every AI answer will be refused until an administrator of the deployment sets the provider key. The recommenders and automation still work.')}
        </Alert>
      ) : null}

      <div className={isMobile ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-3 gap-4'}>
        <Card className="flex flex-col gap-1 p-4">
          <span className="text-[12px] text-muted">{t('Model')}</span>
          <span dir="ltr" translate="no" className="font-mono text-sm text-heading">{s.model}</span>
          <span className="text-[11px] text-muted">{t('Set by the deployment, not per organization.')}</span>
        </Card>
        <Card className="flex flex-col gap-1 p-4">
          <span className="text-[12px] text-muted">{t('Sub-processor')}</span>
          <span className="text-sm font-semibold text-heading">{s.subProcessor}</span>
          <span className="text-[11px] text-muted">
            {t('Processing region:')} {s.subProcessorRegion}
          </span>
        </Card>
        <Card className="flex flex-col gap-1 p-4">
          <span className="text-[12px] text-muted">{t('Tokens used this month')}</span>
          <span className="text-sm font-semibold text-heading">
            {s.tokensUsedThisMonth.toLocaleString('en-US')} / {s.monthlyTokenBudget.toLocaleString('en-US')}
          </span>
          <div className="h-1.5 w-full rounded-full bg-inset" role="presentation">
            <div className="h-1.5 rounded-full bg-salis-gradient" style={{ width: `${usedShare}%` }} />
          </div>
        </Card>
      </div>

      <Card className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-heading">{t('AI features for this organization')}</h2>
            <p className="mt-1 text-[13px] text-muted">
              {s.enabled
                ? t('On. The assistant and explanations can send minimised workshop data to the sub-processor above.')
                : t('Off. No workshop data is sent to any AI provider.')}
            </p>
            {s.enabled && s.consentAt ? (
              <p className="mt-1 text-[12px] text-muted">
                {t('Consent recorded')} {formatDate(s.consentAt, language, DATE_TIME)}
              </p>
            ) : null}
          </div>
          {mayEdit ? (
            <Toggle
              on={s.enabled}
              label={t('AI features for this organization')}
              disabled={save.isPending || (!s.enabled && !canEnable)}
              onToggle={() => save.mutate({ enabled: !s.enabled })}
            />
          ) : null}
        </div>

        {!s.enabled && mayEdit ? (
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-inset p-3">
            <label className="flex items-start gap-2 text-[13px] text-body">
              <input type="checkbox" checked={pdpl} onChange={(e) => setPdpl(e.target.checked)} className="mt-0.5" />
              <span>
                {t('We opt in, under the PDPL, to sending minimised workshop data (no phone numbers, emails, national IDs or VINs) to the AI sub-processor to answer staff questions.')}
              </span>
            </label>
            <label className="flex items-start gap-2 text-[13px] text-body">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                {t('We acknowledge the sub-processor and processing region named above.')}
              </span>
            </label>
            <p className="text-[12px] text-muted">{t('Both are required to turn AI on. Turning it off later withdraws this consent.')}</p>
          </div>
        ) : null}

        {mayEdit ? (
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-[12px] text-muted">
              {t('Monthly token budget')}
              <Input
                inputSize="md"
                type="number"
                min={0}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-[200px]"
              />
            </label>
            <Button onClick={() => save.mutate({})} disabled={save.isPending}>
              <Icon name="Save" size={15} />
              {t('Save budget')}
            </Button>
          </div>
        ) : null}
      </Card>

      <Card className="flex items-start justify-between gap-4 p-5">
        <div>
          <h2 className="text-base font-semibold text-heading">{t('Automation (kill switch)')}</h2>
          <p className="mt-1 text-[13px] text-muted">
            {t('When off, no automation rule acts. Rules can only notify, assign a job card, or create a draft — never approve, pay or move stock.')}
          </p>
        </div>
        {mayEdit ? (
          <Toggle
            on={s.automationEnabled}
            label={t('Automation (kill switch)')}
            disabled={save.isPending}
            onToggle={() => save.mutate({ automationEnabled: !s.automationEnabled })}
          />
        ) : null}
      </Card>

      <Card className="flex flex-col gap-3 p-5">
        <h2 className="text-base font-semibold text-heading">{t('AI output log')}</h2>
        {outputs.isError ? <Alert variant="warning">{aiErrorMessage(outputs.error, t)}</Alert> : null}
        {(outputs.data?.data ?? []).length === 0 ? (
          <EmptyState icon="ScrollText" title={t('No AI outputs yet')} description={t('Every AI answer and explanation will be listed here.')} />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {(outputs.data?.data ?? []).map((o) => (
              <li key={o.id} className="flex flex-col gap-1 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <AiLabel model={o.model} templateId={o.templateId} />
                  <span className="text-[11px] text-muted">
                    {formatDate(o.createdAt, language, DATE_TIME)} · {(o.inputTokens + o.outputTokens).toLocaleString('en-US')} {t('tokens')}
                  </span>
                </div>
                <p className="line-clamp-2 text-[13px] text-body">{o.content}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>,
  )
}
