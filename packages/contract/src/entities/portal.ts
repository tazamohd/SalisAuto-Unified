/** Portals (BLK-013 wave 2, pack AE): the request bodies the customer,
 *  technician and supplier portals send to `server/src/routes/portal.ts`.
 *
 *  Every body here is `.strict()`, and none of them carries an identity. Who
 *  the row belongs to — which customer, which employee, which supplier — is
 *  never read from a request: it comes from the principal, and the database's
 *  `r_self` / `r_own` / `r_external` policies (`drizzle/0014`, `0002`,
 *  `0069_portal_scopes.sql`) refuse any row that is not the caller's own. A
 *  body that tried to name somebody else is a 400 before it reaches them. */
import { z } from 'zod'
import { email, ulid } from '../primitives'

/** A phone number as a person types it: digits with optional `+`, spaces,
 *  hyphens and parentheses. Seven to twenty digits — the length of any real
 *  number, national or international — so a stray keystroke is refused rather
 *  than stored as the number the workshop calls. */
export const portalPhone = z
  .string()
  .trim()
  .max(32)
  .regex(/^\+?[0-9 ()-]+$/, 'digits, spaces, +, - and () only')
  .refine((value) => {
    const digits = value.replace(/\D/g, '').length
    return digits >= 7 && digits <= 20
  }, 'a phone number has 7 to 20 digits')

export const portalLanguage = z.enum(['ar', 'en'])
export type PortalLanguage = z.infer<typeof portalLanguage>

/** `PATCH /portal/customer/profile` — what the customer may change about their
 *  own record. `name`, `phone` and `email` are written to the `customers` row
 *  the login is linked to — the record the workshop reads and calls — and the
 *  rest to the caller's own `portal_contact_prefs` row. The technician's and
 *  the supplier's own routes (`technician-profile.ts`, the supplier overview)
 *  never parse this body: a technician's name is `users.name` and stays on
 *  `PATCH /auth/me`, and their contact fields are the `technician_profiles`
 *  whitelist. */
export const portalProfileUpdate = z
  .object({
    name: z.string().trim().min(1, 'a name cannot be empty').max(200).optional(),
    phone: portalPhone.optional(),
    email: email.nullable().optional(),
    preferredLanguage: portalLanguage.nullable().optional(),
    notifySms: z.boolean().optional(),
    notifyEmail: z.boolean().optional(),
    notifyWhatsapp: z.boolean().optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'nothing to change')
export type PortalProfileUpdate = z.infer<typeof portalProfileUpdate>

/** `GET /portal/customer/profile` — the account section the customer-app
 *  profile screen renders: the customer's own record (the number, name, mobile
 *  and email the workshop holds, plus the branch they belong to) and their
 *  contact-preference row. `customer` is null for a portal account nobody
 *  linked to a customer record — the screen says so rather than inventing a
 *  person. */
export const portalCustomerProfileView = z
  .object({
    customer: z
      .object({
        id: ulid,
        /** The record's own identifier — what the workshop's documents cite.
         *  There is no separate number column; this id is the number. */
        customerNumber: z.string(),
        name: z.string(),
        phone: z.string(),
        email: z.string().nullable(),
        branchName: z.string().nullable(),
      })
      .nullable(),
    prefs: z.object({
      recorded: z.boolean(),
      preferredLanguage: portalLanguage.nullable(),
      notifySms: z.boolean(),
      notifyEmail: z.boolean(),
      notifyWhatsapp: z.boolean(),
    }),
  })
export type PortalCustomerProfileView = z.infer<typeof portalCustomerProfileView>

/** A message body, trimmed, never empty. */
const messageBody = z.string().trim().min(1, 'a message cannot be empty').max(2000)

/** `POST /portal/customer/messages` — a customer writing to the workshop,
 *  optionally about one of their own reviews or job cards. */
export const portalMessageCreate = z
  .object({
    body: messageBody,
    feedbackId: ulid.optional(),
    jobCardId: ulid.optional(),
  })
  .strict()
export type PortalMessageCreate = z.infer<typeof portalMessageCreate>

/** `POST /crm/portal-messages` — the service desk replying. The thread is
 *  named by the review, the job card or the customer; the route resolves the
 *  customer from whichever is given and refuses a mismatch. */
export const portalStaffReply = z
  .object({
    body: messageBody,
    customerId: ulid.optional(),
    feedbackId: ulid.optional(),
    jobCardId: ulid.optional(),
  })
  .strict()
  .refine(
    (body) => body.customerId !== undefined || body.feedbackId !== undefined || body.jobCardId !== undefined,
    'name the customer, the review or the job card this reply belongs to',
  )
export type PortalStaffReply = z.infer<typeof portalStaffReply>

/** `POST /portal/customer/reviews` — a customer rating one of their own job
 *  cards. The customer and their name are stamped from the principal. */
export const portalReviewCreate = z
  .object({
    jobCardId: ulid,
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(2000).optional(),
  })
  .strict()
export type PortalReviewCreate = z.infer<typeof portalReviewCreate>

/** The job statuses a customer may review: the work is finished. */
export const REVIEWABLE_JOB_STATUSES = ['completed', 'delivered'] as const
