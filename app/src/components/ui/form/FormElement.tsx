import { createContext, useContext, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Button } from '../Button'
import { Icon } from '../Icon'
import type { ZodForm } from './useZodForm'

// ── The form element ────────────────────────────────────────────────────────

const FormContext = createContext<ZodForm<Record<string, unknown>> | null>(null)

/** The enclosing `<Form>`'s state — for a group of fields that depend on each
 *  other (a series list that follows the chosen brand) and so cannot be a
 *  single stateless `<Field>`. */
export function useFormContext(): ZodForm<Record<string, unknown>> {
  const value = useContext(FormContext)
  if (!value) throw new Error('Field must be used within a Form')
  return value
}

export function Form<TValues extends Record<string, unknown>>({
  form,
  children,
  className,
}: {
  form: ZodForm<TValues>
  children: ReactNode
  className?: string
}) {
  // One cast at the boundary: callers keep their field names typed against the
  // schema, while `Field` addresses the form by string name.
  const shared = form as unknown as ZodForm<Record<string, unknown>>
  return (
    <FormContext.Provider value={shared}>
      <form onSubmit={form.submit} noValidate className={cn('flex flex-col gap-3.5', className)}>
        {children}
      </form>
    </FormContext.Provider>
  )
}

/** The design's orange summary banner, above the fields it refers to. Renders
 *  nothing until a submit has actually been refused. */
export function FormErrorSummary() {
  const { t } = usePreferences()
  const form = useFormContext()
  const count = Object.keys(form.errors).length
  if (!form.submitted || (!count && !form.formError)) return null

  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-lg border border-salis-orange/30 bg-salis-orange/[.06] px-3.5 py-3"
    >
      <Icon name="AlertTriangle" size={15} className="mt-0.5 flex-shrink-0 text-salis-orange" />
      <div>
        <p className="font-action text-[13px] font-semibold text-heading">
          {form.formError ?? t('Check the highlighted fields')}
        </p>
        {count ? (
          // The count is a numeral, not part of the sentence — interpolating it
          // into a translated string would break the moment Arabic reorders it.
          <p className="mt-0.5 text-[13px] text-muted">
            <span dir="ltr" className="font-mono">
              {count}
            </span>{' '}
            {t('fields need attention before this form can be saved.')}
          </p>
        ) : null}
      </div>
    </div>
  )
}

/** Footer row: the required-fields note the design carries, then the actions. */
export function FormActions({ children, note }: { children: ReactNode; note?: boolean }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-wrap items-center gap-2.5 pt-1">
      {note ? <span className="text-[11px] text-muted">{t('* Required fields')}</span> : null}
      <span className="flex-1" />
      {children}
    </div>
  )
}

/** Submit button. Disabled while the submission is in flight, so a slow save
 *  cannot be fired twice — the ledger screens make that a correctness issue,
 *  not a cosmetic one. */
export function SubmitButton({ label, children }: { label?: string; children?: ReactNode }) {
  const { t } = usePreferences()
  const form = useFormContext()
  return (
    <Button type="submit" size="lg" disabled={form.pending}>
      {children}
      {form.pending ? t('Saving...') : t(label ?? 'Save Changes')}
    </Button>
  )
}
