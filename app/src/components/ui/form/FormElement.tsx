import { createContext, useContext, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Button } from '../Button'
import { ValidationSummary } from '../ValidationSummary'
import { fieldErrorText } from './form-error-text'
import { fieldId, type ZodForm } from './useZodForm'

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

/** The design's error summary (`ValidationSummary`), above the fields it
 *  refers to: the count of refused fields, and one link per field named by
 *  its label. Renders nothing until a submit has actually been refused.
 *
 *  It does not take focus: `useZodForm` already moves focus to the first
 *  refused field on the same submit, and that is the behaviour the form tests
 *  pin. The summary is still `role="alert"`, so it is announced. A server's
 *  form-level refusal replaces the count heading, since it is the more
 *  specific message. */
export function FormErrorSummary() {
  const { t } = usePreferences()
  const form = useFormContext()
  const names = Object.keys(form.errors)
  if (!form.submitted || (!names.length && !form.formError)) return null

  return (
    <ValidationSummary
      focusOnMount={false}
      /* Through the shared mapper: a form-level refusal can be zod's generated
         default or a server sentence, neither of which bare `t` can cover
         key-by-key (audit M1). Authored copy still resolves through the
         catalog inside `fieldErrorText`. */
      title={form.formError ? fieldErrorText(form.formError, t) : undefined}
      count={names.length}
      issues={names.flatMap((name) => {
        // Each link names the field it goes to. The reason is already on the
        // field's own line, wired through `aria-describedby`; repeating it in
        // the link would say every message twice. A field the summary cannot
        // name (a control not rendered through `<Field>`) is still counted,
        // and its message stays on the control.
        const label = form.labelFor(name)
        return label ? [{ fieldId: fieldId(form.id, name), message: t(label) }] : []
      })}
    />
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
  // `loading`, not `disabled`: a submit in flight is busy, not forbidden. The
  // button keeps its fill and width, announces aria-busy/aria-disabled, and
  // swallows the second click until the first save has answered.
  return (
    <Button type="submit" size="lg" loading={form.pending}>
      {children}
      {form.pending ? t('Saving...') : t(label ?? 'Save Changes')}
    </Button>
  )
}
