/** Identity verification — our own shapes (GV-01, register row G-01).
 *
 *  Nafath, Yakeen and Absher-style identity checks are not available to this
 *  product: no access has been applied for, no credentials exist, and no
 *  specification has been read. What this file fixes is the *shape of the
 *  answer* an identity check gives, so that the day access is granted the only
 *  thing missing is one vendor mapping file.
 *
 *  Everything here is **ours**. None of these enum values, field names or
 *  formats is an authority's: they were chosen to describe what this product
 *  needs to know, precisely so that a provider's own vocabulary stays confined
 *  to the adapter that translates it. A reader looking for Nafath's field names
 *  will not find them here, and that is the point — see
 *  `docs/gov-access/identity-verification.md` for the questions the official
 *  specification still has to answer.
 *
 *  Four states and no fifth:
 *
 *   - `pending` — a request exists and nobody has answered it yet;
 *   - `verified` — a provider answered yes, and said so with a reference;
 *   - `failed` — a provider answered no;
 *   - `expired` — nobody answered in time, so the request is closed unanswered.
 *
 *  `pending` and `expired` are both "we do not know", kept apart because a
 *  request still in flight and a request that timed out need different
 *  handling. Neither is ever rendered as a pass.
 *
 *  **`verified` cannot be constructed without a provider's answer.** The result
 *  schema refuses a `verified` with no `providerReference` and no `verifiedAt`
 *  (`identityVerificationResult` below), so the state that grants someone
 *  standing is unreachable for any code path that has not been told yes by
 *  something outside this system. That is a type- and parse-level guarantee,
 *  not a convention a future route is asked to remember.
 */
import { z } from 'zod'
import { isoDateTime, nonEmpty, ulid } from '../primitives'
import { localizedMessage } from './document-verification'

/** Why we are asking. A purpose is not decoration: PDPL consent is recorded
 *  per purpose, and a consent given for one does not authorize another.
 *
 *  The three the brief names, and nothing speculative beyond them:
 *
 *   - `customer_signup` — a customer proving who they are as they sign up;
 *   - `driver_licence_check` — MM-01's driver record, licence and iqama;
 *   - `employee_iqama_check` — GL-11's employee iqama.
 *
 *  Adding a fourth means recording a fresh consent purpose for it, which is
 *  why this is a closed enum rather than free text. */
export const IDENTITY_VERIFICATION_PURPOSES = [
  'customer_signup',
  'driver_licence_check',
  'employee_iqama_check',
] as const

export const identityVerificationPurpose = z.enum(IDENTITY_VERIFICATION_PURPOSES)
export type IdentityVerificationPurpose = z.infer<typeof identityVerificationPurpose>

/** The consent purpose string a request is checked against before it is
 *  created. One definition, so the consent register, the route and the port
 *  cannot disagree about the wording of the thing that authorizes the check.
 *
 *  OC-03 owns the register this is looked up in. It does not exist yet, which
 *  is why no route in this repository creates a request — see the port. */
export const IDENTITY_VERIFICATION_CONSENT_PURPOSE = 'identity verification'

/** Whose identity. A customer, a driver, an employee — the three subjects the
 *  named use cases have between them. */
export const identityVerificationSubjectType = z.enum(['customer', 'driver', 'employee'])
export type IdentityVerificationSubjectType = z.infer<typeof identityVerificationSubjectType>

/** Which kind of number the person is identified by.
 *
 *  **Ours, not an authority's codes.** A Saudi national ID and a resident's
 *  iqama are different documents issued to different people, and a check that
 *  conflated them would ask the wrong authority the wrong question. `passport`
 *  is here because a visitor has neither. The numeric formats are deliberately
 *  not validated beyond a length bound: the rules differ by document and this
 *  system does not guess one. */
export const identityDocumentType = z.enum(['national_id', 'iqama', 'passport'])
export type IdentityDocumentType = z.infer<typeof identityDocumentType>

/** The states a request can be in. See the file header: four, and `verified`
 *  is reachable only with a provider's reference behind it. */
export const identityVerificationStatus = z.enum(['pending', 'verified', 'failed', 'expired'])
export type IdentityVerificationStatus = z.infer<typeof identityVerificationStatus>

/* ------------------------------------------------------------ the subject */

/** Who is being checked, as this product knows them.
 *
 *  `documentNumber` is the one field here that is a national ID or an iqama in
 *  the clear. It is accepted at the boundary and must be sealed with the OC-02
 *  helper before it is stored; the port's doc comment says so, and the table
 *  that will hold it does not exist yet. Nothing in this package stores
 *  anything, so there is no encrypted form to model here — only the plaintext
 *  shape a caller hands in. */
export const identityVerificationSubject = z.object({
  type: identityVerificationSubjectType,
  /** The customer, driver or employee row this check is about. Resolved inside
   *  the caller's own RLS context by whichever route eventually does this, so a
   *  cross-tenant id is a 404 rather than a foreign row. */
  id: ulid,
  /** The name as this product holds it — what a provider's answer is compared
   *  *against*, never evidence in itself. */
  knownName: nonEmpty.max(200),
  documentType: identityDocumentType,
  /** The number as the person gave it. Bounded, not formatted: see
   *  `identityDocumentType`. */
  documentNumber: nonEmpty.max(40),
})

export type IdentityVerificationSubject = z.infer<typeof identityVerificationSubject>

/* ------------------------------------------------------------ the request */

/** Starting a check. What a caller supplies; the server adds the rest. */
export const identityVerificationRequestCreate = z.object({
  subject: identityVerificationSubject,
  purpose: identityVerificationPurpose,
  /** The recorded PDPL consent that authorizes this check, for this subject and
   *  the `identity verification` purpose.
   *
   *  **Required, and required to be real.** A request with no consent behind it
   *  is the thing PDPL does not permit, so this is not optional and not
   *  nullable. The route that eventually creates a request resolves this id
   *  against OC-03's consent register and refuses when it does not resolve, has
   *  been withdrawn, or was granted for a different purpose or subject. */
  consentId: ulid,
})

export type IdentityVerificationRequestCreate = z.infer<typeof identityVerificationRequestCreate>

/** A request as a reader receives it. No `documentNumber`: the number the
 *  person gave is not echoed back out of the system that sealed it. */
export const identityVerificationRequestRow = z.object({
  id: ulid,
  subjectType: identityVerificationSubjectType,
  subjectId: ulid,
  purpose: identityVerificationPurpose,
  documentType: identityDocumentType,
  /** The last digits of the number, for a person checking they typed the right
   *  one. A mask is not a credential. */
  documentNumberMasked: z.string(),
  status: identityVerificationStatus,
  /** Which provider was asked. Null while no provider has been chosen — which
   *  is every request today, because none is configured. */
  provider: z.string().nullable(),
  consentId: ulid,
  createdAt: isoDateTime,
  /** When this request stops being answerable. A request that passes it is
   *  `expired`, never quietly left `pending`. */
  expiresAt: isoDateTime,
})

export type IdentityVerificationRequestRow = z.infer<typeof identityVerificationRequestRow>

/* ------------------------------------------------------------- the result */

/** What a check concluded, and on whose word.
 *
 *  The `superRefine` is the invariant the whole task exists to protect: a
 *  `verified` result must name the provider's own reference and the moment the
 *  provider answered. A result assembled by this system alone cannot satisfy
 *  that, so "verified" cannot be forged by a bug, a default, or a future route
 *  that forgets — it fails to parse.
 *
 *  `failed` is the mirror: it must say why, because an unexplained refusal is
 *  the one answer a person cannot act on or appeal. */
export const identityVerificationResult = z
  .object({
    requestId: ulid,
    status: identityVerificationStatus,
    /** The name the provider returned, when it returned one. This — not
     *  `subject.knownName` — is the verified name. Null unless a provider said
     *  it. */
    verifiedName: z.string().max(200).nullable(),
    /** Which document the provider actually checked. Null until one answers. */
    verifiedDocumentType: identityDocumentType.nullable(),
    /** The provider's own reference for its answer: the thing that makes the
     *  answer traceable back to them in a dispute. Null for every status but
     *  `verified`, and never null for `verified`. */
    providerReference: z.string().max(160).nullable(),
    /** When the provider answered. Null until one does. */
    verifiedAt: isoDateTime.nullable(),
    /** Why, for a `failed`. Required there, free text elsewhere. */
    reason: z.string().max(500).nullable(),
  })
  .superRefine((value, ctx) => {
    if (value.status === 'verified') {
      if (!value.providerReference) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['providerReference'],
          message: 'a verified result must carry the provider reference that answered it',
        })
      }
      if (!value.verifiedAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['verifiedAt'],
          message: 'a verified result must carry the time the provider answered',
        })
      }
      return
    }
    if (value.providerReference || value.verifiedAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['providerReference'],
        message: 'only a verified result carries a provider reference and an answer time',
      })
    }
    if (value.status === 'failed' && !value.reason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['reason'],
        message: 'a failed result must say why',
      })
    }
  })

export type IdentityVerificationResult = z.infer<typeof identityVerificationResult>

/* --------------------------------------------------------- the boundary */

/** The provider statuses the Integration Center tracks, in the wording the
 *  admin screen shows.
 *
 *  V5-03 owns these rows; this is the vocabulary GV-01 reads, named here so the
 *  port and the eventual screen agree on it. Only `live` may run a real check.
 *  `sandbox` reaches a provider's test environment, whose answers are not
 *  evidence about a real person and are never written as a `verified` result
 *  about one. */
export const identityProviderConnectionStatus = z.enum(['not_connected', 'needs_credentials', 'sandbox', 'live'])
export type IdentityProviderConnectionStatus = z.infer<typeof identityProviderConnectionStatus>

/** One unmet precondition, in both languages — a row of the "what is still
 *  needed" checklist the admin screen shows. */
export const identityVerificationRequirement = z.object({
  /** A stable key a client can test against, rather than matching prose. */
  key: nonEmpty.max(64),
  label: localizedMessage,
  /** Whether this one is satisfied. The checklist shows both halves: a list of
   *  only the failures does not tell an admin how far along they are. */
  met: z.boolean(),
})

export type IdentityVerificationRequirement = z.infer<typeof identityVerificationRequirement>

/** Whether an identity check can be run at all, and if not, what would change
 *  that.
 *
 *  This is the seam. The server knows which integrations are configured; the
 *  screen renders this and keeps its Verify button disabled with the reason
 *  beside it, because a disabled control with no explanation reads as a bug. */
export const identityVerificationAvailability = z.object({
  /** False until a provider adapter is registered **and** its Integration
   *  Center row is `live`. Nothing in this repository sets it true. The day
   *  something does, an authority has actually answered. */
  available: z.boolean(),
  /** The port a future adapter implements — one name shared by the screen, the
   *  API catalogue and `docs/gov-access/REGISTER.md`. */
  port: z.literal('IdentityVerifier'),
  /** The register's integration key for row G-01. */
  integration: z.string(),
  /** The error code the refusal carries, so a client keys on this and not on a
   *  message string. */
  code: z.literal('external_dependency_unavailable'),
  message: localizedMessage,
  /** The doc holding the open questions. */
  doc: z.string(),
  /** Per provider, as the Integration Center has it. Empty today. */
  providers: z.array(
    z.object({
      provider: nonEmpty.max(64),
      status: identityProviderConnectionStatus,
      /** `sandbox` · `live` — which of a provider's environments this row
       *  points at. Null while nothing is configured. */
      environment: z.string().nullable(),
      requirements: z.array(identityVerificationRequirement),
    }),
  ),
})

export type IdentityVerificationAvailability = z.infer<typeof identityVerificationAvailability>

/** The wording both sides render when identity verification is not configured.
 *
 *  One definition, so the 503's message and the disabled button cannot drift
 *  apart. Deliberately different from the document-verification message: there
 *  is no manual fallback here. A staff member cannot look at a face and
 *  establish an identity the way they can read an expiry date off a card, so
 *  this message does not offer one. */
export const IDENTITY_VERIFICATION_NOT_CONFIGURED_MESSAGE = {
  en: 'Identity verification needs government access, which this workshop does not have yet. Nobody can be marked verified until it is granted.',
  ar: 'يحتاج التحقق من الهوية إلى وصول حكومي لم يُمنح بعد. لا يمكن تحديد أي شخص كمُتحقَّق منه حتى يُمنح هذا الوصول.',
} as const satisfies z.infer<typeof localizedMessage>
