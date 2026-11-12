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

**Status:** GENERATED · **Sources as of:** 2026-11-12 · 102 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/insurance-case-events` | insurance:v | token | `insuranceCaseEvents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-case-events/:id` | insurance:v | token | `insuranceCaseEvents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-case-events/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/insurance-case-events/export` | insurance:x | token | `insuranceCaseEvents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-claim-supplements` | insurance:v | token | `insuranceClaimSupplements` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-claim-supplements/:id` | insurance:v | token | `insuranceClaimSupplements` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-claim-supplements/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/insurance-claim-supplements/export` | insurance:x | token | `insuranceClaimSupplements` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-claims` | insurance:v | token | `insuranceClaims` | — | 10 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/insurance-claims` | insurance:c | token | — | — | 14 | `server/src/routes/insurance-claims.ts` |
| GET | `/api/v1/insurance-claims/:id` | insurance:v | token | `insuranceClaims` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/insurance-claims/:id/approve` | insurance:a | token | — | — | 4 | `server/src/routes/insurance-claims.ts` |
| POST | `/api/v1/insurance-claims/:id/authorize` | insurance:a | token | — | — | 2 | `server/src/routes/insurance-incidents.ts` |
| GET | `/api/v1/insurance-claims/:id/case` | insurance:v | token | — | — | 2 | `server/src/routes/insurance-incidents.ts` |
| POST | `/api/v1/insurance-claims/:id/events` | insurance:c | token | — | — | 1 | `server/src/routes/insurance-incidents.ts` |
| GET | `/api/v1/insurance-claims/:id/history` | insurance:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/insurance-claims/:id/pay` | insurance:e | token | — | — | 4 | `server/src/routes/insurance-claims.ts` |
| POST | `/api/v1/insurance-claims/:id/reject` | insurance:a | token | — | — | 2 | `server/src/routes/insurance-claims.ts` |
| POST | `/api/v1/insurance-claims/:id/supplements` | insurance:c | token | — | — | 2 | `server/src/routes/insurance-incidents.ts` |
| GET | `/api/v1/insurance-claims/export` | insurance:x | token | `insuranceClaims` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-incident-parties` | insurance:v | token | `insuranceIncidentParties` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-incident-parties/:id` | insurance:v | token | `insuranceIncidentParties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-incident-parties/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/insurance-incident-parties/export` | insurance:x | token | `insuranceIncidentParties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-incidents` | insurance:v | token | `insuranceIncidents` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/insurance-incidents` | insurance:c | token | — | — | 1 | `server/src/routes/insurance-incidents.ts` |
| GET | `/api/v1/insurance-incidents/:id` | insurance:v | token | `insuranceIncidents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/insurance-incidents/:id/claims` | insurance:c | token | — | — | 1 | `server/src/routes/insurance-incidents.ts` |
| POST | `/api/v1/insurance-incidents/:id/events` | insurance:c | token | — | — | 1 | `server/src/routes/insurance-incidents.ts` |
| GET | `/api/v1/insurance-incidents/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/insurance-incidents/:id/parties` | insurance:c | token | — | — | 1 | `server/src/routes/insurance-incidents.ts` |
| GET | `/api/v1/insurance-incidents/export` | insurance:x | token | `insuranceIncidents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-policies` | insurance:v | token | `insurancePolicies` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-policies/:id` | insurance:v | token | `insurancePolicies` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-policies/:id/history` | insurance:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/insurance-policies/export` | insurance:x | token | `insurancePolicies` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-providers` | insurance:v | token | `insuranceProviders` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/insurance-providers` | insurance:c | token | `insuranceProviders` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/insurance-providers/:id` | insurance:d | token | `insuranceProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-providers/:id` | insurance:v | token | `insuranceProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/insurance-providers/:id` | insurance:e | token | `insuranceProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-providers/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/insurance-providers/bulk-delete` | insurance:d | token | `insuranceProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/insurance-providers/bulk-update` | insurance:e | token | `insuranceProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-providers/export` | insurance:x | token | `insuranceProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-repair-authorizations` | insurance:v | token | `insuranceRepairAuthorizations` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-repair-authorizations/:id` | insurance:v | token | `insuranceRepairAuthorizations` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/insurance-repair-authorizations/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/insurance-repair-authorizations/export` | insurance:x | token | `insuranceRepairAuthorizations` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/insurance-supplements/:id/respond` | insurance:a | token | — | — | 1 | `server/src/routes/insurance-incidents.ts` |
| GET | `/api/v1/insurance/claims/summary` | insurance:v | token | — | — | 1 | `server/src/routes/product-reports.ts` |
| GET | `/api/v1/loan-contracts` | insurance:v | token | `loanContracts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loan-contracts/:id` | insurance:v | token | `loanContracts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loan-contracts/:id/history` | insurance:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/loan-contracts/export` | insurance:x | token | `loanContracts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loan-repayments` | insurance:v | token | `loanRepayments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loan-repayments/:id` | insurance:v | token | `loanRepayments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loan-repayments/:id/history` | insurance:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/loan-repayments/export` | insurance:x | token | `loanRepayments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loans/summary` | insurance:v | token | — | — | 1 | `server/src/routes/product-reports.ts` |
| GET | `/api/v1/repair-case-decisions` | insurance:v | token | `repairCaseDecisions` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-decisions/:id` | insurance:v | token | `repairCaseDecisions` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-decisions/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/repair-case-decisions/export` | insurance:x | token | `repairCaseDecisions` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-lines` | insurance:v | token | `repairCaseLines` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-lines/:id` | insurance:v | token | `repairCaseLines` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-lines/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/repair-case-lines/export` | insurance:x | token | `repairCaseLines` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-photos` | insurance:v | token | `repairCasePhotos` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-photos/:id` | insurance:v | token | `repairCasePhotos` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-case-photos/:id/file` | insurance:v | token | — | — | — | `server/src/routes/repair-cases.ts` |
| GET | `/api/v1/repair-case-photos/:id/history` | insurance:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/repair-case-photos/export` | insurance:x | token | `repairCasePhotos` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/repair-cases` | insurance:v | token | `repairCases` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/repair-cases` | insurance:c | token | — | — | 1 | `server/src/routes/repair-cases.ts` |
| GET | `/api/v1/repair-cases/:id` | insurance:v | token | `repairCases` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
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
| GET | `/api/v1/repair-cases/export` | insurance:x | token | `repairCases` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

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
