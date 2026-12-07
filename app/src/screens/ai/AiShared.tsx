/** Pieces every AI screen shares (batch 8).
 *
 *  - `AiLabel`: the "AI-generated" marker every model output carries on
 *    screen, with the model and template that produced it. Required by the
 *    governance rule that an AI suggestion is distinguishable from a human
 *    decision wherever it appears.
 *  - `aiErrorMessage`: the four refusals a model call can meet, said in the
 *    user's terms — no key on this deployment (503), the org has AI off (422),
 *    the monthly budget is spent (429), the role may not (403).
 *  - `ExplainPanel`: the only place a model touches a recommender screen. The
 *    result was computed deterministically; this asks for it in words.
 *  - `AiApiGap`: the honest state for a build with no API.
 */
import { useMutation } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState } from '@/components/ui/States'
import { aiApi, RepositoryError, type AiOutput, type Confidence, type RecommendationKind } from '@/data/repository'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'

export function aiErrorMessage(error: unknown, t: (s: string) => string, rtl = false): string {
  if (error instanceof RepositoryError) {
    if (error.code === 'external_dependency_unavailable') {
      return t('The AI provider is not configured on this deployment, so no AI answer is available.')
    }
    if (error.code === 'rule_violated' && error.field === 'enabled') {
      return t('AI features are turned off for your organization. An administrator can turn them on in Model Settings.')
    }
    if (error.code === 'rate_limited') {
      return t('Your organization has used its AI budget, or is sending requests too quickly. Try again later.')
    }
    if (error.code === 'forbidden') return t('Your role cannot use this AI feature.')
    /* Any other refusal: the bilingual half in the reader's language when the
     * server sent both, else its own sentence — inventory-procurement-screens
     * .test.tsx pins the read failure's wording. */
    return (rtl ? error.messages?.ar : error.messages?.en) ?? error.message
  }
  return refusalText(error, t, rtl)
}

export function AiLabel({ model, templateId }: { model?: string | null; templateId?: string | null }) {
  const { t } = usePreferences()
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
      <Badge background="var(--tint-orange)" color="var(--salis-orange)">
        <Icon name="Sparkles" size={11} className="me-1" />
        {t('AI-generated')}
      </Badge>
      {model ? (
        <span dir="ltr" translate="no" className="font-mono">
          {model}
          {templateId ? ` · ${templateId}` : ''}
        </span>
      ) : null}
    </span>
  )
}

const CONFIDENCE_LABEL: Record<Confidence, string> = {
  low: 'Low confidence',
  medium: 'Medium confidence',
  high: 'High confidence',
}

export function ConfidenceBadge({ value }: { value: Confidence }) {
  const { t } = usePreferences()
  const tone =
    value === 'high'
      ? { background: 'var(--tint-blue)', color: 'var(--salis-blue)' }
      : value === 'medium'
        ? { background: 'var(--tint-navy)', color: 'var(--text-heading)' }
        : { background: 'var(--tint-orange)', color: 'var(--salis-orange)' }
  return <Badge {...tone}>{t(CONFIDENCE_LABEL[value])}</Badge>
}

/** Says the result is computed, not generated — the line every recommender
 *  screen carries above its table. */
export function DeterministicNote() {
  const { t } = usePreferences()
  return (
    <p className="flex items-center gap-1.5 text-[12px] text-muted">
      <Icon name="Calculator" size={13} className="text-salis-blue" />
      {t('Computed from your workshop’s own records by a fixed method. No AI model produced these figures.')}
    </p>
  )
}

export function ExplainPanel({
  kind,
  subjectRef,
  result,
}: {
  kind: RecommendationKind
  subjectRef?: string
  result: object | undefined
}) {
  const { t, language, rtl } = usePreferences()
  const explain = useMutation<AiOutput, unknown>({
    mutationFn: () =>
      aiApi!.explain({ kind, subjectRef, locale: language === 'ar' ? 'ar' : 'en', result: result ?? {} }),
  })
  if (!aiApi || !result) return null
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-muted">{t('Ask the AI to explain this result in words. It cannot change it.')}</p>
        <Button variant="outline" size="sm" onClick={() => explain.mutate()} disabled={explain.isPending}>
          <Icon name="Sparkles" size={14} />
          {explain.isPending ? t('Explaining…') : t('Explain this')}
        </Button>
      </div>
      {explain.isError ? <Alert variant="warning">{aiErrorMessage(explain.error, t, rtl)}</Alert> : null}
      {explain.data ? (
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-inset p-3">
          <AiLabel model={explain.data.model} templateId={explain.data.templateId} />
          <p className="whitespace-pre-wrap text-sm text-body">{explain.data.content}</p>
        </div>
      ) : null}
    </Card>
  )
}

export function AiApiGap({ icon }: { icon: string }) {
  const { t } = usePreferences()
  return (
    <Card className="p-4">
      <EmptyState
        icon={icon}
        title={t('This screen needs the live API')}
        description={t(
          'AI features read and write through the SALIS AUTO API. This build has no API configured, so nothing is shown rather than invented results.',
        )}
      />
    </Card>
  )
}

/** The honest state for a screen deferred behind an external dependency this
 *  deployment does not have (the registry classifies it
 *  `EXTERNAL_DEPENDENCY` and names the same dependency). Written out rather
 *  than `GapCard`, whose fixed text says "no data source yet" — the missing
 *  piece here is a named external system, and that is what a reader needs. */
export function ExternalDependencyCard({ icon, dependency, detail }: { icon: string; dependency: string; detail: string }) {
  const { t } = usePreferences()
  return (
    <Card className="p-4">
      <EmptyState icon={icon} title={t('Deferred: needs an external service this deployment does not have')} description={t(detail)} />
      <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
        <Icon name="Plug" size={12} className="flex-shrink-0 text-salis-blue" />
        {t('Missing dependency:')} <span className="font-semibold text-body">{t(dependency)}</span>
      </p>
    </Card>
  )
}
