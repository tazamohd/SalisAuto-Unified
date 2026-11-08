import { createContext, useContext, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Button } from '../Button'
import { Icon } from '../Icon'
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

/** The design's orange summary banner, above the fields it refers to. Renders
 *  nothing until a submit has actually been refused. */
export function FormErrorSummary() {
  const { t } = usePreferences()
  const form = useFormContext()
  const count = Object.keys(form.errors).length
  if (!form.submitted || (!count && !form.formError)) return null

  // The rejected names that have a `Field` of their own, and so an element to
  // link to. Resolved before the JSX so the empty case is a plain check.
  const linkable = Object.keys(form.errors)
    .map((name) => [name, form.fieldLabel(name)] as const)
    .filter((entry): entry is readonly [string, string] => Boolean(entry[1]))

  return (
    // 2px orange rule on the solid orange tint, with ink text — the artboard's
    // treatment, where this was a 1px 30 %-opacity border on a 6 % wash. The
    // summary is the one thing on a refused form that has to be impossible to
    // miss, and `role="alert"` only helps the user who cannot see it.
    //
    // `tabIndex={-1}` makes it a focus target without putting it in the tab
    // order. `useZodForm` already moves focus to the first rejected *field* on
    // submit, which is the better landing place, so nothing focuses this
    // automatically; it is here so the banner can be reached programmatically
    // and linked to.
    <div
      role="alert"
      id={`${form.id}-errors`}
      tabIndex={-1}
      className="flex flex-col gap-2 rounded-lg border-2 border-salis-orange bg-orange-tint p-4 text-salis-orange-ink"
    >
      <p className="flex items-center gap-2 font-action text-[15px] font-bold">
        <Icon name="AlertTriangle" size={18} className="flex-shrink-0" />
        {form.formError ?? t('Check the highlighted fields')}
      </p>
      {count ? (
        // The count is a numeral, not part of the sentence — interpolating it
        // into a translated string would break the moment Arabic reorders it.
        <p className="text-sm">
          <span dir="ltr" className="font-mono">
            {count}
          </span>{' '}
          {t('fields need attention before this form can be saved.')}
        </p>
      ) : null}
      {/* One link per rejected field, as drawn. This is the part that made the
          banner worth having: on a long form, "check the highlighted fields"
          sends the user hunting, while a list of links is the way to each one.
          The href is the control's own id, so the browser moves focus there
          with no handler.

          The link text is the field's *label*, not its error message. The
          artboard lists a short statement of what is wrong in the summary and
          the fix inline on the field, in different words — but a form here has
          exactly one message per field, so using it in both places would print
          the same sentence twice on screen, which is the duplication the
          artboard's two registers exist to avoid. The label names the field to
          go to, the inline message explains it, and nothing is invented.

          Only names a `Field` registered get a link. A screen that renders its
          own control and reads `form.errors[name]` itself — the booking
          screen's vehicle chips, an invoice's line-item array — has no element
          carrying `fieldId`, so a link for it would scroll nowhere, and that
          screen is already printing the message next to its own control. Those
          errors still count toward the total above; they just are not offered
          as a destination. */}
      {linkable.length ? (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {linkable.map(([name, label]) => (
            <li key={name}>
              <a
                href={`#${fieldId(form.id, name)}`}
                className="text-sm text-salis-orange-ink underline"
              >
                {t(label)}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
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
  // `loading`, not `disabled`. A submit in flight is busy, not forbidden: the
  // artboard keeps the orange fill and puts a spinner on it, where `disabled`
  // greyed the button to the chip fill the moment you pressed it. Button's
  // `loading` also keeps the width, so the row does not shift as the label
  // changes from "Save Changes" to "Saving…".
  return (
    <Button type="submit" size="lg" loading={form.pending} loadingLabel={t('Saving...')}>
      {children}
      {t(label ?? 'Save Changes')}
    </Button>
  )
}
