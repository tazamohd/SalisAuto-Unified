# Registration by user kind, and the access model in force

Date: 2026-11-07. Status: applied in this change set. Owner: platform.

This records the review of how every kind of SALIS AUTO user comes into the
system, what each level of registration grants, and the decision that from
this release **only role-based access (RBAC) is active**: the two per-user
access models stay in the code and the database vocabulary but cannot be
chosen, and a stored choice of either is read as the role model.

## 1. The levels

Registration is three levels, and each level grants exactly one thing.

| Level | What it is | Who can do it | What it grants | Where the code stops |
| --- | --- | --- | --- | --- |
| L1 — Account | A person with an email and a password (customers: a phone and a one-time code) | Anyone, through the public routes | A session, a `role`, and membership of one organization | `server/src/auth/service.ts` (`register`, `registerCustomer`, `acceptInvite`) |
| L2 — Organization | A tenant: one `organizations` row, its main branch, its `kind` and plan | Whoever registers it (L1 and L2 happen in one transaction) | Ownership of that tenant and nothing else; the `kind` picks the first screen, not any authority | `server/src/auth/service.ts` `register` |
| L3 — Legal registration | The commercial registration, activities, licences and authorized representative, each with its own verification state | A tenant submits; only a platform operator decides | Verified `legal_registration` copies the CR number onto the organization; verified `tax` copies the VAT number; restricted activities unlock per `BUSINESS_ACTIVITIES` | `server/src/routes/registration.ts`, `server/src/registration/service.ts`; the registry check stops at `server/src/gov/ports/commercial-registry.ts` (G-05) |

Nothing at any level is a self-service grant of a role. That is the rule the
whole review is checked against.

## 2. Each kind of user, and how it registers

| User | Kind | How they arrive | Role granted | Level reached | Verdict |
| --- | --- | --- | --- | --- | --- |
| Workshop owner | organization `garage` | `POST /auth/register`, kind `garage` (default) | `owner` of the new tenant | L1 + L2, signed in | Sound. Role is not an input (`registerBody` has no role field); eight default services seeded in the same transaction. |
| Fleet operator | organization `fleet` | same route, kind `fleet` | `owner` | L1 + L2 | Sound. Lands on `/fleet-management` via `ORGANIZATION_KIND_META.home`. |
| Insurance company | organization `insurer` | same route, kind `insurer` | `owner` | L1 + L2 | Sound. Lands on `/insurance-claims`. |
| Spare parts store | organization `parts_store` | same route | `owner` | L1 + L2 | Sound. |
| Supplier (as a tenant) | organization `supplier` | same route | `owner` | L1 + L2 | Sound. Distinct from the `supplier` *role*, which a garage grants to an outside party through staff creation. |
| Staff (manager, advisor, technician, qc, parts, accountant, hr, frontdesk, callcenter, procurement, supplier) | member of an existing tenant | `POST /admin/staff` by a holder of `admin:c` (owner, superadmin, test); invite accepted at `/invite-acceptance?token=` or a one-time temporary password | The role the administrator chose | L1 inside an existing L2 | Sound. The invitee sets a password and nothing else; the role is decided by the administrator and audited. |
| Car owner (customer) | member of a garage's tenant | `POST /public/customers/register` at a garage picked from the directory, then `POST /public/customers/verify-otp` | `customer`, linked to a `customers` row in one transaction | L1, `pending` until the code is verified | Sound. A pending account cannot sign in; a restarted registration keeps nothing unproven. |
| Customer given portal access by the desk | member of a garage's tenant | `POST /customers/:id/portal-access` | `customer` | L1 | Sound. |
| Platform operator | cross-tenant | Seeded; no public route creates one | `superadmin` (scope `platform`) | n/a | Sound. `requirePlatformOperator` needs both the platform scope and the module grant. |
| Legal entity behind any tenant | L3 | `POST /registration`, decided by `POST /platform/registrations/:id/verification/:state` | No role; verification states and activity flags | L3 | Sound. Two fences: route guard and the 0103 trigger. Government check answers 503 until an adapter exists (G-05). |

## 3. What was wrong, and what this change does

1. **`/role-selection` offered a role picker after sign-up.** The screen let
   a signed-in person pick owner, advisor, technician or manager and press
   Continue, which did nothing when live and was disabled otherwise. No route
   accepts a role from a registrant, so the screen could not have submitted
   anything truthfully. It now shows the role the session carries, says who
   sets roles at each level (the registrant is the owner; an administrator
   sets every other staff role; a car owner is a customer), and Continue goes
   to the role's own first screen, the same destination sign-in uses.
2. **`/profile-completion` said profile updates were "not available yet"**,
   and asked for a phone number that `users` has no column for. `PATCH
   /auth/me` has existed for some time and is already used by the portal
   profile screens. The screen now saves the display name through
   `useSession().updateProfile`, is prefilled from the session, drops the
   phone field, and says what is and is not saved.
3. **Onboarding wizard (`/onboarding`)** collects nothing into any endpoint
   and already says so on its final step. Left as is: it is honest, and the
   real L2 is created by registration itself. Flagged for the design bundle:
   either remove the screen or make it the L3 entry point.
   **Resolved 2026-12-27 (FIX-013).** The wizard is now a partial L2 save: each
   step writes to the organization, its main branch, its service bays, its
   working hours or its staff through the existing routes. It never submits
   L3. Its last step says whether a registration was sent and links to the
   form in Settings (`POST /registration`), which remains the only complete
   submission.
4. **Organization and workspace selection** are honest empty states with no
   backing collection (one tenant per account by design). Left as is.

## 4. The access model: RBAC only

The tenant switch `org_access_policy.access_model` has three values: `role`,
`role_user`, `assigned`. The decision is that **only `role` is active**.

- `ACTIVE_ACCESS_MODELS = ['role']` in
  `packages/contract/src/entities/user-access.ts` is the single switch.
  Turning a per-user model back on is adding it there and nowhere else.
- `loadAccessPolicy` (`server/src/security/user-access.ts`) reads a stored
  inactive model as `role`, so the auth hook and the admin IP-allowlist check
  cannot disagree, and no row has to be rewritten.
- `PATCH /admin/access-policy` refuses an inactive model with 422
  `rule_violated` and the reason in both languages. `GET` reports the model
  in force and `activeAccessModels`. A confinement-only change on a row that
  still names an inactive model brings the row in line.
- Per-user grants (`user_access_grants`) remain a stored record. The Roles &
  Permissions panel renders the two inactive models disabled with a "Not
  active" badge, hides the grant editor, and keeps existing grants listed and
  withdrawable.
- The admin IP allowlist now holds only administrators the role makes: a
  grant of `admin` under a stored `role_user` row no longer counts, because
  it no longer grants anything.

**Branch confinement is not an access model** and is unchanged: it narrows
what a role may see, not what it may do, and stays on its own switch
(`off` / `staff` / `all`).

What still decides access, in order: the static matrix (`PERMS`), the
tenant's own `rbac_matrix` overrides written through the matrix editor, and
the approval ceiling by role. Segregation of duties (`SOD`) is a check over
the audit log and is unaffected.

## 5. Tests that pin this

- `server/tests/user-access.test.ts` — the switch names `role` only; a stored
  `role_user` or `assigned` row reads as `role` over HTTP and in `/auth/me`
  entitlements; `PATCH` refuses both with 422 and the bilingual message; a
  grant is stored and ignored; the escalation loop stays closed.
- `server/tests/admin-ip-allowlist.test.ts` — an inert grant of `admin` does
  not make an accountant an allowlist subject.
- `app/tests/component/access-policy-panel.test.tsx` — inactive models are
  disabled and labelled, clicking one calls nothing, the grant editor is
  hidden while no active model reads grants, and still appears when the
  server names one.

## 6. Government access

No government or regulated-authority dependency was added or touched. The
registration review read the boundary at `server/src/gov/ports/commercial-registry.ts`
(G-05) and `identity-verifier.ts` (G-01) and left both as they were; the
register has a line for this check.
