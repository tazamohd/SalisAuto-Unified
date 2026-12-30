import { useState } from 'react'
import { STARTER_TEMPLATES, type StarterTemplate } from '@contract'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { useToast } from '@/components/ui/Toast'
import { useCreate, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { asPatch, refuseDemoWrite, repositoryMessage } from '../registry/writes'

type Template = RowOf<'documentTemplates'>

/** The same kind names the template form and list use. */
const KIND_LABEL: Record<StarterTemplate['kind'], string> = {
  invoice: 'Invoice',
  estimate: 'Estimate',
  'job-card': 'Job Card',
}

/** Ready-made wording for an invoice, a quotation and a job order, in Arabic
 *  and English (`STARTER_TEMPLATES` in the contract).
 *
 *  An organization's template list starts empty, so its branded documents
 *  print with no wording of their own until someone writes one from a blank
 *  form. Each button here stores one starter as a **draft** through the same
 *  `POST /document-templates` the form uses — it is then an ordinary template
 *  the organization edits into its own terms. Nothing is added automatically,
 *  and a starter already on the list is marked rather than offered twice.
 *
 *  `existing` must be every template the organization has, not one page of
 *  them: the server keeps a name unique within a kind and language, so a
 *  starter sitting past the first page would be offered and then refused.
 *  While that full list is still being read (`ready` false) nothing can be
 *  added.
 *
 *  The starters carry no identity: the logo, colours, stamp and signature come
 *  from Brand Identity, and the registered name and VAT number are printed by
 *  the document's locked blocks. */
interface StarterTemplatesProps {
  existing: readonly Template[]
  /** False while `existing` is not yet the whole list. */
  ready?: boolean
  /** Called with the row the server stored. */
  onAdded?: (created: Template) => void
}

export function StarterTemplates({ existing, ready = true, onAdded }: StarterTemplatesProps) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const create = useCreate('documentTemplates')
  const [adding, setAdding] = useState<string | null>(null)

  const has = (starter: StarterTemplate) =>
    existing.some((row) => row.name === starter.name && row.kind === starter.kind && row.locale === starter.locale)

  const add = async (starter: StarterTemplate) => {
    setAdding(starter.key)
    try {
      refuseDemoWrite(t)
      const created = await create.mutateAsync({
        input: asPatch<Template>({
          name: starter.name,
          kind: starter.kind,
          locale: starter.locale,
          body: starter.body,
          status: 'draft',
        }),
      })
      toast.show({ title: t('Template added as a draft'), description: starter.name })
      onAdded?.(created)
    } catch (cause) {
      const message = repositoryMessage(cause, t, rtl) ?? (cause instanceof Error ? cause.message : undefined)
      toast.show({ title: t('The template could not be added'), description: message, error: true })
    } finally {
      setAdding(null)
    }
  }

  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="m-0 text-[14px] font-bold text-heading">{t('Ready-made templates')}</h2>
      <p className="m-0 text-[12.5px] text-muted">
        {t('Standard wording for an invoice, a quotation and a job order. Add one, then edit it into your own terms.')}
      </p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {STARTER_TEMPLATES.map((starter) => {
          const label = `${t(KIND_LABEL[starter.kind])} · ${starter.locale === 'ar' ? t('Arabic') : t('English')}`
          return (
            <li key={starter.key} className="flex min-h-[44px] items-center gap-3 rounded-lg border border-border bg-card px-3 py-2">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[13px] font-semibold text-heading">{label}</span>
                {/* The starter's own title, in the language of the document it adds: an
                    English starter keeps its English title on an Arabic page. */}
                <span
                  lang={starter.locale}
                  translate="no"
                  dir={starter.locale === 'ar' ? 'rtl' : 'ltr'}
                  className="truncate text-[12px] text-muted"
                >
                  {starter.name}
                </span>
              </span>
              {has(starter) ? (
                <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Added')}</Badge>
              ) : (
                <Button
                  size="sm"
                  variant="subtle"
                  loading={adding === starter.key}
                  disabled={adding !== null || !ready}
                  aria-label={`${t('Add')}: ${label}`}
                  onClick={() => void add(starter)}
                >
                  <Icon name="Plus" size={13} />
                  {t('Add')}
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      <p className="m-0 flex items-start gap-1.5 text-[12px] text-muted">
        <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        {t('Each is added as a draft. Replace every part in [square brackets] with your own terms. Your logo, colours, stamp and signature come from Brand Identity, and your registered name and VAT number are printed automatically.')}
      </p>
    </Card>
  )
}
