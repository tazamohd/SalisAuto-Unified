import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { aiPlatform } from '@/data/repository'
import type { AiModelSettings, AiModelSettingsPut } from '@/data/ai-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { Pill } from '../compliance/shared'
import { AiPage, NoApiNote, NotConfiguredResult, ProviderNotice } from './ai-shared'
import { isNotConfigured, useAiModelSettings, useAiStatus } from './useAi'

/** Model Settings (BLK-013 wave 2, pack AI) — `aiadmin`.
 *
 *  Was an honest gap: the model, parameters and "Tokens Used 2.4M / 5M" /
 *  "Estimated Cost SAR 1,840" were local state and fixture numbers. Now the
 *  organization's provider configuration is recorded (`GET/PUT
 *  /ai/model-settings`): provider and model name, endpoint, temperature (in
 *  hundredths, so no float crosses the wire), output limit and the system
 *  prompt. Nothing is pre-filled — until someone saves, every field is empty
 *  and the screen says the settings are not configured.
 *
 *  The API key is write-only. The server encrypts it at rest (AES-256-GCM
 *  under `AI_SECRETS_KEY`) and no response ever returns it — the screen only
 *  learns whether one is set. With no encryption key deployed, saving a key is
 *  refused (503) rather than stored in the clear, and the screen says so.
 *
 *  Saving settings does not connect a provider: no provider adapter ships, and
 *  the notice at the top says so. Token usage and cost are not shown — nothing
 *  measures either. A Branch Manager, who may *use* the assistant, cannot open
 *  this screen: that is the `aiadmin` / `ai` separation. */
interface FormState {
  providerName: string
  modelName: string
  endpointUrl: string
  temperature: string
  maxOutputTokens: string
  systemPrompt: string
  apiKey: string
}

function toForm(s: AiModelSettings | undefined): FormState {
  return {
    providerName: s?.providerName ?? '',
    modelName: s?.modelName ?? '',
    endpointUrl: s?.endpointUrl ?? '',
    temperature: s?.temperatureHundredths == null ? '' : (s.temperatureHundredths / 100).toFixed(2),
    maxOutputTokens: s?.maxOutputTokens == null ? '' : String(s.maxOutputTokens),
    systemPrompt: s?.systemPrompt ?? '',
    apiKey: '',
  }
}

/** `"0.70"` → 70, by string so no float rounding reaches the server. */
function temperatureToHundredths(input: string): number | null | 'invalid' {
  const trimmed = input.trim()
  if (!trimmed) return null
  const match = /^(\d)(?:\.(\d{1,2}))?$/.exec(trimmed)
  if (!match) return 'invalid'
  const value = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return value <= 200 ? value : 'invalid'
}

export function ModelSettings() {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const status = useAiStatus()
  const settings = useAiModelSettings()
  const [form, setForm] = useState<FormState>(toForm(undefined))
  const [saving, setSaving] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const mayEdit = can('aiadmin', 'e')

  useEffect(() => {
    if (settings.data) setForm(toForm(settings.data))
  }, [settings.data])

  const set = (key: keyof FormState) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const save = async (body: AiModelSettingsPut) => {
    if (!aiPlatform) return
    setSaving(true)
    setRefusal(null)
    try {
      const saved = await aiPlatform.saveModelSettings(body)
      client.setQueryData(['ai', 'model-settings'], saved)
      setForm(toForm(saved))
      toast.show({ title: t('Model settings saved') })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause)
      if (isNotConfigured(cause)) setRefusal(message)
      else toast.show({ title: t('Could not save the settings'), description: message, error: true })
    } finally {
      setSaving(false)
    }
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setProblem(null)
    const temperature = temperatureToHundredths(form.temperature)
    if (temperature === 'invalid') return setProblem(t('Temperature is a number from 0.00 to 2.00.'))
    const tokens = form.maxOutputTokens.trim()
    if (tokens && !/^\d+$/.test(tokens)) return setProblem(t('Maximum output tokens is a whole number.'))
    const endpoint = form.endpointUrl.trim()
    if (endpoint && !endpoint.startsWith('https://')) return setProblem(t('The endpoint must be an https address.'))
    const body: AiModelSettingsPut = {
      providerName: form.providerName.trim() || null,
      modelName: form.modelName.trim() || null,
      endpointUrl: endpoint || null,
      temperatureHundredths: temperature,
      maxOutputTokens: tokens ? Number(tokens) : null,
      systemPrompt: form.systemPrompt.trim() || null,
    }
    if (form.apiKey.trim()) body.apiKey = form.apiKey.trim()
    void save(body)
  }

  if (!aiPlatform) {
    return (
      <AiPage icon="SlidersHorizontal" title="Model Settings" subtitle={t('AI Platform')}>
        <NoApiNote endpoint="ai/model-settings" />
      </AiPage>
    )
  }

  const s = settings.data
  const secretStorage = status.data?.secretStorage.configured
  return (
    <AiPage icon="SlidersHorizontal" title="Model Settings" subtitle={t('AI Platform')}>
      <ProviderNotice status={status.data} capability="Saving these settings does not connect a provider — every model request" />
      {settings.isLoading ? (
        <Card className="p-4"><Loading /></Card>
      ) : settings.isError ? (
        <Card className="p-4"><ErrorState description={settings.error?.message} onRetry={() => void settings.refetch()} /></Card>
      ) : (
        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-semibold text-heading">{t('Provider and model')}</h2>
            {s?.configured ? <Pill tone="blue">{t('Configured')}</Pill> : <Pill tone="neutral">{t('Not configured')}</Pill>}
          </div>
          <form onSubmit={submit} className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label={t('Model settings')}>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-muted">{t('Provider name')}</span>
              <Input value={form.providerName} onChange={set('providerName')} disabled={!mayEdit} maxLength={80} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-muted">{t('Model name')}</span>
              <Input value={form.modelName} onChange={set('modelName')} disabled={!mayEdit} maxLength={120} dir="ltr" />
            </label>
            <label className="flex flex-col gap-1 md:col-span-2">
              <span className="text-[12px] font-medium text-muted">{t('Endpoint (https)')}</span>
              <Input value={form.endpointUrl} onChange={set('endpointUrl')} disabled={!mayEdit} maxLength={300} dir="ltr" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-muted">{t('Temperature (0.00–2.00)')}</span>
              <Input value={form.temperature} onChange={set('temperature')} disabled={!mayEdit} inputMode="decimal" dir="ltr" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-muted">{t('Maximum output tokens')}</span>
              <Input value={form.maxOutputTokens} onChange={set('maxOutputTokens')} disabled={!mayEdit} inputMode="numeric" dir="ltr" />
            </label>
            <label className="flex flex-col gap-1 md:col-span-2">
              <span className="text-[12px] font-medium text-muted">{t('System prompt')}</span>
              <Textarea value={form.systemPrompt} onChange={set('systemPrompt')} disabled={!mayEdit} rows={4} maxLength={8000} />
            </label>

            <div className="flex flex-col gap-2 rounded-lg border border-border p-3 md:col-span-2">
              <div className="flex flex-wrap items-center gap-2">
                <Icon name="KeyRound" size={15} className="text-salis-blue" />
                <span className="text-[13px] font-semibold text-heading">{t('API key')}</span>
                {s?.apiKeySet ? <Pill tone="blue">{t('A key is stored')}</Pill> : <Pill tone="neutral">{t('No key stored')}</Pill>}
              </div>
              <p className="text-[12px] text-muted">
                {t('Write-only: the key is encrypted at rest and never shown again, here or anywhere else.')}
                {secretStorage === false ? ` ${t('Secret storage is not configured on this server, so a key cannot be saved yet (AI_SECRETS_KEY).')}` : ''}
              </p>
              {mayEdit ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="password"
                    autoComplete="off"
                    value={form.apiKey}
                    onChange={set('apiKey')}
                    placeholder={s?.apiKeySet ? t('Enter a new key to replace it') : t('Enter a key to store it')}
                    aria-label={t('API key')}
                    className="max-w-sm"
                    dir="ltr"
                  />
                  {s?.apiKeySet ? (
                    <Button size="sm" variant="subtle" disabled={saving} onClick={() => void save({ clearApiKey: true })}>
                      {t('Remove the stored key')}
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>

            {problem ? <p role="alert" className="text-[13px] text-salis-orange md:col-span-2">{problem}</p> : null}
            {refusal ? <div className="md:col-span-2"><NotConfiguredResult title={t('Not saved: secret storage is not configured')} message={refusal} /></div> : null}

            {mayEdit ? (
              <div className="md:col-span-2">
                <Button type="submit" disabled={saving}>
                  <Icon name="Save" size={15} />
                  {saving ? t('Saving...') : t('Save Changes')}
                </Button>
              </div>
            ) : null}
          </form>
          <p className="mt-4 text-[12px] text-muted">
            {t('Token usage and cost are not shown: nothing in this system measures either.')}
          </p>
        </Card>
      )}
    </AiPage>
  )
}
