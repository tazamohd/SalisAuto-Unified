import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { useModal } from '../Modal'
import { usePreferences } from '@/providers/PreferencesProvider'
import { apiMessage, zodErrorsByField, type ErrorLanguage, type ZodIssue } from '@/lib/errorMessage'

/** Thrown by a submit handler to move a server rejection onto the fields that
 *  caused it. Anything else that throws becomes a form-level message, because a
 *  failure with no field to attach to still has to be visible. */
export class ServerValidationError extends Error {
  readonly fields: Record<string, string>

  constructor(fields: Record<string, string>, message?: string) {
    super(message ?? 'The server rejected this submission.')
    this.name = 'ServerValidationError'
    this.fields = fields
  }
}

export interface ZodForm<TValues extends Record<string, unknown>> {
  /** Stable prefix for every control's `id` — also what focus-first-error uses. */
  id: string
  values: TValues
  /** Field messages, from zod or from the server. */
  errors: Record<string, string>
  /** Fields the user has left at least once. Errors stay hidden until then. */
  touched: Record<string, boolean>
  /** Fields that differ from the values the form opened with. */
  dirtyFields: Record<string, boolean>
  /** True once any field differs from its initial value. */
  dirty: boolean
  /** True while `onSubmit` is in flight — the submit button is disabled. */
  pending: boolean
  /** True after the first submit attempt; errors then show without a blur. */
  submitted: boolean
  /** True once valid values were handed to `onSubmit`. A submit the schema
   *  refused sent nothing, so it does not count. */
  sent: boolean
  /** A rejection that belongs to the form rather than to one field. */
  formError: string | null
  setValue: <TName extends keyof TValues & string>(name: TName, value: TValues[TName]) => void
  markTouched: (name: string) => void
  submit: (event?: FormEvent) => void
  /** Back to `initial`, or to `next` when the record was saved and reloaded. */
  reset: (next?: TValues) => void
  /** A `Field` calls this on mount, so a refused submit only moves focus to a
   *  name that actually rendered one — never to a zod issue path with no
   *  matching control on screen. Returns the unregister function for the
   *  effect's cleanup. `label` is the field's English label, kept so the
   *  error summary can name the field it links to. */
  registerField: (name: string, label?: string) => () => void
  /** The label a rendered `Field` registered for `name`, if any. */
  labelFor: (name: string) => string | undefined
}

/** Two values count as the same when they are the same scalar, or arrays with
 *  the same members — enough for dirty tracking over the field kinds below. */
function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => Object.is(item, b[index]))
  }
  return Object.is(a, b)
}

/** Structurally typed (not z.ZodError): zod 4's generics tie a schema's input
 *  type to its internals, which made every `useZodForm` call site a type
 *  error. The hook only ever needs safeParse and the issues. */
interface ZodishError {
  issues: ZodIssue[]
}

/** The messages a failed parse leaves behind, in the session's language.
 *
 *  A zod issue arrives in English — "Too small: expected string to have >=6
 *  characters" — and an Arabic session would read that English inside an
 *  Arabic form. The shape of the issue says which sentence it is, so the
 *  translation is made from the shape and not from the text. */
function errorsFromZod(
  error: ZodishError,
  language: ErrorLanguage,
): { fields: Record<string, string>; form: string | null } {
  return zodErrorsByField(error.issues, language)
}

export function useZodForm<TIn extends Record<string, unknown>, TOut>(options: {
  schema: { safeParse(values: NoInfer<TIn>): { success: true; data: TOut } | { success: false; error: ZodishError } }
  initial: TIn
  /** Throw `ServerValidationError` to attach a rejection to specific fields. */
  onSubmit: (values: TOut) => void | Promise<void>
}): ZodForm<TIn> {
  const { schema, initial, onSubmit } = options
  const { language } = usePreferences()
  const id = useId()
  const [values, setValues] = useState<TIn>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [pending, setPending] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [sent, setSent] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // The baseline dirty is measured against. State rather than a ref: a
  // successful save re-baselines, and the form has to *re-render* clean —
  // a mutated ref would leave the guard armed over no unsaved edits.
  const [baseline, setBaseline] = useState<TIn>(initial)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // Latest handler without re-creating `submit` on every render of the caller.
  const submitHandler = useRef(onSubmit)
  submitHandler.current = onSubmit

  // Which field names actually have a rendered `Field` right now — so a zod
  // issue path that names something off-screen (a schema key with no matching
  // control, a nested/array path a form of flat fields never expected) can be
  // told apart from a real, displayed one.
  // Name → English label of every Field on screen ('' when it gave none).
  const registeredFields = useRef<Map<string, string>>(new Map())
  const registerField = useCallback((name: string, label = '') => {
    registeredFields.current.set(name, label)
    return () => {
      registeredFields.current.delete(name)
    }
  }, [])
  const labelFor = useCallback((name: string) => registeredFields.current.get(name) || undefined, [])

  const dirtyFields = useMemo(() => {
    const out: Record<string, boolean> = {}
    for (const key of Object.keys(values)) {
      if (!sameValue(values[key], baseline[key])) out[key] = true
    }
    return out
  }, [values, baseline])
  const dirty = Object.keys(dirtyFields).length > 0

  const setValue = useCallback<ZodForm<TIn>['setValue']>((name, value) => {
    setValues((current) => ({ ...current, [name]: value }))
    // A field the user is fixing must stop shouting as soon as it is valid
    // again, not at the next submit.
    setErrors((current) => {
      if (!(name in current)) return current
      const next = { ...current }
      delete next[name]
      return next
    })
  }, [])

  const markTouched = useCallback((name: string) => {
    setTouched((current) => (current[name] ? current : { ...current, [name]: true }))
  }, [])

  const reset = useCallback(
    (next?: TIn) => {
      const target = next ?? baseline
      setBaseline(target)
      setValues(target)
      setErrors({})
      setTouched({})
      setSubmitted(false)
      setSent(false)
      setFormError(null)
    },
    [baseline]
  )

  const submit = useCallback(
    (event?: FormEvent) => {
      event?.preventDefault()
      setSubmitted(true)
      setFormError(null)

      const parsed = schema.safeParse(values)
      if (!parsed.success) {
        const mapped = errorsFromZod(parsed.error, language)
        setErrors(mapped.fields)
        setFormError(mapped.form)
        // Only move focus to a name a `Field` actually rendered. Some screens
        // read `form.errors[name]` themselves for a field with no `<Field>` —
        // an array-level error over a hand-rolled table, e.g.
        // InvoiceCreate.tsx's `lines` — so a name being unregistered does not
        // mean its message is unseen, only that this generic focus step has
        // nowhere on the DOM to send focus. Without this filter, an
        // unregistered name sorting first in iteration order could silently
        // eat the focus move a *registered* field's error was owed.
        focusFirstError(
          id,
          Object.keys(mapped.fields).filter((name) => registeredFields.current.has(name))
        )
        return
      }

      setErrors({})
      setSent(true)
      const outcome = submitHandler.current(parsed.data)
      if (!(outcome instanceof Promise)) {
        setBaseline(values)
        return
      }

      setPending(true)
      outcome
        .then(() => {
          if (!alive.current) return
          // Saved: these values are the new clean state, so the unsaved-changes
          // guard stands down.
          setBaseline(values)
        })
        .catch((error: unknown) => {
          if (!alive.current) return
          if (error instanceof ServerValidationError) {
            setErrors(error.fields)
            setFormError(Object.keys(error.fields).length ? null : error.message)
            focusFirstError(id, Object.keys(error.fields))
            return
          }
          setFormError(apiMessage(error instanceof Error ? error.message : 'The request failed.', language))
        })
        .finally(() => {
          if (alive.current) setPending(false)
        })
    },
    [id, language, schema, values]
  )

  useBeforeUnloadGuard(dirty && !pending)

  return {
    id,
    values,
    errors,
    touched,
    dirtyFields,
    dirty,
    pending,
    submitted,
    sent,
    formError,
    setValue,
    markTouched,
    submit,
    reset,
    registerField,
    labelFor,
  }
}

export function fieldId(formId: string, name: string): string {
  return `${formId}-${name}`
}

/** Moves focus to the first field the submit rejected. Without this a keyboard
 *  user has to hunt for the message they cannot see. */
function focusFirstError(formId: string, names: readonly string[]) {
  const first = names[0]
  if (!first) return
  const element = document.getElementById(fieldId(formId, first))
  if (element) element.focus()
}

/** Warns before a reload or a tab close while edits are unsaved. */
export function useBeforeUnloadGuard(active: boolean) {
  useEffect(() => {
    if (!active) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [active])
}

/** In-app half of the unsaved-changes guard: `await confirmDiscard()` before
 *  navigating away or closing the dialog a form sits in. Resolves immediately
 *  when there is nothing to lose. Requires a `ModalProvider`. */
export function useUnsavedChangesGuard(dirty: boolean): {
  confirmDiscard: () => Promise<boolean>
} {
  const { confirm } = useModal()
  const { t } = usePreferences()
  useBeforeUnloadGuard(dirty)

  const confirmDiscard = useCallback(async () => {
    if (!dirty) return true
    return confirm({
      title: t('Discard your changes?'),
      description: t('This form has edits that have not been saved. Leaving now loses them.'),
      icon: 'AlertTriangle',
      confirmLabel: t('Discard'),
      cancelLabel: t('Keep Editing'),
      destructive: true,
    })
  }, [confirm, dirty, t])

  return { confirmDiscard }
}
