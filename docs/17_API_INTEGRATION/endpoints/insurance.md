<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — insurance

**Status:** GENERATED · **Sources as of:** 2026-11-29 · 105 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/insurance-case-events` | insurance:? | token | `insuranceCaseEvents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-case-events/:id` | insurance:? | token | `insuranceCaseEvents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-case-events/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/insurance-case-events/export` | insurance:? | token | `insuranceCaseEvents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-claim-supplements` | insurance:? | token | `insuranceClaimSupplements` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-claim-supplements/:id` | insurance:? | token | `insuranceClaimSupplements` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-claim-supplements/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/insurance-claim-supplements/export` | insurance:? | token | `insuranceClaimSupplements` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-claims` | insurance:? | token | `insuranceClaims` | — | 9 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/insurance-claims` | insurance:c | token | — | — | 14 | `server/src/routes/insurance-claims.ts` |
| GET | `/api/v1/insurance-claims/:id` | insurance:? | token | `insuranceClaims` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/insurance-claims/:id/approve` | insurance:a | token | — | — | 5 | `server/src/routes/insurance-claims.ts` |
| POST | `/api/v1/insurance-claims/:id/authorize` | insurance:a | token | — | — | 2 | `server/src/routes/insurance-incidents.ts` |
| GET | `/api/v1/insurance-claims/:id/case` | insurance:v | token | — | — | 2 | `server/src/routes/insurance-incidents.ts` |
| POST | `/api/v1/insurance-claims/:id/events` | insurance:c | token | — | — | 1 | `server/src/routes/insurance-incidents.ts` |
| GET | `/api/v1/insurance-claims/:id/history` | insurance:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/insurance-claims/:id/pay` | insurance:e | token | — | — | 5 | `server/src/routes/insurance-claims.ts` |
| POST | `/api/v1/insurance-claims/:id/reject` | insurance:a | token | — | — | 2 | `server/src/routes/insurance-claims.ts` |
| POST | `/api/v1/insurance-claims/:id/supplements` | insurance:c | token | — | — | 2 | `server/src/routes/insurance-incidents.ts` |
| GET | `/api/v1/insurance-claims/export` | insurance:? | token | `insuranceClaims` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-incident-parties` | insurance:? | token | `insuranceIncidentParties` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-incident-parties/:id` | insurance:? | token | `insuranceIncidentParties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-incident-parties/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/insurance-incident-parties/export` | insurance:? | token | `insuranceIncidentParties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-incidents` | insurance:? | token | `insuranceIncidents` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/insurance-incidents` | insurance:c | token | — | — | 1 | `server/src/routes/insurance-incidents.ts` |
| GET | `/api/v1/insurance-incidents/:id` | insurance:? | token | `insuranceIncidents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/insurance-incidents/:id/claims` | insurance:c | token | — | — | 1 | `server/src/routes/insurance-incidents.ts` |
| POST | `/api/v1/insurance-incidents/:id/events` | insurance:c | token | — | — | 1 | `server/src/routes/insurance-incidents.ts` |
| GET | `/api/v1/insurance-incidents/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/insurance-incidents/:id/parties` | insurance:c | token | — | — | 1 | `server/src/routes/insurance-incidents.ts` |
| GET | `/api/v1/insurance-incidents/export` | insurance:? | token | `insuranceIncidents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-policies` | insurance:? | token | `insurancePolicies` | — | 8 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-policies/:id` | insurance:? | token | `insurancePolicies` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-policies/:id/history` | insurance:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/insurance-policies/export` | insurance:? | token | `insurancePolicies` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-providers` | insurance:? | token | `insuranceProviders` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/insurance-providers` | insurance:? | token | `insuranceProviders` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/insurance-providers/:id` | insurance:? | token | `insuranceProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-providers/:id` | insurance:? | token | `insuranceProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/insurance-providers/:id` | insurance:? | token | `insuranceProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-providers/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/insurance-providers/bulk-delete` | insurance:? | token | `insuranceProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/insurance-providers/bulk-update` | insurance:? | token | `insuranceProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-providers/export` | insurance:? | token | `insuranceProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-repair-authorizations` | insurance:? | token | `insuranceRepairAuthorizations` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-repair-authorizations/:id` | insurance:? | token | `insuranceRepairAuthorizations` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-repair-authorizations/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/insurance-repair-authorizations/export` | insurance:? | token | `insuranceRepairAuthorizations` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/insurance-supplements/:id/respond` | insurance:a | token | — | — | 1 | `server/src/routes/insurance-incidents.ts` |
| GET | `/api/v1/insurance/claims/summary` | insurance:v | token | — | — | 1 | `server/src/routes/product-reports.ts` |
| GET | `/api/v1/jobs/:id/insurance-claim` | insurance:v | token | — | — | — | `server/src/routes/insurance-flow.ts` |
| PUT | `/api/v1/jobs/:id/insurance-claim` | insurance:e | token | — | — | 2 | `server/src/routes/insurance-flow.ts` |
| POST | `/api/v1/jobs/:id/insurance-claim/submit` | insurance:c | token | — | — | 2 | `server/src/routes/insurance-flow.ts` |
| GET | `/api/v1/loan-contracts` | insurance:? | token | `loanContracts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loan-contracts/:id` | insurance:? | token | `loanContracts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loan-contracts/:id/history` | insurance:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/loan-contracts/export` | insurance:? | token | `loanContracts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loan-repayments` | insurance:? | token | `loanRepayments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loan-repayments/:id` | insurance:? | token | `loanRepayments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loan-repayments/:id/history` | insurance:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/loan-repayments/export` | insurance:? | token | `loanRepayments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loans/summary` | insurance:v | token | — | — | 1 | `server/src/routes/product-reports.ts` |
| GET | `/api/v1/repair-case-decisions` | insurance:? | token | `repairCaseDecisions` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-decisions/:id` | insurance:? | token | `repairCaseDecisions` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-decisions/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/repair-case-decisions/export` | insurance:? | token | `repairCaseDecisions` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-lines` | insurance:? | token | `repairCaseLines` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-lines/:id` | insurance:? | token | `repairCaseLines` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-lines/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/repair-case-lines/export` | insurance:? | token | `repairCaseLines` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-photos` | insurance:? | token | `repairCasePhotos` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-photos/:id` | insurance:? | token | `repairCasePhotos` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-photos/:id/file` | insurance:v | token | — | — | — | `server/src/routes/repair-cases.ts` |
| GET | `/api/v1/repair-case-photos/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/repair-case-photos/export` | insurance:? | token | `repairCasePhotos` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-cases` | insurance:? | token | `repairCases` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/repair-cases` | insurance:c | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| GET | `/api/v1/repair-cases/:id` | insurance:? | token | `repairCases` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/repair-cases/:id/close` | insurance:a | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/complete` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/confirm-references` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/consent` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/consent-otp/request` | insurance:e | token | — | — | — | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/consent-otp/verify` | insurance:e | token | — | — | — | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/consent/withdraw` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/decision` | insurance:a | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/finish` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| GET | `/api/v1/repair-cases/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/repair-cases/:id/lines` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/link-invoices` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/parts-invoice` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/payments` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/photos` | insurance:e | token | — | — | — | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/photos/:photoId/remove` | insurance:e | token | — | — | — | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/signoff` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/signoff-otp/request` | insurance:e | token | — | — | — | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/start-repair` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/submit` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/supplement` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/verification-complete` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/verify-holder` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| POST | `/api/v1/repair-cases/:id/void` | insurance:e | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| GET | `/api/v1/repair-cases/:id/workspace` | insurance:v | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| GET | `/api/v1/repair-cases/export` | insurance:? | token | `repairCases` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| insurancePolicies | `/insurance-policies` | `policyNumber`, `insurer`, `holderName`, `vehicleLabel` | `policyNumber`, `insurer`, `premiumHalalas`, `endDate`, `status`, `createdAt` | `status`, `type`, `customerId`, `vehicleId` | createdAt asc | read-only |
| insuranceClaims | `/insurance-claims` | `claimNumber`, `policyNumber`, `vehicleLabel`, `description` | `claimNumber`, `amountClaimedHalalas`, `status`, `incidentDate`, `createdAt` | `status`, `policyId`, `vehicleId`, `jobCardId` | createdAt asc | read-only |
| insuranceIncidents | `/insurance-incidents` | `incidentNumber`, `location`, `city`, `description`, `reportReference` | `incidentNumber`, `occurredAt`, `incidentType`, `faultStatus`, `createdAt` | `incidentType`, `faultStatus`, `reportSource`, `customerId` | occurredAt desc | read-only |
| insuranceIncidentParties | `/insurance-incident-parties` | `vehicleLabel`, `driverName`, `claimantName`, `insurerName`, `policyNumber` | `partyRole`, `vehicleLabel`, `claimantName`, `createdAt` | `incidentId`, `partyRole`, `vehicleId`, `customerId` | createdAt asc | read-only |
| insuranceCaseEvents | `/insurance-case-events` | `eventType`, `summary`, `actorLabel`, `externalRef` | `createdAt`, `eventType`, `source` | `claimId`, `incidentId`, `eventType`, `source` | createdAt asc | read-only |
| insuranceRepairAuthorizations | `/insurance-repair-authorizations` | `authorizationNumber`, `authorizedRepairer`, `scopeSummary`, `externalRef` | `authorizationNumber`, `authorizedHalalas`, `status`, `authorizedAt`, `createdAt` | `claimId`, `jobCardId`, `status`, `source` | authorizedAt desc | read-only |
| insuranceClaimSupplements | `/insurance-claim-supplements` | `supplementNumber`, `description` | `supplementNumber`, `amountHalalas`, `status`, `createdAt` | `claimId`, `authorizationId`, `status`, `insurerResponse` | createdAt asc | read-only |
| insuranceProviders | `/insurance-providers` | `code`, `name`, `category`, `owner` | `code`, `name`, `category`, `deliveryMode`, `readiness`, `createdAt` | `category`, `deliveryMode`, `readiness` | name asc | yes |
| repairCases | `/repair-cases` | `caseNumber`, `claimRef`, `policyNo`, `najmRef`, `holderName`, `vehiclePlate`, `vehicleVin`, `insurerName` | `caseNumber`, `stage`, `lossDate`, `submittedAt`, `createdAt` | `stage`, `outcome`, `insurerProviderId`, `claimId`, `customerId` | createdAt desc | read-only |
| repairCaseLines | `/repair-case-lines` | `description` | `lineNo`, `createdAt` | `caseId`, `kind` | lineNo asc | read-only |
| repairCasePhotos | `/repair-case-photos` | `caption` | `createdAt` | `caseId`, `phase` | createdAt asc | read-only |
| repairCaseDecisions | `/repair-case-decisions` | `note`, `authorizationNo` | `createdAt` | `caseId`, `decisionType` | createdAt asc | read-only |
| loanContracts | `/loan-contracts` | `contractNumber`, `borrowerName` | `contractNumber`, `principalHalalas`, `status`, `startDate`, `createdAt` | `status`, `customerId` | createdAt asc | read-only |
| loanRepayments | `/loan-repayments` | `contractNumber` | `sequence`, `dueDate`, `amountDueHalalas`, `status`, `createdAt` | `status`, `loanContractId` | sequence asc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
