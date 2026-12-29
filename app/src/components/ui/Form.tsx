/** The form system, built on the zod schema that will also guard the endpoint.
 *
 *  One schema is the validator here and the contract there (MASTER_ARCHITECTURE
 *  §Target), so a rule cannot be enforced on one side and forgotten on the
 *  other. What the design's `UI.FormValidation.dc.html` shows statically —
 *  field states, inline messages, a summary banner, a disabled submit — is
 *  behaviour here.
 *
 *  Errors are Action Orange and valid states are blue. The palette has no red
 *  and no green (README §7), so "the border went red" is not a thing this
 *  product can say. */

// The implementation lives in `./form/`, split along its seams; this module is
// the public surface every importer uses, and its exports are unchanged.
export { ServerValidationError, useBeforeUnloadGuard, useUnsavedChangesGuard, useZodForm } from './form/useZodForm'
export type { ZodForm } from './form/useZodForm'
export { Form, FormActions, FormErrorSummary, SubmitButton, useFormContext } from './form/FormElement'
export { Field, VIN_CHECK_DIGIT_MESSAGE } from './form/Field'
export { OtherPlateChoice, PlateField } from './form/PlateField'
export type { FieldKind, FieldOption, FieldProps } from './form/types'
