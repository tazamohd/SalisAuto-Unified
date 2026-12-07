import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { aiApi, type AiLocale, type AiTemplate, type AiTemplateKey } from '@/data/repository'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AiApiGap, aiErrorMessage } from './AiShared'

/** Prompt Library (batch 8, AI1) — the organization's AR/EN prompt templates.
 *
 *  Replaces the GAP state this screen showed while no template collection
 *  existed. Two kinds of template exist, each in Arabic and English: the
 *  assistant's system prompt and the recommendation explainer. The built-ins
 *  ship with the product; an administrator can add a version of their own,
 *  which becomes the active one. Nothing is edited in place — a change is a
 *  new version — so every stored AI output can name exactly the template that
 *  produced it. The assistant's safety rules are appended by the server to
 *  whatever template is active, so no version here can remove them. */

const KEY_LABEL: Record<AiTemplateKey, string> = {
  'assistant.system': 'Assistant system prompt',
  'explain.recommendation': 'Recommendation explainer',
}

export function PromptLibrary() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const queryClient = useQueryClient()
  /* Reading templates is part of using AI (`ai:v`); adding one configures
   * the platform (`aiadmin:c`), so the form is shown only to those roles. */
  const { can } = useSession()
  const canAuthor = can('aiadmin', 'c')
  const templates = useQuery({ queryKey: ['ai', 'templates'], queryFn: () => aiApi!.templates(), enabled: aiApi !== null })

  const [key, setKey] = useState<AiTemplateKey>('assistant.system')
  const [locale, setLocale] = useState<AiLocale>('en')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')

  const create = useMutation({
    mutationFn: () => aiApi!.createTemplate({ templateKey: key, locale, title: title.trim(), body: body.trim() }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ai', 'templates'] })
      setTitle('')
      setBody('')
      toast.show({ title: t('New template version saved and made active') })
    },
  })

  const header = isMobile ? (
    <MobilePageHeader icon="BookOpen" title={t('Prompt Library')} subtitle={t('AI Platform')} />
  ) : (
    <PageHeader icon="BookOpen" title={t('Prompt Library')} subtitle={t('AI Platform')} />
  )
  const shell = (content: ReactNode) => (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {header}
      {content}
    </div>
  )

  if (!aiApi) return shell(<AiApiGap icon="BookOpen" />)
  if (templates.isLoading) return shell(<Loading />)
  if (templates.isError) {
    return shell(<ErrorState onRetry={() => void templates.refetch()} description={aiErrorMessage(templates.error, t, rtl)} />)
  }

  const groups = new Map<string, AiTemplate[]>()
  for (const template of templates.data?.data ?? []) {
    const slot = `${template.templateKey}/${template.locale}`
    groups.set(slot, [...(groups.get(slot) ?? []), template])
  }

  const groupEntries = [...groups.entries()]

  return shell(
    <>
      {groupEntries.length === 0 ? (
        <EmptyState
          icon="BookOpen"
          title={t('No templates yet')}
          description={t('Built-in and custom template versions appear here.')}
        />
      ) : (
      <div className={isMobile ? 'flex flex-col gap-3' : 'grid grid-cols-2 gap-4'}>
        {groupEntries.map(([slot, versions]) => {
          const [templateKey, lang] = slot.split('/') as [AiTemplateKey, AiLocale]
          const ordered = [...versions].sort((a, b) => b.version - a.version)
          return (
            <Card key={slot} className="flex flex-col gap-3 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Icon name="MessageSquareText" size={16} className="text-salis-blue" />
                <span className="text-sm font-semibold text-heading">{t(KEY_LABEL[templateKey])}</span>
                <Badge background="var(--tint-navy)" color="var(--text-heading)">
                  {lang === 'ar' ? t('Arabic') : t('English')}
                </Badge>
              </div>
              {ordered.map((template) => (
                <div key={template.id} className="flex flex-col gap-1 rounded-lg border border-border bg-inset p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-medium text-heading">{template.title}</span>
                    <span className="text-[11px] text-muted">v{template.version}</span>
                    {template.builtin ? (
                      <Badge background="var(--tint-neutral)" color="var(--text-muted)">{t('Built-in')}</Badge>
                    ) : null}
                    {template.active ? (
                      <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Active')}</Badge>
                    ) : null}
                  </div>
                  {/* L5 (P0-4): the server sends the prompt body only to a role
                   *  that may configure the AI platform. For everyone else the
                   *  catalogue row stops at the title — and says so, rather
                   *  than rendering an empty box that looks like a bug. */}
                  {template.body ? (
                    <p dir={lang === 'ar' ? 'rtl' : 'ltr'} className="whitespace-pre-wrap text-[12px] text-body">
                      {template.body}
                    </p>
                  ) : (
                    <p className="m-0 text-[12px] text-muted">
                      {t('The full prompt text is visible to the Owner only.')}
                    </p>
                  )}
                </div>
              ))}
            </Card>
          )
        })}
      </div>
      )}

      {canAuthor ? (
      <Card className="flex flex-col gap-3 p-5">
        <h2 className="text-base font-semibold text-heading">{t('Add a template version')}</h2>
        <p className="text-[13px] text-muted">
          {t('The new version becomes active for new AI answers. The server always appends its safety rules to the assistant prompt.')}
        </p>
        <div className={isMobile ? 'flex flex-col gap-2' : 'flex gap-3'}>
          <Select value={key} onChange={(e) => setKey(e.target.value as AiTemplateKey)} aria-label={t('Template')}>
            <option value="assistant.system">{t(KEY_LABEL['assistant.system'])}</option>
            <option value="explain.recommendation">{t(KEY_LABEL['explain.recommendation'])}</option>
          </Select>
          <Select value={locale} onChange={(e) => setLocale(e.target.value as AiLocale)} aria-label={t('Language')}>
            <option value="en">{t('English')}</option>
            <option value="ar">{t('Arabic')}</option>
          </Select>
          <Input
            inputSize="md"
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('Title')}
            aria-label={t('Title')}
            className="flex-1"
          />
        </div>
        <Textarea
          value={body}
          maxLength={8000}
          rows={6}
          dir={locale === 'ar' ? 'rtl' : 'ltr'}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t('Prompt text')}
          aria-label={t('Prompt text')}
        />
        {create.isError ? <Alert variant="warning">{aiErrorMessage(create.error, t, rtl)}</Alert> : null}
        <div>
          <Button onClick={() => create.mutate()} disabled={!title.trim() || !body.trim() || create.isPending}>
            <Icon name="Save" size={15} />
            {t('Save new version')}
          </Button>
        </div>
      </Card>
      ) : null}
    </>,
  )
}
