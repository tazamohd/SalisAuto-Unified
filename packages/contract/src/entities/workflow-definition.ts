/** Workflow Builder canvas documents (D-26, `drizzle/0162_workflow_definitions.sql`).
 *
 *  Not the runnable approval chains — those live in `workflow.ts`
 *  (`workflow_builder` + the runner, `steps` pinned by `workflowSteps`). This
 *  collection is the builder screen's save-anything store: `definition` is
 *  whatever the canvas drew, persisted and returned exactly as sent, so a
 *  workflow built in the UI survives a reload. Nothing executes a row of this
 *  collection, which is why `definition` is deliberately schemaless and why a
 *  row may be deleted outright.
 *
 *  `status` is a display label, capitalised as the screen shows it, not the
 *  runner's `draft/active/archived` lifecycle: activating a runnable chain
 *  stays a `workflow_builder` decision with its single-active and
 *  activatability checks; renaming this label enforces nothing. */
import { z } from 'zod'

export const workflowDefinitionStatus = z.enum(['Draft', 'Active', 'Archived'])
export type WorkflowDefinitionStatus = z.infer<typeof workflowDefinitionStatus>

const fields = {
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  status: workflowDefinitionStatus.optional(),
  /** The canvas document. Any JSON object is accepted and round-tripped
   *  exactly; a shape invented here would refuse the designs the future canvas
   *  produces (the same reasoning 0083 recorded for `workflow_builder.steps`). */
  definition: z.record(z.string(), z.unknown()).optional(),
}

/** Not `.strict()`: these go through the generic collection router, which
 *  reads `_version` beside the validated fields — the same reason
 *  `departmentCreate` and the other generic-collection schemas are plain
 *  objects. */
export const workflowDefinitionCreate = z.object(fields)
export type WorkflowDefinitionCreate = z.infer<typeof workflowDefinitionCreate>

export const workflowDefinitionUpdate = z.object({
  name: fields.name.optional(),
  description: fields.description.nullable().optional(),
  status: workflowDefinitionStatus.optional(),
  definition: fields.definition,
})
export type WorkflowDefinitionUpdate = z.infer<typeof workflowDefinitionUpdate>
