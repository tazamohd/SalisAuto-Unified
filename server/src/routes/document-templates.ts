/** `POST /document-templates/preview` — a template's text rendered with
 *  **sample** values (BLK-013, Templates).
 *
 *  The collection itself (`documentTemplates`, `registry.ts`) is the generic
 *  list/detail/create/update/delete, with the per-kind placeholder allowlist
 *  enforced by its writer. This endpoint is the one thing it cannot do: show
 *  what a draft would look like before it is saved.
 *
 *  **It never renders a real record.** The only values it substitutes are the
 *  contract's `TEMPLATE_SAMPLE_VALUES`, every one of which is bracketed
 *  `[Sample]` / `[مثال]`, and the response is labelled `preview: true`. A
 *  preview that pulled a real customer's name and invoice total would be a
 *  document-rendering path in disguise, and nothing in this build renders a
 *  real invoice, estimate or message from a stored template yet — the screen
 *  says that plainly.
 *
 *  Unknown and malformed placeholders are *reported*, not refused: the point
 *  of a preview is to show the author what is wrong. The save path refuses
 *  them. Gated on `admin:v`, the collection's own module; it reads nothing
 *  from the database.
 */
import type { FastifyInstance } from 'fastify'
import {
  checkTemplatePlaceholders,
  renderTemplate,
  TEMPLATE_SAMPLE_VALUES,
  templatePreviewBody,
  type TemplatePreview,
} from '@salis/contract'
import { badRequest } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'

export function registerDocumentTemplateRoutes(app: FastifyInstance): void {
  app.post('/document-templates/preview', async (request): Promise<TemplatePreview> => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'v')
    const parsed = templatePreviewBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid preview request.', issue?.path.join('.'))
    }
    const { kind, locale, body, subject } = parsed.data
    const samples = TEMPLATE_SAMPLE_VALUES[locale]
    const check = checkTemplatePlaceholders(kind, `${subject ?? ''}\n${body}`)
    /* Only this kind's allowlisted names are substituted; an unknown name is
     * left as written so the author sees exactly which one is wrong. */
    const allowed = Object.fromEntries(
      check.used.filter((name) => !check.unknown.includes(name)).map((name) => [name, samples[name] ?? name]),
    )
    return {
      preview: true,
      kind,
      locale,
      subject: kind === 'email' && subject ? renderTemplate(subject, allowed) : null,
      body: renderTemplate(body, allowed),
      used: check.used,
      unknown: check.unknown,
      malformed: check.malformed,
    }
  })
}
