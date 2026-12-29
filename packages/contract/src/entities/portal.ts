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
import { email, halalas, ulid } from '../primitives'
import { PORTAL_MESSAGE_MAX } from '../rules/reviews'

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

/** A count of the caller's own rows: a whole number, never negative. */
const count = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)

/** `GET /portal/customer/summary` — the counts the portal dashboard and the
 *  customer app's Payments screen (F-120) show.
 *
 *  Every figure is one SQL aggregate in `server/src/routes/portal.ts` over
 *  all of the signed-in customer's own rows: `r_self` narrows each table to
 *  `customer_id = app_customer()` and the route names nobody, so a total
 *  reaches every invoice the customer can see — including any past the first
 *  page of `GET /invoices` — and never another customer's. A customer with no
 *  invoices gets real zeros here, not nulls: zero is the answer, and a screen
 *  keeps "nothing to sum" apart from "could not read".
 *
 *  The invoice counts split by status, the way `INVOICE_PAYABLE_STATUSES`
 *  (`entities/invoice.ts`) splits them. The outstanding ones are the statuses
 *  an invoice can still be paid from; the settled ones are `paid` and
 *  `credited` — closed, with nothing left to pay. A draft, a document awaiting
 *  or refused by ZATCA and a cancelled draft are in neither, and are still in
 *  `invoicesTotal`. Money is integer halalas. */
export const portalCustomerSummaryCounts = z.object({
  activeJobs: count,
  readyJobs: count,
  estimatesAwaiting: count,
  estimatesAwaitingHalalas: halalas,
  upcomingAppointments: count,
  /** Every one of the customer's invoices that is not deleted, any status. */
  invoicesTotal: count,
  invoicesOutstanding: count,
  /** `total − paid − credit_applied` over the outstanding invoices
   *  (drizzle/0032): the balance the invoice, payment and finance-report
   *  routes all use. */
  outstandingHalalas: halalas,
  invoicesSettled: count,
  /** `invoices.paid_halalas` summed over every one of the customer's
   *  invoices — what they have actually paid, on settled and part-paid ones
   *  alike. An applied credit note is not a payment and is not in it. */
  paidHalalas: halalas,
})
export type PortalCustomerSummaryCounts = z.infer<typeof portalCustomerSummaryCounts>

/** A message body, trimmed, never empty. */
const messageBody = z.string().trim().min(1, 'a message cannot be empty').max(PORTAL_MESSAGE_MAX)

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
