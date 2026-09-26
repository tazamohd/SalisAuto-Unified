/** Writers for the administration collections (BLK-013 wave 2, pack AH):
 *  message templates and document metadata.
 *
 *  Spread into `WRITERS` like `COMPLIANCE_WRITERS`, so the generic router
 *  supplies RBAC (`admin`), tenant RLS, audit and optimistic concurrency. What
 *  is specific here:
 *
 *  - **Templates.** Every `{{placeholder}}` in the subject and body must be one
 *    the template's purpose allows (`TEMPLATE_PLACEHOLDERS`) — nothing could
 *    fill any other, and it would go out verbatim. An email needs a subject; an
 *    SMS or a print template may not carry one; a body fits its channel. A
 *    template starts as a draft; status moves follow
 *    `MESSAGE_TEMPLATE_TRANSITIONS`; only a draft's text may change;
 *    `activatedAt` is derived from the move. "One active template per purpose,
 *    channel and language" is the partial unique index in 0037 — a second
 *    activation is a 409 from the database, not a check here that a concurrent
 *    request could slip past.
 *  - **Documents.** Created only by the multipart upload route, so `create` is
 *    `z.never()`; a `PATCH` edits metadata, never the bytes.
 *
 *  Templates are org-owned: `branchId` is written null, so every branch's
 *  manager reads the same set rather than only the one whose owner happened to
 *  be signed in to a branch when writing it.
 */
import { z } from 'zod'
import {
  MESSAGE_TEMPLATE_TRANSITIONS,
  TEMPLATE_BODY_MAX,
  documentUpdate,
  messageTemplateCreate,
  messageTemplateUpdate,
  transitionAllowed,
  unknownPlaceholders,
  type MessageTemplateChannel,
  type MessageTemplatePurpose,
  type MessageTemplateStatus,
} from '@salis/contract'
import { randomCode } from './compliance-writers'
import { ruleViolated } from './http/errors'
import type { Writer } from './writers'

function checkTemplateText(
  purpose: MessageTemplatePurpose,
  channel: MessageTemplateChannel,
  subject: string | null,
  body: string,
): void {
  const unknown = unknownPlaceholders(purpose, `${subject ?? ''}\n${body}`)
  if (unknown.length > 0) {
    throw ruleViolated(
      `Unknown placeholder${unknown.length > 1 ? 's' : ''} for a ${purpose} template: ${unknown
        .map((name) => `{{${name}}}`)
        .join(', ')}.`,
      'body',
    )
  }
  if (channel === 'email' && !(subject && subject.trim())) {
    throw ruleViolated('An email template needs a subject.', 'subject')
  }
  if (channel !== 'email' && subject && subject.trim()) {
    throw ruleViolated(`A ${channel} template has no subject.`, 'subject')
  }
  const max = TEMPLATE_BODY_MAX[channel]
  if (body.length > max) {
    throw ruleViolated(`A ${channel} template body may not exceed ${max} characters.`, 'body')
  }
}

export const ADMIN_WRITERS: Readonly<Record<string, Writer>> = {
  messageTemplates: {
    create: messageTemplateCreate,
    update: messageTemplateUpdate,
    async toColumns(input, _ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        const subject = typeof value.subject === 'string' && value.subject.trim() ? value.subject : null
        checkTemplateText(
          value.purpose as MessageTemplatePurpose,
          value.channel as MessageTemplateChannel,
          subject,
          String(value.body),
        )
        value.subject = subject
        value.code = randomCode('TPL')
        value.status = 'draft'
        value.branchId = null
        return value
      }

      const from = existing.status as MessageTemplateStatus
      const to = (value.status ?? from) as MessageTemplateStatus
      if (to !== from) {
        if (!(to in MESSAGE_TEMPLATE_TRANSITIONS)) throw ruleViolated(`"${to}" is not a template status.`, 'status')
        if (!transitionAllowed(MESSAGE_TEMPLATE_TRANSITIONS, from, to)) {
          throw ruleViolated(`A template that is ${from} cannot move to ${to}.`, 'status')
        }
      }

      const editsText = value.body !== undefined || value.subject !== undefined || value.name !== undefined
      /* The text of an active template is what goes out; edit it by taking it
       * back to draft first. The edit and that move may arrive together. */
      if (editsText && from !== 'draft' && to !== 'draft') {
        throw ruleViolated('Only a draft template can be edited — move it back to draft first.', 'status')
      }

      const subject =
        value.subject !== undefined
          ? typeof value.subject === 'string' && value.subject.trim()
            ? value.subject
            : null
          : ((existing.subject as string | null) ?? null)
      const body = (value.body as string | undefined) ?? String(existing.body)
      /* Re-checked on every change, and on activation even with no text change:
       * the allowed list may have narrowed since the draft was written. */
      if (editsText || to === 'active') {
        checkTemplateText(
          existing.purpose as MessageTemplatePurpose,
          existing.channel as MessageTemplateChannel,
          subject,
          body,
        )
      }
      if (value.subject !== undefined) value.subject = subject
      if (to !== from) value.activatedAt = to === 'active' ? new Date() : null
      return value
    },
  },

  documents: {
    create: z.never(),
    update: documentUpdate,
    async toColumns(input) {
      return { ...input }
    },
  },
}
