/** The public half of becoming a partner - no session exists yet.
 *
 *    POST /public/partner-applications/registry-lookup   the "fetch data" step
 *    POST /public/partner-applications                   kind + organization details
 *    GET  /public/partner-applications/:id               the applicant's status view
 *    POST /public/partner-applications/:id/documents     one required document
 *    POST /public/partner-applications/:id/submit        send for review
 *    GET  /public/partner-invites/:token                 preview a team invite
 *    POST /public/partner-invites/:token/accept          choose a password
 *
 *  Authorised by a bearer secret the caller holds (the application token, sent
 *  as `x-application-token`; the invite token in the path), never by a value
 *  they assert. All of it runs on the authentication plane through
 *  `auth/partner-onboarding.ts`; this file holds no database access of its own.
 *  Rate-limited per IP, tighter than the authenticated API: nothing here is a
 *  thing a person does hundreds of times a minute. The responses carry no
 *  other applicant's data, and a wrong id and a wrong token are one 404.
 *
 *  The registry step is the government boundary: it asks OUR port
 *  (`CommercialRegistryVerifier`, register row G-05). With no adapter
 *  registered it answers 503 with the reason in both languages, and the form
 *  keeps working by hand - the operator verifies the registration from the
 *  uploaded papers.
 */
import { z } from 'zod'
import type { FastifyInstance } from 'fastify'
import {
  PARTNER_APPLICATION_TOKEN_HEADER,
  partnerApplicationCreate,
  partnerDocumentType,
  partnerInviteAccept,
  partnerRegistryLookup,
  type PartnerRegistryLookupResult,
  ulid as ulidSchema,
} from '@salis/contract'
import { DOCUMENT_MAX_BYTES } from '@salis/contract'
import type { PartnerOnboarding } from '../auth/partner-onboarding'
import { commercialRegistryVerifierFor } from '../gov/ports/commercial-registry'
import { GovAccessNotConfigured } from '../gov/ports/document-verifier'
import { badRequest, externalDependencyUnavailable, notFound } from '../http/errors'
import { metaOf } from '../http/context'
import type { DocumentStore } from '../storage/documents'

export interface PartnerPublicDeps {
  onboarding: PartnerOnboarding
  documentStore: DocumentStore
}

/** Per IP, per minute. */
export const PARTNER_PUBLIC_RATE_LIMIT = 60
const LOOKUP_RATE_LIMIT = 20

function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data
}

function tokenOf(headers: Record<string, unknown>): string {
  const raw = headers[PARTNER_APPLICATION_TOKEN_HEADER]
  const token = Array.isArray(raw) ? raw[0] : raw
  if (typeof token !== 'string' || token.length < 20 || token.length > 128) throw notFound('Application')
  return token
}

function idOf(params: unknown): string {
  const parsed = ulidSchema.safeParse((params as { id?: string }).id ?? '')
  if (!parsed.success) throw notFound('Application')
  return parsed.data
}

function inviteTokenOf(params: unknown): string {
  const token = (params as { token?: string }).token ?? ''
  if (token.length < 20 || token.length > 128) throw notFound('Invitation')
  return token
}

export function registerPartnerPublicRoutes(app: FastifyInstance, deps: PartnerPublicDeps): void {
  const limited = (max: number) => ({ config: { rateLimit: { max, timeWindow: '1 minute' } } })

  app.post('/public/partner-applications/registry-lookup', limited(LOOKUP_RATE_LIMIT), async (request) => {
    const input = parse(partnerRegistryLookup, request.body)
    try {
      const record = await commercialRegistryVerifierFor('gov_api').check({
        crNumber: input.crNumber,
        legalName: input.name ?? '',
        orgId: '',
      })
      const result: PartnerRegistryLookupResult = {
        registeredName: record.registeredName,
        standing: record.standing,
        issuedOn: record.issuedOn,
        expiresOn: record.expiresOn,
        checkedAt: record.checkedAt,
      }
      return result
    } catch (cause) {
      if (cause instanceof GovAccessNotConfigured) {
        throw externalDependencyUnavailable(cause.messageEn, { en: cause.messageEn, ar: cause.messageAr })
      }
      throw cause
    }
  })

  app.post('/public/partner-applications', limited(PARTNER_PUBLIC_RATE_LIMIT), async (request, reply) => {
    const input = parse(partnerApplicationCreate, request.body)
    const created = await deps.onboarding.createApplication(input, metaOf(request))
    return reply.code(201).send(created)
  })

  app.get('/public/partner-applications/:id', limited(PARTNER_PUBLIC_RATE_LIMIT), async (request) => {
    return { application: await deps.onboarding.getApplication(idOf(request.params), tokenOf(request.headers)) }
  })

  app.post('/public/partner-applications/:id/documents', limited(PARTNER_PUBLIC_RATE_LIMIT), async (request, reply) => {
    const id = idOf(request.params)
    const token = tokenOf(request.headers)
    const type = parse(z.object({ type: partnerDocumentType }), request.query).type
    // The token is checked BEFORE any byte is read or written: a stranger's
    // upload never reaches the disk.
    await deps.onboarding.getApplication(id, token)

    const file = await request.file({ limits: { fileSize: DOCUMENT_MAX_BYTES + 1, files: 1 } })
    if (!file) throw badRequest('Expected a multipart file upload in field "file".', 'file')
    let bytes: Buffer
    try {
      bytes = await file.toBuffer()
    } catch (cause) {
      if ((cause as { code?: string }).code === 'FST_REQ_FILE_TOO_LARGE') {
        throw badRequest(`A document may not exceed ${Math.round(DOCUMENT_MAX_BYTES / (1024 * 1024))} MB.`, 'file')
      }
      throw cause
    }
    const saved = await deps.documentStore.save({
      orgId: `partner-applications/${id}`,
      declaredMime: file.mimetype,
      bytes,
    })
    try {
      const attached = await deps.onboarding.attachDocument(id, token, {
        type,
        fileName: (file.filename || 'document').replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(0, 200),
        contentType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
        storageKey: saved.storageKey,
        sha256: saved.sha256,
      })
      if (attached.replacedStorageKey) await deps.documentStore.remove(attached.replacedStorageKey)
      return reply.code(201).send({ application: attached.application })
    } catch (cause) {
      await deps.documentStore.remove(saved.storageKey)
      throw cause
    }
  })

  app.post('/public/partner-applications/:id/submit', limited(PARTNER_PUBLIC_RATE_LIMIT), async (request) => {
    return { application: await deps.onboarding.submitApplication(idOf(request.params), tokenOf(request.headers)) }
  })

  app.get('/public/partner-invites/:token', limited(PARTNER_PUBLIC_RATE_LIMIT), async (request) => {
    return { invite: await deps.onboarding.previewInvite(inviteTokenOf(request.params)) }
  })

  app.post('/public/partner-invites/:token/accept', limited(PARTNER_PUBLIC_RATE_LIMIT), async (request, reply) => {
    const input = parse(partnerInviteAccept, request.body)
    const result = await deps.onboarding.acceptInvite(inviteTokenOf(request.params), input, metaOf(request))
    return reply.code(201).send(result)
  })
}
