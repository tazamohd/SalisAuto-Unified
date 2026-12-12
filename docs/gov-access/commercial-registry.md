# Commercial registry / licence check — open questions

Register row **G-05**. Port: `CommercialRegistryVerifier`
(`server/src/gov/ports/commercial-registry.ts`). Added by **V5-01**; the
adapter is **GV-04**'s work.

Nothing in this file has been confirmed with any authority. No endpoint, field
name, signing scheme or response shape here is quoted from a specification —
where this document names a shape, it is **ours**, and an adapter will have to
map it onto whatever the authority actually returns.

## Where our code stops

`POST /platform/registrations/:id/registry-check`
(`server/src/routes/registration.ts`) asks the registry for one
answer: does this commercial registration exist, does it name this
organization, and does it stand today.

It calls `commercialRegistryVerifierFor('gov_api')`. **No adapter is
registered**, so that raises `GovAccessNotConfigured` and the route answers
**503 `external_dependency_unavailable`** with the reason in Arabic and
English (`COMMERCIAL_REGISTRY_NOT_CONFIGURED_MESSAGE` in the contract), and
changes nothing about the registration. There is no code path that returns
`verified` without a source behind it.

Unlike `DocumentVerifier` (G-03), this port has **no `manual` adapter**, and
that is deliberate. A manual commercial-registry check is not a call to a
port — it is a platform operator reading the papers and recording a
verification state
(`POST /platform/registrations/:id/verification/legal_registration`, decided
by a person, stored with `source = 'manual'`, the decider and the reason).
Routing that through an adapter would dress a human decision up as a check.

## What works today without any government access

- The tenant submits its legal identity, activities, licences, locations and
  authorized representative (`POST /registration`).
- A platform operator decides each of the six verification states manually,
  with a mandatory reason for a verification or a rejection, in
  `Organizations.tsx` → the business-registration panel.
- Restricted activities stay closed until the states they require stand
  verified; the OC-04 feature flag (`tenant_feature_flags`) is written by the
  approval and re-checked against the states on every request.

## Open questions for a human

1. **Which authority, and which service.** The Ministry of Commerce publishes
   commercial-registration data, and a national business-information service
   may be the right counterparty instead. Which one does SALIS AUTO apply to,
   as what kind of consumer (a platform acting for its tenants, or each tenant
   acting for itself)?
2. **What a lookup is allowed to return.** A CR number alone identifies a
   business; whether we may read its legal name, status, activities and
   manager — and whether we may store what we read — is a question for the
   authority's terms and for PDPL (register row G-07), not for us.
3. **Consent.** If the tenant must consent to the platform checking its
   registration on its behalf, that consent has to be recorded before the
   first call. Nothing is recorded today, because nothing is called.
4. **Identity of the person.** `representative` is a separate state, and
   verifying who somebody is belongs to **G-01** (`IdentityVerifier`,
   Nafath/Yakeen-style), which is still PLANNED. V5-01 records the
   representative's identity document and its number, and never claims to have
   checked either.
5. **Licences are not one registry.** `industry_licence` covers a municipality
   licence, a civil-defence certificate, an environmental permit, a vehicle
   inspection licence, an insurance supervisory licence and a transport
   authority permit — different authorities, probably different integrations.
   `organization_licences` records what the tenant reported, with the
   authority as free text, precisely because the list of authorities is not
   known yet. Which of them have APIs at all is question one, per authority.
6. **Standing versus validity.** `REGISTRATION_STANDINGS` is
   `active | expired | suspended | cancelled`, which is our vocabulary. If the
   authority publishes a different set, the adapter maps onto ours or the
   vocabulary changes — and if it publishes something we cannot map (a
   registration "under transfer"), that is a schema decision, not an adapter
   decision.
7. **Re-checking.** A CR expires. Nothing re-checks a verified state today:
   `verified` has a way back through the lifecycle, and an operator moves it.
   Whether a lapse should be noticed automatically — and what a licence
   expiring should do to an activity that is already open — is a product
   decision that will want MM-02's expiry-alert machinery.
8. **Rate limits and cost.** Unknown. An adapter that polls every tenant's CR
   nightly is a different integration from one that checks on submission.

9. **Two businesses claim one CR number.** Submitting a number is a *claim*;
   *holding* it is what makes it exclusive (`drizzle/0174`, the
   `CR_CLAIM_POLICY` setting). Three policies are built and `verified_only` is
   the default:
   - `first_claim` (built, off): a submission holds the number at once, a
     rejection releases it, and a platform operator can end a hold with a
     recorded reason. A squatter's *pending* claim still blocks the real owner
     until an operator acts, which is the residue of this policy.
   - `verified_only` (**default**): a submission holds nothing; the number is
     held when an operator verifies the legal-registration state, so a claim
     nobody has verified cannot lock a business out. It needs no adapter to
     run, and an adapter would make that verification an answer
     instead of a reading of papers.
   - `dispute` (built, off): a claim against a held number is accepted and
     flagged, and an operator upholds or dismisses it.
   Still open: which evidence the operator relies on to rule (the certificate
   the tenant uploaded, a registry answer once an adapter exists, or both), and
   whether the product wants `dispute` instead once operators are staffed to
   handle disputes. Two businesses can both submit the same unverified number
   under the default; the second to be verified is refused with the operator's
   message.
10. **Does a registry answer settle it?** If an adapter later returns the legal
    name behind a CR number, a name that matches one claimant and not the other
    is strong evidence. Whether we may use a registry answer to move a number
    from one registration to another, and who records that decision, is a
    product and PDPL question (see question 2 and register row G-07), not
    something an adapter should do on its own. Today the operator moves it by
    hand: `POST /platform/registrations/:id/cr-number/release` and
    `POST /platform/registrations/:id/cr-dispute` both require a reason and
    write a platform audit row.

## What an adapter must satisfy

- Register itself as `gov_api` through `registerCommercialRegistryVerifier`.
- Return `status: 'verified' | 'failed'` and never a third, softer answer. A
  name mismatch is `failed`, not an error.
- Raise `GovAccessNotConfigured` — not return `failed` — when it cannot reach
  its source, when credentials are absent, or when they have expired. "This
  check cannot be run" is a different thing to tell a user than "this check
  failed", and the 503 says so in both languages.
- Leave the decision with the operator unless GV-04 deliberately decides
  otherwise. Today the route records the registry's answer as evidence and the
  verification state still moves by a person's hand; an automatic check that
  decided a state on its own is a choice to make on purpose, not a side effect
  of this route having shipped first.
