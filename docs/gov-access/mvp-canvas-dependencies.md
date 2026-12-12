# MVP design canvas — open questions for dependencies without an earlier row

Register rows G-23 to G-25 and MVP-X1 to MVP-X9 (docs/gov-access/REGISTER.md, section "MVP design canvas (296 screens)", 2026-11-16). The connected-car feed behind F-024 is not here: it sits on G-22, which the workshop and vehicles lane added the same day. Nothing in this file has been confirmed with an authority or a provider. No endpoint, field name or signing scheme is assumed. Each section says where our code stops today and what has to be answered before an adapter can be written.

## 1. G-23 — ZATCA zakat return filing

Where we stop: `app/src/screens/compliance/ZakatSettings.tsx`. It refuses to show a zakat base or an amount owed, because nothing in this system computes one. There is no server endpoint.

- Is filing the zakat return through ZATCA's systems in MVP scope, or does the accountant file it outside SALIS AUTO?
- Does the organization need a zakat TIN distinct from its VAT number? No column exists for one.
- Which zakat-base method applies to a workshop (net-worth adjustments, the choice of method), and who signs it off? Until this is answered, no figure may be shown.
- Is there a filing API at all, or only the authority's portal? This decides whether a port is needed.

## 2. G-24 — ZATCA VAT return filing

Where we stop: `server/src/routes/finance-reports.ts`, `GET /accounting/tax/return`. It computes the return from our own posted ledger, and nothing submits it.

- Does ZATCA offer a submission interface for the periodic VAT return to third-party software, or is it filed only on the portal?
- If it can be submitted, would it share credentials with e-invoicing (G-06), or does it need its own?
- What evidence of filing should the system keep (a reference number, the date), and should the month close (F2-11) wait for it?

## 3. G-25 — Hazardous-waste e-manifest

Where we stop: `app/src/screens/compliance/WasteDisposalFormModal.tsx` and `server/src/routes/compliance-reports.ts`. Staff type the manifest numbers, and `awaiting_manifest` counts only our own rows.

- Which authority, if any, runs an electronic manifest for used oil, batteries, coolant and tyres from a workshop? Is it national or regional?
- Is reporting mandatory for a workshop, or only for the licensed waste carrier?
- What identifies the workshop to that authority?

## 4. MVP-X1 — mada card terminal at the counter

Where we stop: `server/src/accounting/payment-methods.ts`. mada is a payment method, and staff type the amount and the slip reference.

- Is a terminal integration (an acquirer's semi-integrated POS) wanted for MVP, or is typing the slip reference enough?
- Which acquirer, and does its integration fall under SAMA rules that need their own agreement?
- Should a terminal result ever be shown as "approved", and on what evidence? Today no screen claims it.

## 5. MVP-X2 — Fuel-card provider feed

Where we stop: `server/src/routes/fuel-logs.ts`, `POST /fuel-logs/import`, which takes a pasted or uploaded file.

- Which fuel-card issuers do fleet customers use, and do any offer a transaction feed?
- How does a card transaction map to a vehicle: by plate, by card number, or by a mapping table?
- Which permission gates an import? The screen treats it as an admin act, while the matrix module is vehicles.

## 6. MVP-X3 — External VIN data provider

Where we stop: `server/src/routes/vin.ts`. `decodeVin` from `@salis/contract` decodes offline: the maker from WMI, the model year and the check digit. The VDS is not decoded.

**Update, 2026-12-12:** since 2026-11-30 model, body and engine can come from the NHTSA vPIC API through `VinService` (`server/src/integrations/vin-service.ts`, register row G-35). It sits beside the offline decode and is unconfigured in every deployment. Its own questions are in `docs/gov-access/vin-service.md`. The questions below still stand for anything vPIC does not return.

- Is model, engine and specification decoding wanted? The Workshop Flow boards show decoded specs the product cannot produce.
- Would it come from TecDoc (`PartsCatalog`), an OEM service, or a dedicated VIN provider?
- May a provider's decoded model overwrite the owner-entered `make_model`, or only be suggested?

## 7. MVP-X4 — AI model provider ("Explain this")

Where we stop: `server/src/ai/model-client.ts`. With no `ANTHROPIC_API_KEY` it is `configured: false`, and every call answers 503.

- Is the "Explain this" button hidden until the organization opts in (OC-14), or shown and refused?
- Which screens may send vehicle or customer data to the model? The PDPL record (G-07) has to list them.
- Every AI output is labelled "Suggestion only" on the boards. Confirm this wording for the product.

## 8. MVP-X5 — 3D part-model provider

Where we stop: `app/src/screens/parts/Interactive3DParts.tsx`, which lists the shop's own parts. No model source exists.

- Which provider would supply 3D models, and is it part of the TecDoc subscription or separate?
- Should F-064 be hidden until a model source exists?

## 9. MVP-X6 — OEM repair-information service

Where we stop: `app/src/screens/workshop/TechnicianKB.tsx`, which reads the tenant's own `kbProcedures` collection.

- Is OEM repair information (procedures, torque values, wiring) wanted, and from which programmes?
- Until then, who authors procedures? The `technicians` module grants c and e to owner, manager and HR.

## 10. MVP-X7 — Map tiles (OpenStreetMap)

Where we stop: `app/src/components/ui/GarageMap.tsx`. It loads tiles from `tile.openstreetmap.org` directly in the browser.

- The public OSM tile servers have a usage policy that does not cover heavy commercial use. Should a commercial tile provider or self-hosted tiles replace them before launch?
- Each tile request sends the visitor's IP address to a third party. Should the privacy policy (D-PrivacyPolicy) name it?

## 11. MVP-X8 — SSO and social sign-in

Where we stop, enterprise SSO: nowhere in our own code — it is built. `server/src/auth/sso.ts` (`createSsoService`, wired in `server/src/auth/index.ts`) runs OIDC discovery, the PKCE authorization request and the callback behind `POST /auth/sso/start` and `POST /auth/sso/callback` (`server/src/auth/factor-routes.ts`). It reaches the identity provider's discovery, token and JWKS endpoints once a deployment issuer (`SSO_ISSUER_URL` and the rest of `SSO_KEYS`) is set or an organization names its own issuer. What is missing is a configured identity provider, not an integration; do not build a second one.

Where we stop, social sign-in: `server/src/auth/providers.ts`, where `unconfiguredSocial` implements `SocialAdapter` by refusing with `ProviderNotConfigured`.

- Which enterprise identity providers will customers bring, and is the deployment-level issuer used at all, or only per-organization ones?
- Which social providers are in MVP scope, if any?
- Does a social sign-in create a customer account, a staff account, or both? (SSO never creates an account; it signs into one that already exists in the organization.)

## 12. MVP-X9 — Outbound email and push

Where we stop: `server/src/integrations/email.ts` (`EmailSender`) and `server/src/notify/push.ts` (`PushTransport`). Neither is configured in this deployment.

- Which email provider and sending domain will be used for staff invitations and receipts?
- Which APNs and FCM accounts will the customer app use, and who owns them?

## 13. The 7 MVP screens added after the snapshot (2026-11-30)

These screens reuse rows G-06, G-16, G-19, G-21, G-24, G-26 and G-32 (REGISTER.md, section "MVP design canvas — 7 screens added after the snapshot"). They add no new dependency. D-Goods-Receipt and D-Purchase-Order-Detail have none.

- **D-RecordPayment, G-06:** the screen blocks a payment while an invoice awaits ZATCA clearance. Is that the intended rule for a customer paying at the counter before clearance completes, or should payment be taken and the receipt held?
- **D-RecordPayment, G-26:** should "Send receipt" use the same approved WhatsApp template as the other receipt messages, and does it need the customer's messaging consent first?
- **D-FleetPortal, G-16:** if fleet payment from the portal is in scope, is it a card checkout through the same PSP account as the customer portal? Or is a fleet invoice settled by bank transfer against a statement, which would need no acquirer?
- **D-Supplier-Bill-Detail, G-19:** should the supplier's VAT number be checked against the ZATCA register before input VAT on the bill is claimed? Today it is not even format-checked on this screen.
- **D-Close-The-Month, G-24:** step 4 shows the month's VAT, but VAT returns are usually filed quarterly for smaller taxpayers. Is the filing period monthly or quarterly for the workshops in scope? Should the step show the open filing period instead of the calendar month?
- **D-Close-The-Month, G-21:** step 2 counts every open imported statement line, because there is no live feed and the queue has no date filter. Once a feed exists, should the step only count lines dated in the month being closed?
