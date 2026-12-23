/** The public, unauthenticated marketing lead form (F-025, Part 7).
 *
 *  This is the one schema an anonymous caller's body is validated against, so
 *  it is deliberately narrow: exactly the fields the marketing site's Contact
 *  form collects, each bounded, and `.strict()` so an unknown key is a 400
 *  rather than silently ignored — a public endpoint must not accept fields it
 *  does not model. There is no `orgId` field: a public lead lands in a single
 *  server-configured organization, never one the caller names, so tenant
 *  selection is not part of this contract at all.
 *
 *  Customer self-registration, added below, is the one public schema that does
 *  name a tenant, and it says at length why and what bounds it.
 */
import { z } from 'zod'
import { email, nonEmpty, phone, ulid } from '../primitives'
import { newCustomerPin } from './customer-signature'

export const publicLeadCreate = z
  .object({
    name: nonEmpty.max(160),
    /** At least one way to reach the enquirer; both are validated when present
     *  and the route requires that one be given. */
    email: email.optional(),
    phone: phone.optional(),
    company: z.string().max(200).optional(),
    message: z.string().max(2000).optional(),
    /** Where the visitor came from, if the site knows — bounded free text, not
     *  a channel the caller can use to smuggle markup. */
    source: z.string().max(64).optional(),
    /** Explicit consent to be contacted about this request.
     *
     *  Required rather than optional, because the row this writes is the
     *  evidence of consent: a marketing contact may not be recorded without
     *  it, and a later promotion into the CRM pipeline is gated on it. The
     *  literal is the whole point — a missing key and an explicit `false` are
     *  both refused, and a truthy string cannot stand in for the agreement. */
    consent: z.literal(true, {
      error: 'We need your consent before we can contact you about this request.',
    }),
  })
  .strict()
  .refine((value) => Boolean(value.email || value.phone), {
    message: 'Provide an email or a phone number so we can reply.',
    path: ['email'],
  })

export type PublicLeadCreate = z.infer<typeof publicLeadCreate>

/** Customer self-registration at a named garage.
 *
 *  Unlike `publicLeadCreate`, this one **does** let the caller name a tenant:
 *  a customer signs up with a particular workshop, and there is no other way
 *  for an unauthenticated visitor to say which. That is a deliberate widening
 *  of the public plane, and it is bounded on four sides:
 *
 *   - the id must parse as a ULID and name an organization that is `active`
 *     and not soft-deleted, or the request is refused as a bad request — the
 *     same answer it gets for an id that does not exist, so the endpoint does
 *     not become a way to ask which tenants exist;
 *   - the account is created `pending` and can do nothing until a one-time
 *     code sent to the phone number is verified. `service.login` already
 *     refuses any account that is not `active`, so this needs no new gate;
 *   - the role is fixed at `customer` — the body has no field to ask for
 *     another, and `.strict()` refuses the key if it tries;
 *   - the rate limit on the route is the public plane's, not the API's.
 *
 *  `email` is required even though `handoff/README.md` writes it optional:
 *  `users.email` is the login identifier and is `NOT NULL`, so an account
 *  without one could be created and never signed into. Better to ask for it
 *  than to synthesise an address the customer does not know they have. */
export const publicCustomerRegister = z
  .object({
    garageId: ulid,
    name: nonEmpty.max(160),
    phone,
    email,
    password: nonEmpty.max(200),
  })
  .strict()

export type PublicCustomerRegister = z.infer<typeof publicCustomerRegister>

/** The code from the SMS, against the number it was sent to. */
export const publicCustomerVerify = z
  .object({
    phone,
    code: nonEmpty.max(16),
    /** Optional, and only acted on when the code verifies: open a session in
     *  the same answer, so the new customer is signed in without a second
     *  step. (Enrolling a passkey from that session still takes a fresh code
     *  from `/auth/customer/pin/request-otp`, as every customer enrolment does.) Omitted, the answer is `{ verified: true }` as
     *  it always was. */
    signIn: z.boolean().optional(),
    /** Optional 4–6 digit PIN, stored (hashed) only when the code verifies.
     *  Setting it here also trusts this device for PIN sign-in, and implies
     *  `signIn`. */
    pin: newCustomerPin.optional(),
  })
  .strict()
export type PublicCustomerVerify = z.infer<typeof publicCustomerVerify>

/** Another code to the same number. Throttled server-side. */
export const publicCustomerResend = z.object({ phone }).strict()
export type PublicCustomerResend = z.infer<typeof publicCustomerResend>

/** The public garage directory — `GET /public/garages`.
 *
 *  A visitor with no account finds a workshop to register with. The query
 *  is a point (the visitor's position, or the city they chose) and an
 *  optional search term; the answer is every listed branch — one with a pin —
 *  of every active organization, nearest first. It exposes what a shop
 *  front exposes: the garage's name, the branch's name, address, phone and
 *  pin, and the `garageId` that `publicCustomerRegister` takes. Nothing about
 *  the tenant's records, plan or people. */
export const publicGarageQuery = z
  .object({
    /** Decimal degrees, as the browser's geolocation gives them. */
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    /** Matches the garage's or the branch's name, or the city. */
    q: z.string().trim().max(120).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict()

export type PublicGarageQuery = z.infer<typeof publicGarageQuery>

export interface PublicGarage {
  /** The organization — what `publicCustomerRegister.garageId` takes. */
  garageId: string
  branchId: string
  name: string
  nameAr: string | null
  branchName: string
  branchNameAr: string | null
  city: string | null
  address: string | null
  phone: string | null
  /** Decimal degrees. */
  lat: number
  lng: number
  /** Great-circle distance from the query point, null when none was given. */
  distanceKm: number | null
}
