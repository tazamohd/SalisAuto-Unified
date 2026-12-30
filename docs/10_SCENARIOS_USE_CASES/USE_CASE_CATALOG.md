<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/scenarios.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/GOLDEN_PATHS.json
       - project-control/BUSINESS_RULES.json
       - project-control/API_REGISTRY.json
       - project-control/PERMISSION_REGISTRY.json
       - app/e2e/**
-->

# Use case catalogue

**Status:** GENERATED · **Sources as of:** 2026-12-30

One use case per write endpoint that has behaviour of its own. The generated collection routes — create, update, delete on a described collection — are uniform and are covered by a single pattern rather than 172 near-identical entries; that pattern is stated at the end.

485 behavioural use cases.

| UC | Goal | Primary actor | Permission | Approval | Idempotent | Transactional | Validates | Implemented in |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| UC-POST-ACCOUNTING-EXPENSES | POST /accounting/expenses | owner, accountant, test | expenses:c | — | yes | — | yes | `server/src/routes/expenses.ts` |
| UC-POST-ACCOUNTING-EXPENSES-ID-APPROVE | POST /accounting/expenses/:id/approve | owner, accountant, test | expenses:a | yes | — | — | — | `server/src/routes/expenses.ts` |
| UC-POST-ACCOUNTING-EXPENSES-ID-PAY | POST /accounting/expenses/:id/pay | accountant, test | expenses:e | — | — | — | — | `server/src/routes/expenses.ts` |
| UC-POST-ACCOUNTING-JOURNAL-ENTRIES | POST /accounting/journal-entries | accountant, test | accounting:c | — | — | — | yes | `server/src/routes/ledger.ts` |
| UC-POST-ACCOUNTING-JOURNAL-ENTRIES-ID-REVERSE | POST /accounting/journal-entries/:id/reverse | owner, accountant, test | accounting:a | — | — | — | yes | `server/src/routes/ledger.ts` |
| UC-POST-ACCOUNTING-OPENING-BALANCES | POST /accounting/opening-balances | accountant, test | accounting:c | — | — | — | yes | `server/src/routes/opening-balances.ts` |
| UC-POST-ACCOUNTING-PAYMENTS | POST /accounting/payments | accountant, test | accounting:c | — | yes | — | yes | `server/src/routes/accounting-payments.ts` |
| UC-POST-ACCOUNTING-PAYMENTS-ID-CANCEL | POST /accounting/payments/:id/cancel | accountant, test | accounting:e | — | yes | — | — | `server/src/routes/accounting-payments.ts` |
| UC-POST-ACCOUNTING-PERIODS-PERIOD-LOCK | POST /accounting/periods/:period/lock | owner, accountant, test | accounting:a | — | — | — | yes | `server/src/routes/ledger.ts` |
| UC-POST-ACCOUNTING-PERIODS-PERIOD-UNLOCK | POST /accounting/periods/:period/unlock | owner, accountant, test | accounting:a | — | — | — | yes | `server/src/routes/ledger.ts` |
| UC-PATCH-ACCOUNTING-SETTINGS | PATCH /accounting/settings | accountant, test | accounting:e | — | — | — | yes | `server/src/routes/accounting-settings.ts` |
| UC-POST-ACCOUNTING-SUPPLIER-BILLS | POST /accounting/supplier-bills | accountant, test | accounting:c | — | yes | — | yes | `server/src/routes/payables.ts` |
| UC-PATCH-ACCOUNTING-SUPPLIER-BILLS-ID | PATCH /accounting/supplier-bills/:id | accountant, test | accounting:e | — | — | — | — | `server/src/routes/payables.ts` |
| UC-POST-ACCOUNTING-SUPPLIER-BILLS-ID-PAYMENTS | POST /accounting/supplier-bills/:id/payments | owner, manager, advisor, accountant, frontdesk +1 | payments:c | yes | yes | — | yes | `server/src/routes/payables.ts` |
| UC-POST-ACCOUNTING-SUPPLIER-BILLS-ID-POST | POST /accounting/supplier-bills/:id/post | owner, accountant, test | accounting:a | yes | — | — | — | `server/src/routes/payables.ts` |
| UC-POST-ACCOUNTING-SUPPLIER-BILLS-ID-VOID | POST /accounting/supplier-bills/:id/void | owner, superadmin, manager, accountant, test | accounting:v | yes | — | — | yes | `server/src/routes/payables.ts` |
| UC-POST-ACCOUNTING-YEAR-END-CLOSE | POST /accounting/year-end-close | owner, accountant, test | accounting:a | — | — | — | yes | `server/src/routes/year-end-close.ts` |
| UC-PATCH-ADMIN-ACCESS-POLICY | PATCH /admin/access-policy | owner, superadmin, test | admin:e | — | — | — | yes | `server/src/routes/access-policy.ts` |
| UC-DELETE-ADMIN-FEATURE-FLAGS-KEY | DELETE /admin/feature-flags/:key | owner, superadmin, test | admin:d | — | — | — | yes | `server/src/routes/feature-flags.ts` |
| UC-POST-ADMIN-RBAC-MATRIX | POST /admin/rbac-matrix | owner, superadmin, test | admin:c | — | — | — | yes | `server/src/routes/rbac-matrix.ts` |
| UC-DELETE-ADMIN-RBAC-MATRIX-MODULE-ROLE | DELETE /admin/rbac-matrix/:module/:role | owner, superadmin, test | admin:d | — | — | — | yes | `server/src/routes/rbac-matrix.ts` |
| UC-PATCH-ADMIN-RBAC-MATRIX-MODULE-ROLE | PATCH /admin/rbac-matrix/:module/:role | owner, superadmin, test | admin:e | — | — | — | yes | `server/src/routes/rbac-matrix.ts` |
| UC-POST-ADMIN-RBAC-MATRIX-BULK | POST /admin/rbac-matrix/bulk | owner, superadmin, test | admin:e | — | — | — | yes | `server/src/routes/rbac-matrix.ts` |
| UC-DELETE-ADMIN-SSO | DELETE /admin/sso | owner, superadmin, test | admin:e | — | — | — | — | `server/src/auth/factor-routes.ts` |
| UC-POST-ADMIN-STAFF | POST /admin/staff | owner, superadmin, test | admin:c | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-PATCH-ADMIN-STAFF-ID-EXPIRY | PATCH /admin/staff/:id/expiry | owner, superadmin, test | admin:e | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-ADMIN-STAFF-ID-RESET-PASSWORD | POST /admin/staff/:id/reset-password | owner, superadmin, test | admin:e | — | — | — | — | `server/src/auth/routes.ts` |
| UC-DELETE-ADMIN-USER-ACCESS-GRANTS-ID | DELETE /admin/user-access-grants/:id | owner, superadmin, test | admin:d | — | — | — | — | `server/src/routes/access-policy.ts` |
| UC-POST-AI-ASSISTANT-ACTIONS-ID-CONFIRM | POST /ai/assistant/actions/:id/confirm | owner, superadmin, manager, advisor, accountant +1 | ai:v | — | yes | — | yes | `server/src/routes/ai.ts` |
| UC-POST-AI-ASSISTANT-ACTIONS-ID-REJECT | POST /ai/assistant/actions/:id/reject | owner, superadmin, manager, advisor, accountant +1 | ai:v | — | — | — | yes | `server/src/routes/ai.ts` |
| UC-POST-AI-ASSISTANT-THREADS | POST /ai/assistant/threads | owner, superadmin, manager, advisor, accountant +1 | ai:v | — | — | — | yes | `server/src/routes/ai.ts` |
| UC-POST-AI-ASSISTANT-THREADS-ID-MESSAGES | POST /ai/assistant/threads/:id/messages | owner, superadmin, manager, advisor, accountant +1 | ai:v | — | yes | — | yes | `server/src/routes/ai.ts` |
| UC-POST-AI-AUTOMATION-RULES | POST /ai/automation/rules | owner, superadmin, test | aiadmin:c | — | — | — | yes | `server/src/routes/ai.ts` |
| UC-DELETE-AI-AUTOMATION-RULES-ID | DELETE /ai/automation/rules/:id | owner, superadmin, test | aiadmin:d | — | — | — | yes | `server/src/routes/ai.ts` |
| UC-PATCH-AI-AUTOMATION-RULES-ID | PATCH /ai/automation/rules/:id | owner, superadmin, test | aiadmin:e | — | — | — | yes | `server/src/routes/ai.ts` |
| UC-POST-AI-AUTOMATION-RULES-ID-TEST | POST /ai/automation/rules/:id/test | owner, superadmin, test | aiadmin:e | — | — | — | yes | `server/src/routes/ai.ts` |
| UC-POST-AI-DAMAGE-ASSESSMENTS | POST /ai/damage-assessments | owner, manager, advisor, frontdesk, test | jobcards:c | — | — | — | yes | `server/src/routes/ai.ts` |
| UC-POST-AI-DAMAGE-ASSESSMENTS-ID-DISCARD | POST /ai/damage-assessments/:id/discard | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/ai.ts` |
| UC-POST-AI-EXPLAIN | POST /ai/explain | owner, superadmin, manager, advisor, accountant +1 | ai:v | — | — | — | yes | `server/src/routes/ai.ts` |
| UC-POST-AI-TEMPLATES | POST /ai/templates | owner, superadmin, test | aiadmin:c | — | — | — | yes | `server/src/routes/ai.ts` |
| UC-POST-APPOINTMENT-REMINDERS-ID-SEND | POST /appointment-reminders/:id/send | owner, manager, advisor, frontdesk, callcenter +1 | appointments:e | — | — | — | — | `server/src/routes/appointment-reminders.ts` |
| UC-POST-APPOINTMENT-SERIES | POST /appointment-series | owner, manager, advisor, frontdesk, callcenter +2 | appointments:c | — | — | — | — | `server/src/routes/appointment-series.ts` |
| UC-POST-APPOINTMENT-SERIES-ID-END | POST /appointment-series/:id/end | owner, manager, advisor, frontdesk, callcenter +1 | appointments:e | — | — | — | — | `server/src/routes/appointment-series.ts` |
| UC-POST-APPOINTMENT-SERIES-ID-OCCURRENCES-CANCEL | POST /appointment-series/:id/occurrences/cancel | owner, manager, advisor, frontdesk, callcenter +1 | appointments:e | — | — | — | — | `server/src/routes/appointment-series.ts` |
| UC-POST-APPOINTMENT-SERIES-ID-OCCURRENCES-SKIP | POST /appointment-series/:id/occurrences/skip | owner, manager, advisor, frontdesk, callcenter +1 | appointments:e | — | — | — | — | `server/src/routes/appointment-series.ts` |
| UC-POST-APPOINTMENTS-ID-ARRIVE | POST /appointments/:id/arrive | owner, manager, advisor, frontdesk, callcenter +2 | appointments:c | — | — | — | — | `server/src/routes/workshop-floor.ts` |
| UC-POST-APPOINTMENTS-ID-JOB-CARD | POST /appointments/:id/job-card | owner, manager, advisor, frontdesk, test | jobcards:c | — | — | — | yes | `server/src/routes/workshop.ts` |
| UC-POST-APPOINTMENTS-ID-REMINDERS | POST /appointments/:id/reminders | owner, manager, advisor, frontdesk, callcenter +2 | appointments:c | — | — | — | — | `server/src/routes/appointment-reminders.ts` |
| UC-POST-AUTH-2FA-CONFIRM | POST /auth/2fa/confirm | — | public / auth | — | — | — | yes | `server/src/auth/factor-routes.ts` |
| UC-POST-AUTH-2FA-DISABLE | POST /auth/2fa/disable | — | public / auth | — | — | — | yes | `server/src/auth/factor-routes.ts` |
| UC-POST-AUTH-2FA-ENROL | POST /auth/2fa/enrol | — | public / auth | — | — | — | — | `server/src/auth/factor-routes.ts` |
| UC-POST-AUTH-2FA-RECOVERY-CODES | POST /auth/2fa/recovery-codes | — | public / auth | — | — | — | yes | `server/src/auth/factor-routes.ts` |
| UC-POST-AUTH-2FA-VERIFY | POST /auth/2fa/verify | — | public / auth | — | — | — | yes | `server/src/auth/factor-routes.ts` |
| UC-POST-AUTH-BIOMETRIC-CHALLENGE | POST /auth/biometric/challenge | — | public / auth | — | — | — | — | `server/src/auth/factor-routes.ts` |
| UC-DELETE-AUTH-BIOMETRIC-CREDENTIALS-ID | DELETE /auth/biometric/credentials/:id | — | public / auth | — | — | — | — | `server/src/auth/factor-routes.ts` |
| UC-POST-AUTH-BIOMETRIC-ENROL | POST /auth/biometric/enrol | — | public / auth | — | — | — | — | `server/src/auth/factor-routes.ts` |
| UC-POST-AUTH-BIOMETRIC-ENROL-VERIFY | POST /auth/biometric/enrol/verify | — | public / auth | — | — | — | yes | `server/src/auth/factor-routes.ts` |
| UC-POST-AUTH-BIOMETRIC-PUNCH-CHALLENGE | POST /auth/biometric/punch-challenge | — | public / auth | — | — | — | — | `server/src/auth/factor-routes.ts` |
| UC-POST-AUTH-BIOMETRIC-VERIFY | POST /auth/biometric/verify | — | public / auth | — | — | — | yes | `server/src/auth/factor-routes.ts` |
| UC-POST-AUTH-CHANGE-PASSWORD | POST /auth/change-password | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-DELETE-AUTH-CUSTOMER-PIN | DELETE /auth/customer/pin | — | public / auth | — | — | — | — | `server/src/auth/customer-pin-routes.ts` |
| UC-POST-AUTH-CUSTOMER-PIN-DEVICES | POST /auth/customer/pin/devices | — | public / auth | — | — | — | yes | `server/src/auth/customer-pin-routes.ts` |
| UC-DELETE-AUTH-CUSTOMER-PIN-DEVICES-ID | DELETE /auth/customer/pin/devices/:id | — | public / auth | — | — | — | — | `server/src/auth/customer-pin-routes.ts` |
| UC-POST-AUTH-CUSTOMER-PIN-REQUEST-OTP | POST /auth/customer/pin/request-otp | — | public / auth | — | — | — | — | `server/src/auth/customer-pin-routes.ts` |
| UC-POST-AUTH-CUSTOMER-PIN-SIGN-IN | POST /auth/customer/pin/sign-in | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-AUTH-DELETE-ACCOUNT | POST /auth/delete-account | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-AUTH-FORGOT-PASSWORD | POST /auth/forgot-password | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-AUTH-IMPERSONATION-END | POST /auth/impersonation/end | — | public / auth | — | — | — | — | `server/src/routes/platform-impersonation.ts` |
| UC-POST-AUTH-INVITE-TOKEN-ACCEPT | POST /auth/invite/:token/accept | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-AUTH-LOGIN | POST /auth/login | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-AUTH-LOGOUT | POST /auth/logout | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-PATCH-AUTH-ME | PATCH /auth/me | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-AUTH-REFRESH | POST /auth/refresh | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-AUTH-REGISTER | POST /auth/register | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-AUTH-REQUEST-OTP | POST /auth/request-otp | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-AUTH-RESET-PASSWORD | POST /auth/reset-password | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-DELETE-AUTH-SESSIONS-ID | DELETE /auth/sessions/:id | — | public / auth | — | — | — | — | `server/src/auth/routes.ts` |
| UC-POST-AUTH-SESSIONS-REVOKE-ALL | POST /auth/sessions/revoke-all | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-AUTH-SIGN-IN-NUMBER-CONFIRM | POST /auth/sign-in-number/confirm | — | public / auth | — | — | — | yes | `server/src/auth/sign-in-number-routes.ts` |
| UC-POST-AUTH-SIGN-IN-NUMBER-REMOVE | POST /auth/sign-in-number/remove | — | public / auth | — | — | — | yes | `server/src/auth/sign-in-number-routes.ts` |
| UC-POST-AUTH-SIGN-IN-NUMBER-REQUEST-CODE | POST /auth/sign-in-number/request-code | — | public / auth | — | — | — | yes | `server/src/auth/sign-in-number-routes.ts` |
| UC-POST-AUTH-SOCIAL-PROVIDER | POST /auth/social/:provider | — | public / auth | — | — | — | — | `server/src/auth/routes.ts` |
| UC-POST-AUTH-SSO-CALLBACK | POST /auth/sso/callback | — | public / auth | — | — | — | yes | `server/src/auth/factor-routes.ts` |
| UC-POST-AUTH-SSO-START | POST /auth/sso/start | — | public / auth | — | — | — | yes | `server/src/auth/factor-routes.ts` |
| UC-POST-AUTH-SWITCH-ROLE | POST /auth/switch-role | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-AUTH-VERIFY-OTP | POST /auth/verify-otp | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-AUTH-VERIFY-OTP-ORGANIZATION | POST /auth/verify-otp/organization | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-BACKUP-DRILLS | POST /backup/drills | owner, superadmin, test | superadmin:c | — | — | — | yes | `server/src/routes/backup-drills.ts` |
| UC-POST-BANK-STATEMENTS-ID-MATCH | POST /bank-statements/:id/match | accountant, test | accounting:e | — | — | — | yes | `server/src/routes/bank.ts` |
| UC-POST-BANK-STATEMENTS-IMPORT | POST /bank-statements/import | — | public / auth | — | — | — | yes | `server/src/routes/bank.ts` |
| UC-POST-BANK-STATEMENTS-SYNC | POST /bank-statements/sync | accountant, test | accounting:c | — | — | — | — | `server/src/routes/bank.ts` |
| UC-POST-BILLING-DISPUTES-ID-RESOLVE | POST /billing/disputes/:id/resolve | owner, manager, accountant, test | invoices:e | yes | — | — | yes | `server/src/routes/billing.ts` |
| UC-POST-BILLING-INVOICES-ID-CREDIT-NOTES | POST /billing/invoices/:id/credit-notes | owner, manager, accountant, test | invoices:e | yes | — | — | yes | `server/src/routes/billing.ts` |
| UC-POST-BILLING-INVOICES-ID-DISPUTES | POST /billing/invoices/:id/disputes | owner, manager, accountant, test | invoices:e | — | — | — | yes | `server/src/routes/billing.ts` |
| UC-POST-BILLING-INVOICES-ID-FIX-AND-RESUBMIT | POST /billing/invoices/:id/fix-and-resubmit | owner, manager, accountant, test | invoices:e | yes | — | — | yes | `server/src/routes/billing.ts` |
| UC-POST-BILLING-INVOICES-ID-SHORT-PAY | POST /billing/invoices/:id/short-pay | owner, manager, accountant, test | invoices:e | yes | — | — | yes | `server/src/routes/billing.ts` |
| UC-POST-BILLING-INVOICES-ID-SUBMIT | POST /billing/invoices/:id/submit | owner, manager, accountant, test | invoices:e | yes | — | — | yes | `server/src/routes/billing.ts` |
| UC-POST-BILLING-JOBS-ID-INVOICES | POST /billing/jobs/:id/invoices | owner, manager, advisor, accountant, frontdesk +1 | invoices:c | — | — | — | — | `server/src/routes/billing.ts` |
| UC-POST-BILLING-PAYMENTS | POST /billing/payments | owner, manager, advisor, accountant, frontdesk +1 | payments:c | — | yes | — | yes | `server/src/routes/billing.ts` |
| UC-POST-BILLING-PAYMENTS-ID-ALLOCATE | POST /billing/payments/:id/allocate | owner, manager, advisor, accountant, frontdesk +1 | payments:c | — | — | — | yes | `server/src/routes/billing.ts` |
| UC-POST-BRANCHES | POST /branches | owner, superadmin, test | admin:c | — | — | — | yes | `server/src/routes/branches.ts` |
| UC-POST-BRANDED-DOCUMENTS | POST /branded-documents | — | (dynamic: MODULE_FOR_KIND[kind]):? | — | — | — | yes | `server/src/routes/branded-documents.ts` |
| UC-POST-BRANDED-DOCUMENTS-ID-SEND | POST /branded-documents/:id/send | — | (dynamic: MODULE_FOR_KIND[kind]):? | — | — | — | yes | `server/src/routes/branded-documents.ts` |
| UC-POST-BRANDED-DOCUMENTS-PREVIEW | POST /branded-documents/preview | — | (dynamic: MODULE_FOR_KIND[kind]):? | — | — | — | yes | `server/src/routes/branded-documents.ts` |
| UC-POST-BUDGETS | POST /budgets | accountant, test | accounting:c | — | — | — | yes | `server/src/routes/budgets.ts` |
| UC-PATCH-BUDGETS-ID | PATCH /budgets/:id | accountant, test | accounting:e | — | — | — | yes | `server/src/routes/budgets.ts` |
| UC-POST-BUDGETS-ID-TRANSITION | POST /budgets/:id/transition | owner, superadmin, manager, accountant, test | accounting:v | yes | — | — | yes | `server/src/routes/budgets.ts` |
| UC-POST-CANNED-JOBS | POST /canned-jobs | owner, manager, advisor, test | estimates:c | — | — | — | yes | `server/src/routes/canned-jobs.ts` |
| UC-PATCH-CANNED-JOBS-ID | PATCH /canned-jobs/:id | owner, manager, advisor, test | estimates:e | — | — | — | yes | `server/src/routes/canned-jobs.ts` |
| UC-POST-CARD-ACCOUNTS | POST /card-accounts | owner, superadmin, manager, test | settings:e | — | — | — | yes | `server/src/routes/card-accounts.ts` |
| UC-DELETE-CARD-ACCOUNTS-ID | DELETE /card-accounts/:id | owner, superadmin, manager, test | settings:e | — | — | — | yes | `server/src/routes/card-accounts.ts` |
| UC-PATCH-CARD-ACCOUNTS-ID | PATCH /card-accounts/:id | owner, superadmin, manager, test | settings:e | — | — | — | yes | `server/src/routes/card-accounts.ts` |
| UC-POST-CARD-ACCOUNTS-ID-CHECK | POST /card-accounts/:id/check | owner, superadmin, manager, test | settings:e | — | — | — | yes | `server/src/routes/card-accounts.ts` |
| UC-POST-CERTIFICATIONS-DOCUMENTS | POST /certifications/documents | owner, hr, test | hr:? | — | — | — | — | `server/src/routes/certifications.ts` |
| UC-POST-CERTIFICATIONS-RECORDS | POST /certifications/records | owner, hr, test | hr:? | — | — | — | yes | `server/src/routes/certifications.ts` |
| UC-PATCH-CERTIFICATIONS-RECORDS-ID | PATCH /certifications/records/:id | owner, hr, test | hr:? | — | — | — | yes | `server/src/routes/certifications.ts` |
| UC-POST-CERTIFICATIONS-RECORDS-ID-REVOKE | POST /certifications/records/:id/revoke | owner, hr, test | hr:? | — | — | — | yes | `server/src/routes/certifications.ts` |
| UC-POST-CERTIFICATIONS-TYPES | POST /certifications/types | owner, hr, test | hr:? | — | — | — | yes | `server/src/routes/certifications.ts` |
| UC-PATCH-CERTIFICATIONS-TYPES-ID | PATCH /certifications/types/:id | owner, hr, test | hr:? | — | — | — | yes | `server/src/routes/certifications.ts` |
| UC-POST-COMMISSIONS-RULES | POST /commissions/rules | owner, hr, test | hr:c | — | — | — | yes | `server/src/routes/commissions.ts` |
| UC-PATCH-COMMISSIONS-RULES-ID | PATCH /commissions/rules/:id | owner, hr, test | hr:e | — | — | — | yes | `server/src/routes/commissions.ts` |
| UC-POST-CREDIT-NOTES-ID-CANCEL | POST /credit-notes/:id/cancel | owner, manager, accountant, test | invoices:e | — | — | — | — | `server/src/routes/invoices.ts` |
| UC-POST-CREDIT-NOTES-ID-CARD-REFUND | POST /credit-notes/:id/card-refund | owner, manager, advisor, accountant, frontdesk +1 | payments:c | yes | yes | yes | yes | `server/src/routes/payments.ts` |
| UC-POST-CREDIT-NOTES-ID-ISSUE | POST /credit-notes/:id/issue | owner, manager, accountant, test | invoices:e | yes | — | — | — | `server/src/routes/invoices.ts` |
| UC-POST-CREDIT-NOTES-ID-REFUND | POST /credit-notes/:id/refund | owner, manager, advisor, accountant, frontdesk +1 | payments:c | yes | yes | — | yes | `server/src/routes/invoices.ts` |
| UC-POST-CRM-AUTOMATION-RULES | POST /crm/automation/rules | owner, manager, advisor, callcenter, test | crm:c | — | — | — | — | `server/src/routes/marketing-automation.ts` |
| UC-PATCH-CRM-AUTOMATION-RULES-ID | PATCH /crm/automation/rules/:id | owner, manager, advisor, callcenter, test | crm:e | — | — | — | — | `server/src/routes/marketing-automation.ts` |
| UC-POST-CRM-AUTOMATION-RULES-ID-RUN | POST /crm/automation/rules/:id/run | owner, manager, advisor, callcenter, test | crm:e | — | — | — | — | `server/src/routes/marketing-automation.ts` |
| UC-POST-CRM-CAMPAIGN-SENDS | POST /crm/campaign-sends | owner, manager, advisor, callcenter, test | crm:? | — | — | — | — | `server/src/routes/campaigns.ts` |
| UC-POST-CRM-CAMPAIGN-SENDS-ID-CANCEL | POST /crm/campaign-sends/:id/cancel | owner, manager, advisor, callcenter, test | crm:? | — | — | — | — | `server/src/routes/campaigns.ts` |
| UC-POST-CRM-CAMPAIGNS-ID-SEND | POST /crm/campaigns/:id/send | owner, manager, advisor, callcenter, test | crm:e | — | — | — | yes | `server/src/routes/crm.ts` |
| UC-POST-CRM-CUSTOMER-SEGMENTS | POST /crm/customer-segments | owner, manager, advisor, callcenter, test | crm:c | — | — | — | yes | `server/src/routes/customer-segments.ts` |
| UC-DELETE-CRM-CUSTOMER-SEGMENTS-ID | DELETE /crm/customer-segments/:id | owner, manager, callcenter, test | crm:d | — | — | — | — | `server/src/routes/customer-segments.ts` |
| UC-POST-CRM-CUSTOMER-SEGMENTS-ID-REFRESH | POST /crm/customer-segments/:id/refresh | owner, manager, advisor, callcenter, test | crm:e | — | — | — | yes | `server/src/routes/customer-segments.ts` |
| UC-POST-CRM-CUSTOMER-SEGMENTS-PREVIEW | POST /crm/customer-segments/preview | owner, superadmin, manager, advisor, callcenter +1 | crm:v | — | — | — | yes | `server/src/routes/customer-segments.ts` |
| UC-POST-CRM-LEADS-ID-CONVERT | POST /crm/leads/:id/convert | owner, manager, advisor, callcenter, test | crm:c | — | — | — | yes | `server/src/routes/crm.ts` |
| UC-POST-CRM-LOYALTY-CUSTOMERS-CUSTOMERID-ENTRIES | POST /crm/loyalty/customers/:customerId/entries | owner, manager, advisor, callcenter, test | crm:c | — | — | — | — | `server/src/routes/loyalty.ts` |
| UC-POST-CRM-LOYALTY-ENTRIES-ENTRYID-REVERSE | POST /crm/loyalty/entries/:entryId/reverse | owner, manager, advisor, callcenter, test | crm:e | — | — | — | — | `server/src/routes/loyalty.ts` |
| UC-POST-CRM-PORTAL-MESSAGES | POST /crm/portal-messages | owner, manager, advisor, callcenter, test | crm:c | — | — | — | yes | `server/src/routes/portal.ts` |
| UC-POST-CRM-PUBLIC-LEADS-ID-PROMOTE | POST /crm/public-leads/:id/promote | owner, manager, advisor, callcenter, test | crm:c | — | — | — | — | `server/src/routes/public-leads.ts` |
| UC-POST-CRM-REFERRALS | POST /crm/referrals | owner, manager, advisor, callcenter, test | crm:c | — | — | — | — | `server/src/routes/referrals.ts` |
| UC-POST-CRM-REFERRALS-ID-CANCEL | POST /crm/referrals/:id/cancel | owner, manager, advisor, callcenter, test | crm:e | — | — | — | — | `server/src/routes/referrals.ts` |
| UC-POST-CRM-REFERRALS-ID-REWARD | POST /crm/referrals/:id/reward | owner, manager, advisor, callcenter, test | crm:e | — | — | — | — | `server/src/routes/referrals.ts` |
| UC-POST-CRM-REFERRALS-CODES | POST /crm/referrals/codes | owner, manager, advisor, callcenter, test | crm:c | — | — | yes | — | `server/src/routes/referrals.ts` |
| UC-POST-CRM-REVIEWS-ID-CALL | POST /crm/reviews/:id/call | owner, manager, advisor, callcenter, test | crm:c | — | — | — | — | `server/src/routes/reviews.ts` |
| UC-POST-CUSTOMER-APP-BOOKINGS | POST /customer-app/bookings | owner, superadmin, manager, advisor, frontdesk +3 | portalcustomer:v | — | — | — | yes | `server/src/routes/customer-booking.ts` |
| UC-POST-CUSTOMER-APP-CARD-PAYMENTS-ID-CANCEL | POST /customer-app/card-payments/:id/cancel | owner, superadmin, manager, advisor, frontdesk +3 | portalcustomer:v | — | — | yes | yes | `server/src/routes/customer-payments.ts` |
| UC-POST-CUSTOMER-APP-CARD-PAYMENTS-ID-CONFIRM | POST /customer-app/card-payments/:id/confirm | owner, superadmin, manager, advisor, frontdesk +3 | portalcustomer:v | — | — | yes | yes | `server/src/routes/customer-payments.ts` |
| UC-PATCH-CUSTOMER-APP-CATALOGUE-CANNED-JOBS-ID | PATCH /customer-app/catalogue/canned-jobs/:id | — | (dynamic: module):e | — | — | — | yes | `server/src/routes/customer-app.ts` |
| UC-PATCH-CUSTOMER-APP-CATALOGUE-PARTS-ID | PATCH /customer-app/catalogue/parts/:id | — | (dynamic: module):e | — | — | — | yes | `server/src/routes/customer-app.ts` |
| UC-POST-CUSTOMER-APP-ERASURE-REQUESTS | POST /customer-app/erasure-requests | owner, superadmin, manager, advisor, frontdesk +3 | portalcustomer:v | — | — | — | yes | `server/src/routes/pdpl.ts` |
| UC-POST-CUSTOMER-APP-INSURANCE-INCIDENTS | POST /customer-app/insurance/incidents | owner, superadmin, manager, advisor, frontdesk +3 | portalcustomer:v | — | — | — | yes | `server/src/routes/customer-app.ts` |
| UC-POST-CUSTOMER-APP-INVOICES-ID-CARD-PAYMENT | POST /customer-app/invoices/:id/card-payment | owner, superadmin, manager, advisor, frontdesk +3 | portalcustomer:v | — | — | yes | yes | `server/src/routes/customer-payments.ts` |
| UC-POST-CUSTOMER-APP-NOTIFICATION-PREFERENCES-MARKETING-CONSENT | POST /customer-app/notification-preferences/marketing-consent | owner, superadmin, manager, advisor, frontdesk +3 | portalcustomer:v | — | — | — | yes | `server/src/routes/customer-notification-preferences.ts` |
| UC-POST-CUSTOMER-APP-NOTIFICATIONS | POST /customer-app/notifications | owner, manager, advisor, callcenter, test | crm:c | — | — | — | yes | `server/src/routes/customer-app.ts` |
| UC-POST-CUSTOMER-APP-NOTIFICATIONS-ID-READ | POST /customer-app/notifications/:id/read | owner, superadmin, manager, advisor, frontdesk +3 | portalcustomer:v | — | — | — | — | `server/src/routes/customer-app.ts` |
| UC-POST-CUSTOMER-APP-NOTIFICATIONS-READ-ALL | POST /customer-app/notifications/read-all | owner, superadmin, manager, advisor, frontdesk +3 | portalcustomer:v | — | — | — | — | `server/src/routes/customer-app.ts` |
| UC-POST-CUSTOMER-APP-PRIVACY-REQUESTS | POST /customer-app/privacy-requests | owner, superadmin, manager, advisor, frontdesk +3 | portalcustomer:v | — | — | — | yes | `server/src/routes/pdpl.ts` |
| UC-POST-CUSTOMER-APP-PRIVACY-REQUESTS-ID-WITHDRAW | POST /customer-app/privacy-requests/:id/withdraw | owner, superadmin, manager, advisor, frontdesk +3 | portalcustomer:v | — | — | — | — | `server/src/routes/pdpl.ts` |
| UC-POST-CUSTOMER-APP-WALLET-TOKENS | POST /customer-app/wallet/tokens | owner, superadmin, manager, advisor, frontdesk +3 | portalcustomer:v | — | — | — | yes | `server/src/routes/customer-app.ts` |
| UC-DELETE-CUSTOMER-APP-WALLET-TOKENS-ID | DELETE /customer-app/wallet/tokens/:id | owner, superadmin, manager, advisor, frontdesk +3 | portalcustomer:v | — | — | — | — | `server/src/routes/customer-app.ts` |
| UC-POST-CUSTOMER-APP-WORK-ID-APPROVAL-LINK | POST /customer-app/work/:id/approval-link | owner, superadmin, manager, advisor, frontdesk +3 | portalcustomer:v | — | — | — | yes | `server/src/routes/customer-work.ts` |
| UC-POST-CUSTOMER-REGISTER-ID-NOTES | POST /customer-register/:id/notes | owner, manager, advisor, frontdesk, callcenter +1 | customers:e | — | — | — | yes | `server/src/routes/customer-notes.ts` |
| UC-POST-CUSTOMERS-ID-PORTAL-ACCESS | POST /customers/:id/portal-access | owner, manager, advisor, frontdesk, callcenter +1 | customers:e | — | — | — | — | `server/src/auth/routes.ts` |
| UC-POST-DAILY-CLOSE | POST /daily-close | owner, manager, accountant, test | payments:a | — | yes | — | yes | `server/src/routes/daily-close.ts` |
| UC-POST-DATA-IMPORT-ENTITY | POST /data-import/:entity | owner, superadmin, test | admin:c | — | — | — | yes | `server/src/routes/data-import.ts` |
| UC-POST-DEBIT-NOTES-ID-CANCEL | POST /debit-notes/:id/cancel | owner, manager, accountant, test | invoices:e | — | — | — | — | `server/src/routes/debit-notes.ts` |
| UC-POST-DEBIT-NOTES-ID-CREDIT-NOTES | POST /debit-notes/:id/credit-notes | owner, manager, accountant, test | invoices:e | — | yes | — | yes | `server/src/routes/debit-notes.ts` |
| UC-POST-DEBIT-NOTES-ID-ISSUE | POST /debit-notes/:id/issue | owner, manager, accountant, test | invoices:e | yes | — | — | — | `server/src/routes/debit-notes.ts` |
| UC-POST-DEBIT-NOTES-ID-PAYMENTS | POST /debit-notes/:id/payments | owner, manager, advisor, accountant, frontdesk +1 | payments:c | — | yes | — | yes | `server/src/routes/debit-notes.ts` |
| UC-DELETE-DEVICES-PUSH-TOKEN | DELETE /devices/push-token | — | public / auth | — | — | — | yes | `server/src/routes/push.ts` |
| UC-POST-DEVICES-PUSH-TOKEN | POST /devices/push-token | — | public / auth | — | — | — | yes | `server/src/routes/push.ts` |
| UC-POST-DIAGNOSTICS-DEVICES-ID-CLEAR-CODES | POST /diagnostics/devices/:id/clear-codes | owner, manager, advisor, technician, test | jobcards:e | — | — | — | — | `server/src/routes/obd.ts` |
| UC-POST-DIAGNOSTICS-DEVICES-ID-RESCAN | POST /diagnostics/devices/:id/rescan | owner, manager, advisor, technician, test | jobcards:e | — | — | — | — | `server/src/routes/obd.ts` |
| UC-POST-DISCOUNT-CODES | POST /discount-codes | owner, superadmin, manager, test | settings:e | — | — | — | — | `server/src/routes/promotions.ts` |
| UC-PATCH-DISCOUNT-CODES-ID | PATCH /discount-codes/:id | owner, superadmin, manager, test | settings:e | — | — | — | — | `server/src/routes/promotions.ts` |
| UC-POST-DISCOUNT-CODES-VALIDATE | POST /discount-codes/validate | owner, superadmin, manager, advisor, technician +6 | estimates:v | — | — | — | — | `server/src/routes/promotions.ts` |
| UC-POST-DOCUMENT-EXPIRIES-ID-ACKNOWLEDGE | POST /document-expiries/:id/acknowledge | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | — | `server/src/routes/document-expiry.ts` |
| UC-POST-DOCUMENT-EXPIRY-SWEEP | POST /document-expiry/sweep | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | — | `server/src/routes/document-expiry.ts` |
| UC-POST-DOCUMENT-TEMPLATES-PREVIEW | POST /document-templates/preview | owner, superadmin, manager, test | admin:v | — | — | — | yes | `server/src/routes/document-templates.ts` |
| UC-POST-DOCUMENTS-UPLOAD | POST /documents/upload | owner, superadmin, test | admin:c | — | — | — | yes | `server/src/routes/documents.ts` |
| UC-POST-ERASURE-REQUESTS | POST /erasure-requests | owner, superadmin, test | admin:e | — | — | — | yes | `server/src/routes/erasure-requests.ts` |
| UC-POST-ERASURE-REQUESTS-ID-EXECUTE | POST /erasure-requests/:id/execute | owner, superadmin, test | admin:x | — | — | — | — | `server/src/routes/erasure-requests.ts` |
| UC-POST-ERASURE-REQUESTS-ID-IDENTIFY | POST /erasure-requests/:id/identify | owner, superadmin, test | admin:e | — | — | — | yes | `server/src/routes/erasure-requests.ts` |
| UC-POST-ERASURE-REQUESTS-ID-REFUSE | POST /erasure-requests/:id/refuse | owner, superadmin, test | admin:e | — | — | — | yes | `server/src/routes/erasure-requests.ts` |
| UC-POST-ERASURE-REQUESTS-ID-VERIFY-IDENTITY | POST /erasure-requests/:id/verify-identity | owner, superadmin, test | admin:e | — | — | — | yes | `server/src/routes/erasure-requests.ts` |
| UC-POST-ERASURE-REQUESTS-ID-VERIFY-IDENTITY-OFFICIAL | POST /erasure-requests/:id/verify-identity-official | owner, superadmin, test | admin:e | — | — | — | — | `server/src/routes/erasure-requests.ts` |
| UC-POST-ESTIMATE-VERSIONS-ID-DECISIONS | POST /estimate-versions/:id/decisions | owner, manager, test | estimates:a | — | — | — | yes | `server/src/routes/estimate-versions.ts` |
| UC-POST-ESTIMATE-VERSIONS-ID-REQUEST-REVISION | POST /estimate-versions/:id/request-revision | owner, manager, test | estimates:a | — | — | — | yes | `server/src/routes/estimate-versions.ts` |
| UC-POST-ESTIMATE-VERSIONS-ID-SEND | POST /estimate-versions/:id/send | owner, manager, advisor, test | estimates:e | — | — | — | — | `server/src/routes/estimate-versions.ts` |
| UC-POST-ESTIMATES | POST /estimates | owner, manager, advisor, test | estimates:c | — | — | — | yes | `server/src/routes/estimates.ts` |
| UC-PATCH-ESTIMATES-ID | PATCH /estimates/:id | owner, manager, advisor, test | estimates:e | — | — | — | yes | `server/src/routes/estimates.ts` |
| UC-DELETE-ESTIMATES-ID-APPLY-DISCOUNT-CODE | DELETE /estimates/:id/apply-discount-code | owner, manager, advisor, test | estimates:c | — | — | — | — | `server/src/routes/promotions.ts` |
| UC-POST-ESTIMATES-ID-APPLY-DISCOUNT-CODE | POST /estimates/:id/apply-discount-code | owner, manager, advisor, test | estimates:c | — | — | — | — | `server/src/routes/promotions.ts` |
| UC-POST-ESTIMATES-ID-APPROVE | POST /estimates/:id/approve | owner, manager, test | estimates:a | yes | — | — | yes | `server/src/routes/estimates.ts` |
| UC-POST-ESTIMATES-ID-CUSTOMER-SIGN | POST /estimates/:id/customer-sign | owner, manager, advisor, test | estimates:e | — | — | — | yes | `server/src/routes/estimate-otp.ts` |
| UC-POST-ESTIMATES-ID-INVOICE | POST /estimates/:id/invoice | owner, manager, advisor, accountant, frontdesk +1 | invoices:c | — | yes | — | yes | `server/src/routes/invoices.ts` |
| UC-POST-ESTIMATES-ID-ISSUE-APPROVAL-LINK | POST /estimates/:id/issue-approval-link | owner, manager, advisor, test | estimates:e | — | — | — | yes | `server/src/routes/approval-links.ts` |
| UC-POST-ESTIMATES-ID-LINES-LINEID-DECLINE | POST /estimates/:id/lines/:lineId/decline | owner, manager, test | estimates:a | — | — | — | yes | `server/src/routes/estimates.ts` |
| UC-POST-ESTIMATES-ID-PASSKEY-SIGN | POST /estimates/:id/passkey-sign | — | public / auth | — | — | — | yes | `server/src/routes/estimate-signing.ts` |
| UC-POST-ESTIMATES-ID-PASSKEY-SIGN-OPTIONS | POST /estimates/:id/passkey-sign/options | — | public / auth | — | — | — | yes | `server/src/routes/estimate-signing.ts` |
| UC-POST-ESTIMATES-ID-REJECT | POST /estimates/:id/reject | owner, manager, test | estimates:a | — | — | — | — | `server/src/routes/estimates.ts` |
| UC-POST-ESTIMATES-ID-REQUEST-APPROVAL-OTP | POST /estimates/:id/request-approval-otp | owner, manager, advisor, test | estimates:e | — | — | — | — | `server/src/routes/estimate-otp.ts` |
| UC-POST-ESTIMATES-ID-REVOKE-APPROVAL-LINK | POST /estimates/:id/revoke-approval-link | owner, manager, advisor, test | estimates:e | — | — | — | yes | `server/src/routes/approval-links.ts` |
| UC-POST-ESTIMATES-ID-SIGN-ON-BEHALF | POST /estimates/:id/sign-on-behalf | owner, manager, advisor, test | signonbehalf:c | — | — | — | yes | `server/src/routes/estimate-signing.ts` |
| UC-POST-ESTIMATES-ID-SIGN-WITH-PIN | POST /estimates/:id/sign-with-pin | — | public / auth | — | — | — | yes | `server/src/routes/estimate-signing.ts` |
| UC-POST-ESTIMATES-ID-SUPPLEMENTS | POST /estimates/:id/supplements | owner, manager, advisor, test | estimates:e | — | — | — | yes | `server/src/routes/estimate-versions.ts` |
| UC-POST-ESTIMATES-ID-VERIFY-APPROVAL-OTP | POST /estimates/:id/verify-approval-otp | owner, manager, advisor, test | estimates:e | — | — | — | yes | `server/src/routes/estimate-otp.ts` |
| UC-POST-ESTIMATES-ID-VERSIONS | POST /estimates/:id/versions | owner, manager, advisor, test | estimates:e | — | — | — | yes | `server/src/routes/estimate-versions.ts` |
| UC-POST-ESTIMATES-ID-VIDEOS | POST /estimates/:id/videos | owner, manager, advisor, test | estimates:e | — | — | — | yes | `server/src/routes/estimate-videos.ts` |
| UC-POST-FLEET-CHECK-INS | POST /fleet/check-ins | owner, manager, advisor, frontdesk, test | jobcards:c | — | — | — | yes | `server/src/routes/fleet-flow.ts` |
| UC-POST-FLEET-JOBS-ID-COLLECTOR-CHECK | POST /fleet/jobs/:id/collector-check | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/fleet-flow.ts` |
| UC-POST-FLEET-JOBS-ID-RELEASE-OVERRIDES | POST /fleet/jobs/:id/release-overrides | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/fleet-flow.ts` |
| UC-POST-FLEET-PAYMENT-NOTICES-ID-ALLOCATE | POST /fleet/payment-notices/:id/allocate | owner, manager, advisor, accountant, frontdesk +1 | payments:c | — | — | — | yes | `server/src/routes/fleet-flow.ts` |
| UC-POST-FLEET-PAYMENT-NOTICES-ID-REJECT | POST /fleet/payment-notices/:id/reject | owner, manager, advisor, accountant, frontdesk +1 | payments:c | — | — | — | yes | `server/src/routes/fleet-flow.ts` |
| UC-POST-FLEET-RELEASE-OVERRIDES-ID-DECISION | POST /fleet/release-overrides/:id/decision | owner, manager, accountant, test | invoices:a | — | — | — | yes | `server/src/routes/fleet-flow.ts` |
| UC-POST-FLEET-STATEMENTS-ISSUE | POST /fleet/statements/issue | owner, manager, advisor, accountant, frontdesk +1 | invoices:c | — | — | — | yes | `server/src/routes/fleet-flow.ts` |
| UC-POST-FLEETS-ID-RENEW | POST /fleets/:id/renew | owner, manager, advisor, frontdesk, callcenter +1 | customers:e | — | — | — | yes | `server/src/routes/fleets.ts` |
| UC-POST-FLEETS-ID-VERSIONS | POST /fleets/:id/versions | owner, manager, advisor, frontdesk, callcenter +1 | customers:e | — | — | — | yes | `server/src/routes/fleets.ts` |
| UC-POST-FLEETS-ID-VERSIONS-VERSIONID-DECIDE | POST /fleets/:id/versions/:versionId/decide | owner, manager, advisor, frontdesk, callcenter +1 | customers:e | — | — | — | yes | `server/src/routes/fleets.ts` |
| UC-POST-FUEL-LOGS | POST /fuel-logs | owner, manager, advisor, frontdesk, customer +1 | vehicles:c | — | — | — | yes | `server/src/routes/fuel-logs.ts` |
| UC-POST-FUEL-LOGS-IMPORT | POST /fuel-logs/import | owner, manager, advisor, frontdesk, customer +1 | vehicles:c | — | — | — | yes | `server/src/routes/fuel-logs.ts` |
| UC-POST-GATE-PASSES-SCAN | POST /gate-passes/scan | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/gate-pass.ts` |
| UC-POST-GATEWAY-PAYMENTS-ID-APPLY | POST /gateway-payments/:id/apply | owner, manager, advisor, accountant, frontdesk +1 | payments:c | yes | — | — | — | `server/src/routes/payments.ts` |
| UC-POST-GATEWAY-PAYMENTS-ID-CANCEL | POST /gateway-payments/:id/cancel | owner, manager, advisor, accountant, frontdesk +1 | payments:c | — | — | yes | — | `server/src/routes/payments.ts` |
| UC-POST-GATEWAY-PAYMENTS-ID-CONFIRM | POST /gateway-payments/:id/confirm | owner, manager, advisor, accountant, frontdesk +1 | payments:c | yes | — | yes | — | `server/src/routes/payments.ts` |
| UC-POST-GATEWAY-PAYMENTS-ID-REFUND-UNAPPLIED | POST /gateway-payments/:id/refund-unapplied | owner, manager, advisor, accountant, frontdesk +1 | payments:c | yes | yes | — | — | `server/src/routes/payments.ts` |
| UC-POST-GATEWAY-REFUNDS-ID-RESOLVE | POST /gateway-refunds/:id/resolve | owner, manager, advisor, accountant, frontdesk +1 | payments:c | yes | — | — | — | `server/src/routes/payments.ts` |
| UC-POST-INSPECTION-FINDINGS-ID-ADVISOR-RELEASE | POST /inspection-findings/:id/advisor-release | owner, manager, advisor, test | estimates:e | — | — | — | yes | `server/src/routes/inspection.ts` |
| UC-POST-INSPECTION-FINDINGS-ID-MEDIA | POST /inspection-findings/:id/media | owner, manager, advisor, frontdesk, test | jobcards:c | — | — | — | — | `server/src/routes/inspection.ts` |
| UC-POST-INSPECTION-FINDINGS-ID-REQUEST-CHECK | POST /inspection-findings/:id/request-check | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/inspection.ts` |
| UC-POST-INSPECTION-FINDINGS-ID-SUPERVISOR-DECISION | POST /inspection-findings/:id/supervisor-decision | owner, manager, advisor, qc, test | jobcards:a | — | — | — | yes | `server/src/routes/inspection.ts` |
| UC-POST-INSURANCE-CLAIMS | POST /insurance-claims | advisor, accountant, test | insurance:c | — | — | — | yes | `server/src/routes/insurance-claims.ts` |
| UC-POST-INSURANCE-CLAIMS-ID-APPROVE | POST /insurance-claims/:id/approve | owner, accountant, test | insurance:a | yes | — | — | yes | `server/src/routes/insurance-claims.ts` |
| UC-POST-INSURANCE-CLAIMS-ID-AUTHORIZE | POST /insurance-claims/:id/authorize | owner, accountant, test | insurance:a | yes | — | — | yes | `server/src/routes/insurance-incidents.ts` |
| UC-POST-INSURANCE-CLAIMS-ID-EVENTS | POST /insurance-claims/:id/events | advisor, accountant, test | insurance:c | — | — | — | yes | `server/src/routes/insurance-incidents.ts` |
| UC-POST-INSURANCE-CLAIMS-ID-PAY | POST /insurance-claims/:id/pay | owner, accountant, test | payments:e | — | — | — | — | `server/src/routes/insurance-claims.ts` |
| UC-POST-INSURANCE-CLAIMS-ID-REJECT | POST /insurance-claims/:id/reject | owner, accountant, test | insurance:a | — | — | — | — | `server/src/routes/insurance-claims.ts` |
| UC-POST-INSURANCE-CLAIMS-ID-SUPPLEMENTS | POST /insurance-claims/:id/supplements | advisor, accountant, test | insurance:c | — | — | — | yes | `server/src/routes/insurance-incidents.ts` |
| UC-POST-INSURANCE-INCIDENTS | POST /insurance-incidents | advisor, accountant, test | insurance:c | — | — | — | yes | `server/src/routes/insurance-incidents.ts` |
| UC-POST-INSURANCE-INCIDENTS-ID-CLAIMS | POST /insurance-incidents/:id/claims | advisor, accountant, test | insurance:c | — | — | — | yes | `server/src/routes/insurance-incidents.ts` |
| UC-POST-INSURANCE-INCIDENTS-ID-EVENTS | POST /insurance-incidents/:id/events | advisor, accountant, test | insurance:c | — | — | — | yes | `server/src/routes/insurance-incidents.ts` |
| UC-POST-INSURANCE-INCIDENTS-ID-PARTIES | POST /insurance-incidents/:id/parties | advisor, accountant, test | insurance:c | — | — | — | yes | `server/src/routes/insurance-incidents.ts` |
| UC-POST-INSURANCE-SUPPLEMENTS-ID-RESPOND | POST /insurance-supplements/:id/respond | owner, accountant, test | insurance:a | — | — | — | yes | `server/src/routes/insurance-incidents.ts` |
| UC-POST-INSURANCE-REMITTANCES | POST /insurance/remittances | owner, manager, advisor, accountant, frontdesk +1 | payments:c | — | — | — | yes | `server/src/routes/insurance-flow.ts` |
| UC-DELETE-INTEGRATION-CENTER-KEY-CREDENTIALS | DELETE /integration-center/:key/credentials | owner, superadmin, manager, test | settings:e | — | — | — | — | `server/src/routes/integration-center.ts` |
| UC-POST-INTEGRATION-CENTER-KEY-HEALTH-CHECK | POST /integration-center/:key/health-check | owner, superadmin, manager, test | settings:e | — | — | — | — | `server/src/routes/integration-center.ts` |
| UC-POST-INTEGRATION-CENTER-KEY-SYNC | POST /integration-center/:key/sync | owner, superadmin, manager, test | settings:e | — | — | — | — | `server/src/routes/integration-center.ts` |
| UC-POST-INTEGRATIONS-OEM-SUBSCRIPTIONS | POST /integrations/oem-subscriptions | owner, superadmin, test | settings:c | — | — | — | yes | `server/src/routes/oem-subscriptions.ts` |
| UC-PATCH-INTEGRATIONS-OEM-SUBSCRIPTIONS-ID | PATCH /integrations/oem-subscriptions/:id | owner, superadmin, manager, test | settings:e | — | — | — | yes | `server/src/routes/oem-subscriptions.ts` |
| UC-POST-INVENTORY-ID-MOVEMENT | POST /inventory/:id/movement | owner, manager, parts, procurement, test | inventory:e | — | yes | — | yes | `server/src/routes/inventory.ts` |
| UC-DELETE-INVENTORY-ID-RESERVATION | DELETE /inventory/:id/reservation | owner, manager, parts, procurement, test | inventory:e | — | — | — | yes | `server/src/routes/inventory.ts` |
| UC-POST-INVENTORY-ID-RESERVATION | POST /inventory/:id/reservation | owner, manager, parts, procurement, test | inventory:e | — | — | — | yes | `server/src/routes/inventory.ts` |
| UC-POST-INVOICES | POST /invoices | owner, manager, advisor, accountant, frontdesk +1 | invoices:c | — | yes | — | yes | `server/src/routes/invoices.ts` |
| UC-PATCH-INVOICES-ID | PATCH /invoices/:id | owner, manager, accountant, test | invoices:e | — | — | — | yes | `server/src/routes/invoices.ts` |
| UC-DELETE-INVOICES-ID-APPLY-DISCOUNT-CODE | DELETE /invoices/:id/apply-discount-code | owner, manager, advisor, accountant, frontdesk +1 | invoices:c | — | — | — | — | `server/src/routes/promotions.ts` |
| UC-POST-INVOICES-ID-APPLY-DISCOUNT-CODE | POST /invoices/:id/apply-discount-code | owner, manager, advisor, accountant, frontdesk +1 | invoices:c | — | — | — | — | `server/src/routes/promotions.ts` |
| UC-POST-INVOICES-ID-CHECKOUT | POST /invoices/:id/checkout | owner, manager, advisor, accountant, frontdesk +1 | payments:c | — | yes | yes | yes | `server/src/routes/payments.ts` |
| UC-POST-INVOICES-ID-CREDIT-NOTES | POST /invoices/:id/credit-notes | owner, manager, accountant, test | invoices:e | — | yes | — | yes | `server/src/routes/invoices.ts` |
| UC-POST-INVOICES-ID-DEBIT-NOTES | POST /invoices/:id/debit-notes | owner, manager, accountant, test | invoices:e | — | yes | — | yes | `server/src/routes/debit-notes.ts` |
| UC-POST-INVOICES-ID-ISSUE | POST /invoices/:id/issue | owner, manager, accountant, test | invoices:e | yes | — | — | — | `server/src/routes/invoices.ts` |
| UC-POST-INVOICES-ID-PAYMENTS | POST /invoices/:id/payments | owner, manager, advisor, accountant, frontdesk +1 | payments:c | — | yes | — | yes | `server/src/routes/invoices.ts` |
| UC-POST-JOB-CARDS-ID-DELIVERY-SIGNOFF | POST /job-cards/:id/delivery-signoff | owner, manager, advisor, technician, test | jobcards:e | — | — | — | — | `server/src/routes/delivery.ts` |
| UC-POST-JOB-CARDS-ID-DIAGNOSTIC-COPIES | POST /job-cards/:id/diagnostic-copies | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/diagnostics.ts` |
| UC-POST-JOB-CARDS-ID-DIAGNOSTIC-FINDINGS | POST /job-cards/:id/diagnostic-findings | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/diagnostics.ts` |
| UC-POST-JOB-CARDS-ID-DIAGNOSTIC-LABOUR | POST /job-cards/:id/diagnostic-labour | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/diagnostics.ts` |
| UC-POST-JOB-CARDS-ID-DIAGNOSTIC-PARTS | POST /job-cards/:id/diagnostic-parts | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/diagnostics.ts` |
| UC-POST-JOB-CARDS-ID-DIAGNOSTIC-STAGES | POST /job-cards/:id/diagnostic-stages | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/diagnostics.ts` |
| UC-POST-JOB-CARDS-ID-GATE-PASS | POST /job-cards/:id/gate-pass | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/gate-pass.ts` |
| UC-POST-JOB-CARDS-ID-INSPECTION-FINDINGS | POST /job-cards/:id/inspection-findings | owner, manager, advisor, frontdesk, test | jobcards:c | — | — | — | yes | `server/src/routes/inspection.ts` |
| UC-POST-JOB-CARDS-ID-PART-WARRANTIES | POST /job-cards/:id/part-warranties | owner, manager, advisor, technician, test | jobcards:e | — | — | — | — | `server/src/routes/part-warranties.ts` |
| UC-POST-JOB-HOLDS-ID-RELEASE | POST /job-holds/:id/release | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/workshop-floor.ts` |
| UC-POST-JOB-TIMER-PAUSE | POST /job-timer/pause | owner, manager, technician, test | timeclock:c | — | — | — | — | `server/src/routes/job-timer.ts` |
| UC-POST-JOB-TIMER-PAUSES-ID-APPROVE | POST /job-timer/pauses/:id/approve | owner, test | timeclock:a | — | — | — | — | `server/src/routes/job-timer.ts` |
| UC-POST-JOB-TIMER-PAUSES-ID-REJECT | POST /job-timer/pauses/:id/reject | owner, test | timeclock:a | — | — | — | — | `server/src/routes/job-timer.ts` |
| UC-POST-JOB-TIMER-RESUME | POST /job-timer/resume | owner, manager, technician, test | timeclock:c | — | — | — | — | `server/src/routes/job-timer.ts` |
| UC-POST-JOB-TIMER-START | POST /job-timer/start | owner, manager, technician, test | timeclock:c | — | — | — | — | `server/src/routes/job-timer.ts` |
| UC-POST-JOB-TIMER-STOP | POST /job-timer/stop | owner, manager, technician, test | timeclock:c | — | — | — | — | `server/src/routes/job-timer.ts` |
| UC-POST-JOBS-ID-ASSIGN | POST /jobs/:id/assign | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/workshop.ts` |
| UC-POST-JOBS-ID-ASSIGNMENT-ANSWER | POST /jobs/:id/assignment/answer | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/job-assignment.ts` |
| UC-POST-JOBS-ID-ASSIGNMENT-RESPOND | POST /jobs/:id/assignment/respond | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/job-assignment.ts` |
| UC-POST-JOBS-ID-CANCEL | POST /jobs/:id/cancel | — | public / auth | — | — | — | yes | `server/src/routes/workshop.ts` |
| UC-POST-JOBS-ID-HOLDS | POST /jobs/:id/holds | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/workshop-floor.ts` |
| UC-POST-JOBS-ID-INSURANCE-CLAIM-DEDUCTIBLE-PAYMENT | POST /jobs/:id/insurance-claim/deductible-payment | owner, manager, advisor, accountant, frontdesk +1 | payments:c | — | — | — | yes | `server/src/routes/insurance-flow.ts` |
| UC-POST-JOBS-ID-INSURANCE-CLAIM-SUBMIT | POST /jobs/:id/insurance-claim/submit | advisor, accountant, test | insurance:c | — | — | — | yes | `server/src/routes/insurance-flow.ts` |
| UC-POST-JOBS-ID-NOTES | POST /jobs/:id/notes | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/job-notes.ts` |
| UC-POST-JOBS-ID-QC-RESULT | POST /jobs/:id/qc-result | owner, manager, advisor, qc, test | jobcards:a | — | — | — | yes | `server/src/routes/qc-results.ts` |
| UC-POST-JOBS-ID-QC-ROUNDS | POST /jobs/:id/qc-rounds | owner, manager, advisor, qc, test | jobcards:a | — | — | — | yes | `server/src/routes/qc-results.ts` |
| UC-POST-JOBS-ID-TRANSITION | POST /jobs/:id/transition | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/workshop.ts` |
| UC-POST-JOBS-ID-WORK-LINES-LINEID-DONE | POST /jobs/:id/work-lines/:lineId/done | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/job-work-lines.ts` |
| UC-POST-JOBS-ID-WORK-LINES-LINEID-UNDONE | POST /jobs/:id/work-lines/:lineId/undone | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/job-work-lines.ts` |
| UC-POST-LEAVE-REQUESTS-ID-APPROVE | POST /leave-requests/:id/approve | owner, hr, test | hr:a | — | — | — | yes | `server/src/routes/leave.ts` |
| UC-POST-LEAVE-REQUESTS-ID-REJECT | POST /leave-requests/:id/reject | owner, hr, test | hr:a | — | — | — | — | `server/src/routes/leave.ts` |
| UC-POST-LOANERS-AGREEMENTS | POST /loaners/agreements | owner, manager, advisor, frontdesk, customer +1 | vehicles:c | — | — | — | — | `server/src/routes/workshop-ops/loaners.ts` |
| UC-POST-LOANERS-AGREEMENTS-ID-RETURN | POST /loaners/agreements/:id/return | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | — | `server/src/routes/workshop-ops/loaners.ts` |
| UC-POST-MAINTENANCE-SCHEDULES-ID-SERVICED | POST /maintenance-schedules/:id/serviced | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | — | `server/src/routes/maintenance-schedules.ts` |
| UC-POST-MAINTENANCE-SCHEDULES-ID-SNOOZE | POST /maintenance-schedules/:id/snooze | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | — | `server/src/routes/maintenance-schedules.ts` |
| UC-POST-MAINTENANCE-SCHEDULES-ID-UNSNOOZE | POST /maintenance-schedules/:id/unsnooze | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | — | `server/src/routes/maintenance-schedules.ts` |
| UC-POST-MAINTENANCE-SCHEDULES-REMIND | POST /maintenance-schedules/remind | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | — | `server/src/routes/maintenance-schedules.ts` |
| UC-POST-MAINTENANCE-TEMPLATES | POST /maintenance-templates | owner, manager, advisor, frontdesk, customer +1 | vehicles:c | — | — | — | — | `server/src/routes/maintenance-schedules.ts` |
| UC-PATCH-MAINTENANCE-TEMPLATES-ID | PATCH /maintenance-templates/:id | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | — | `server/src/routes/maintenance-schedules.ts` |
| UC-POST-NOTIFICATIONS-EVENTS | POST /notifications/events | test | dashboard:c | — | — | — | yes | `server/src/routes/push.ts` |
| UC-DELETE-ORG-DECISIONS-KEY | DELETE /org-decisions/:key | — | (dynamic: def.module):? | — | — | — | — | `server/src/routes/org-decisions.ts` |
| UC-DELETE-ORG-SETTINGS-BRANCHES-BRANCHID | DELETE /org-settings/branches/:branchId | owner, superadmin, manager, test | settings:e | — | — | — | — | `server/src/routes/org-settings.ts` |
| UC-PATCH-ORG-SETTINGS-BRANCHES-BRANCHID | PATCH /org-settings/branches/:branchId | owner, superadmin, manager, test | settings:e | — | — | — | yes | `server/src/routes/org-settings.ts` |
| UC-PATCH-ORG-SETTINGS-ORG | PATCH /org-settings/org | owner, superadmin, manager, test | settings:e | — | — | — | yes | `server/src/routes/org-settings.ts` |
| UC-PATCH-ORGANIZATION | PATCH /organization | owner, superadmin, test | admin:e | — | — | — | yes | `server/src/routes/org-admin.ts` |
| UC-POST-PART-REQUESTS-ID-APPROVE | POST /part-requests/:id/approve | owner, superadmin, manager, advisor, technician +7 | jobcards:v | — | — | — | yes | `server/src/routes/part-requests.ts` |
| UC-POST-PART-REQUESTS-ID-DECLINE | POST /part-requests/:id/decline | owner, superadmin, manager, advisor, technician +7 | jobcards:v | — | — | — | yes | `server/src/routes/part-requests.ts` |
| UC-POST-PART-REQUESTS-ID-ISSUE | POST /part-requests/:id/issue | owner, manager, parts, procurement, test | inventory:e | — | — | — | yes | `server/src/routes/part-requests.ts` |
| UC-POST-PART-WARRANTIES-ID-CLAIMS | POST /part-warranties/:id/claims | owner, manager, parts, procurement, test | procurement:c | — | — | — | — | `server/src/routes/part-warranties.ts` |
| UC-POST-PART-WARRANTIES-ID-CLOSE | POST /part-warranties/:id/close | owner, manager, advisor, technician, test | jobcards:e | — | — | — | — | `server/src/routes/part-warranties.ts` |
| UC-POST-PART-WARRANTIES-ID-PHOTOS | POST /part-warranties/:id/photos | — | public / auth | — | — | — | yes | `server/src/routes/part-warranties.ts` |
| UC-POST-PART-WARRANTY-CLAIMS-ID-TRANSITION | POST /part-warranty-claims/:id/transition | — | public / auth | — | — | — | — | `server/src/routes/part-warranties.ts` |
| UC-POST-PARTS-NETWORK-QUOTATIONS-ID-ACCEPT | POST /parts-network/quotations/:id/accept | owner, procurement, test | network:a | — | — | — | yes | `server/src/routes/parts-network.ts` |
| UC-POST-PARTS-PARTID-CATALOG-REFERENCES | POST /parts/:partId/catalog-references | owner, manager, parts, procurement, test | inventory:e | — | — | — | yes | `server/src/routes/parts-catalog.ts` |
| UC-DELETE-PARTS-PARTID-CATALOG-REFERENCES-ID | DELETE /parts/:partId/catalog-references/:id | owner, manager, parts, test | inventory:d | — | — | — | — | `server/src/routes/parts-catalog.ts` |
| UC-POST-PARTS-GOODS-RECEIPT-LINES-ID-RETURN | POST /parts/goods-receipt-lines/:id/return | — | public / auth | — | — | — | yes | `server/src/routes/parts-flow.ts` |
| UC-POST-PARTS-ISSUE | POST /parts/issue | owner, manager, parts, procurement, test | inventory:e | — | — | — | yes | `server/src/routes/parts-flow.ts` |
| UC-POST-PARTS-LINES-ID-PICK | POST /parts/lines/:id/pick | — | public / auth | — | — | — | yes | `server/src/routes/parts-flow.ts` |
| UC-POST-PARTS-LINES-ID-RETURN | POST /parts/lines/:id/return | owner, manager, parts, procurement, test | inventory:e | — | — | — | yes | `server/src/routes/parts-flow.ts` |
| UC-POST-PARTS-LINES-ID-RFQ | POST /parts/lines/:id/rfq | — | public / auth | — | — | — | yes | `server/src/routes/parts-flow.ts` |
| UC-POST-PARTS-REQUESTS | POST /parts/requests | owner, manager, parts, procurement, test | inventory:e | — | — | — | yes | `server/src/routes/parts-flow.ts` |
| UC-POST-PARTS-REQUESTS-ID-DECISION | POST /parts/requests/:id/decision | owner, manager, test | estimates:a | — | — | — | yes | `server/src/routes/parts-flow.ts` |
| UC-POST-PARTS-REQUESTS-ID-PURCHASE-ORDERS | POST /parts/requests/:id/purchase-orders | owner, manager, parts, procurement, test | procurement:c | — | — | — | — | `server/src/routes/parts-flow.ts` |
| UC-POST-PARTS-REQUESTS-ID-SEND | POST /parts/requests/:id/send | — | public / auth | — | — | — | — | `server/src/routes/parts-flow.ts` |
| UC-POST-PARTS-RFQS-ID-QUOTES | POST /parts/rfqs/:id/quotes | — | public / auth | — | — | — | yes | `server/src/routes/parts-flow.ts` |
| UC-POST-PARTS-SUPPLIER-BILLS-ID-LINES | POST /parts/supplier-bills/:id/lines | accountant, test | accounting:e | — | — | — | yes | `server/src/routes/parts-flow.ts` |
| UC-POST-PAYROLL-RUNS-ID-DRAFT | POST /payroll/runs/:id/draft | owner, hr, test | hr:e | — | — | — | — | `server/src/routes/payroll.ts` |
| UC-POST-PAYROLL-RUNS-ID-POST | POST /payroll/runs/:id/post | owner, hr, test | hr:a | yes | — | — | — | `server/src/routes/payroll.ts` |
| UC-POST-PDPL-CONSENT-RECORDS | POST /pdpl/consent-records | owner, manager, test | compliance:c | — | — | — | yes | `server/src/routes/pdpl.ts` |
| UC-PATCH-PDPL-REQUESTS-ID | PATCH /pdpl/requests/:id | owner, manager, test | compliance:e | — | — | — | yes | `server/src/routes/pdpl.ts` |
| UC-PATCH-PDPL-SETTINGS | PATCH /pdpl/settings | owner, manager, test | compliance:c | — | — | — | yes | `server/src/routes/pdpl.ts` |
| UC-POST-PERFORMANCE-REVIEWS-ID-ACKNOWLEDGE | POST /performance-reviews/:id/acknowledge | — | public / auth | — | — | — | yes | `server/src/routes/performance-reviews.ts` |
| UC-POST-PERFORMANCE-REVIEWS-ID-SUBMIT | POST /performance-reviews/:id/submit | owner, manager, hr, test | performance:e | — | — | — | — | `server/src/routes/performance-reviews.ts` |
| UC-POST-PLATFORM-IMPERSONATION | POST /platform/impersonation | — | public / auth | — | — | — | yes | `server/src/routes/platform-impersonation.ts` |
| UC-DELETE-PLATFORM-IMPERSONATION-ID | DELETE /platform/impersonation/:id | — | public / auth | — | — | — | — | `server/src/routes/platform-impersonation.ts` |
| UC-POST-PLATFORM-ORGANIZATIONS-ID-ACTIVATE | POST /platform/organizations/:id/activate | — | public / auth | — | — | — | yes | `server/src/routes/platform.ts` |
| UC-POST-PLATFORM-ORGANIZATIONS-ID-ADMIN-IP-ALLOWLIST-DISABLE | POST /platform/organizations/:id/admin-ip-allowlist/disable | — | public / auth | — | — | — | yes | `server/src/routes/platform.ts` |
| UC-POST-PLATFORM-ORGANIZATIONS-ID-SUSPEND | POST /platform/organizations/:id/suspend | — | public / auth | — | — | — | yes | `server/src/routes/platform.ts` |
| UC-POST-PLATFORM-REGISTRATIONS-ID-CR-DISPUTE | POST /platform/registrations/:id/cr-dispute | — | public / auth | — | — | — | yes | `server/src/routes/registration.ts` |
| UC-POST-PLATFORM-REGISTRATIONS-ID-CR-NUMBER-RELEASE | POST /platform/registrations/:id/cr-number/release | — | public / auth | — | — | — | yes | `server/src/routes/registration.ts` |
| UC-POST-PLATFORM-REGISTRATIONS-ID-REGISTRY-CHECK | POST /platform/registrations/:id/registry-check | — | public / auth | — | — | — | yes | `server/src/routes/registration.ts` |
| UC-POST-PLATFORM-REGISTRATIONS-ID-VERIFICATION-STATE | POST /platform/registrations/:id/verification/:state | — | public / auth | — | — | — | yes | `server/src/routes/registration.ts` |
| UC-POST-PORTAL-CUSTOMER-CLAIMS-ID-PAY-DEDUCTIBLE | POST /portal/customer/claims/:id/pay-deductible | — | (persona: CUSTOMER):x | — | — | — | yes | `server/src/routes/insurance-flow.ts` |
| UC-POST-PORTAL-CUSTOMER-MESSAGES | POST /portal/customer/messages | customer, test | portalcustomer:c | — | — | — | yes | `server/src/routes/portal.ts` |
| UC-PATCH-PORTAL-CUSTOMER-PROFILE | PATCH /portal/customer/profile | customer, test | portalcustomer:e | — | — | — | yes | `server/src/routes/portal.ts` |
| UC-POST-PORTAL-CUSTOMER-REVIEWS | POST /portal/customer/reviews | customer, test | portalcustomer:c | — | — | — | yes | `server/src/routes/portal.ts` |
| UC-POST-PORTAL-FLEET-APPROVALS-VERSIONID-DECISION | POST /portal/fleet/approvals/:versionId/decision | — | public / auth | — | — | — | yes | `server/src/routes/fleet-flow.ts` |
| UC-POST-PORTAL-FLEET-ESTIMATES-ID-DECISION | POST /portal/fleet/estimates/:id/decision | — | (persona: CUSTOMER):e | — | — | — | yes | `server/src/routes/fleet-portal.ts` |
| UC-POST-PORTAL-FLEET-INVOICES-ID-DISPUTES | POST /portal/fleet/invoices/:id/disputes | — | public / auth | — | — | — | yes | `server/src/routes/fleet-flow.ts` |
| UC-POST-PORTAL-FLEET-PAYMENTS | POST /portal/fleet/payments | — | public / auth | — | — | — | yes | `server/src/routes/fleet-flow.ts` |
| UC-POST-PORTAL-FLEET-SERVICE-REQUESTS | POST /portal/fleet/service-requests | — | public / auth | — | — | — | yes | `server/src/routes/fleet-flow.ts` |
| UC-POST-PORTAL-FLEET-SERVICE-REQUESTS-ID-CANCEL | POST /portal/fleet/service-requests/:id/cancel | — | public / auth | — | — | — | yes | `server/src/routes/fleet-flow.ts` |
| UC-POST-PORTAL-FLEET-WALK-INS-JOBCARDID-DECISION | POST /portal/fleet/walk-ins/:jobCardId/decision | — | public / auth | — | — | — | yes | `server/src/routes/fleet-flow.ts` |
| UC-POST-PORTAL-INSURER-CLAIMS-ID-DECISION | POST /portal/insurer/claims/:id/decision | — | public / auth | — | — | — | yes | `server/src/routes/insurance-flow.ts` |
| UC-POST-PORTAL-TECHNICIAN-PART-REQUESTS | POST /portal/technician/part-requests | owner, manager, advisor, technician, test | jobcards:e | — | — | — | yes | `server/src/routes/part-requests.ts` |
| UC-POST-PROCUREMENT-PURCHASE-ORDERS | POST /procurement/purchase-orders | owner, manager, parts, procurement, test | procurement:c | — | — | — | yes | `server/src/routes/procurement.ts` |
| UC-PATCH-PROCUREMENT-PURCHASE-ORDERS-ID | PATCH /procurement/purchase-orders/:id | owner, procurement, test | procurement:e | — | — | — | yes | `server/src/routes/procurement.ts` |
| UC-POST-PROCUREMENT-PURCHASE-ORDERS-ID-APPROVE | POST /procurement/purchase-orders/:id/approve | owner, manager, accountant, procurement, test | procurement:a | yes | — | — | yes | `server/src/routes/procurement.ts` |
| UC-POST-PROCUREMENT-PURCHASE-ORDERS-ID-RECEIVE | POST /procurement/purchase-orders/:id/receive | owner, superadmin, manager, parts, accountant +3 | procurement:v | — | yes | — | yes | `server/src/routes/procurement.ts` |
| UC-POST-PROCUREMENT-PURCHASE-ORDERS-ID-SEND | POST /procurement/purchase-orders/:id/send | owner, procurement, test | procurement:e | — | — | — | yes | `server/src/routes/procurement.ts` |
| UC-POST-PROCUREMENT-REORDER-EVALUATE | POST /procurement/reorder/evaluate | owner, superadmin, manager, advisor, technician +4 | inventory:v | — | — | — | — | `server/src/routes/reorder.ts` |
| UC-POST-PROCUREMENT-REQUISITIONS | POST /procurement/requisitions | owner, manager, parts, procurement, test | procurement:c | — | — | — | yes | `server/src/routes/procurement.ts` |
| UC-PATCH-PROCUREMENT-REQUISITIONS-ID | PATCH /procurement/requisitions/:id | owner, procurement, test | procurement:e | — | — | — | yes | `server/src/routes/procurement.ts` |
| UC-POST-PROCUREMENT-REQUISITIONS-ID-APPROVE | POST /procurement/requisitions/:id/approve | owner, manager, accountant, procurement, test | procurement:a | yes | — | — | yes | `server/src/routes/procurement.ts` |
| UC-POST-PROCUREMENT-REQUISITIONS-ID-REJECT | POST /procurement/requisitions/:id/reject | owner, manager, accountant, procurement, test | procurement:a | — | — | — | — | `server/src/routes/procurement.ts` |
| UC-POST-PROCUREMENT-REQUISITIONS-ID-SUBMIT | POST /procurement/requisitions/:id/submit | owner, procurement, test | procurement:e | — | — | — | — | `server/src/routes/procurement.ts` |
| UC-POST-PUBLIC-CUSTOMERS-REGISTER | POST /public/customers/register | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-PUBLIC-CUSTOMERS-RESEND-OTP | POST /public/customers/resend-otp | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-PUBLIC-CUSTOMERS-VERIFY-OTP | POST /public/customers/verify-otp | — | public / auth | — | — | — | yes | `server/src/auth/routes.ts` |
| UC-POST-PUBLIC-ESTIMATES-TOKEN-QUOTE | POST /public/estimates/:token/quote | — | public / auth | — | — | yes | yes | `server/src/routes/public-approval.ts` |
| UC-POST-PUBLIC-ESTIMATES-TOKEN-REQUEST-OTP | POST /public/estimates/:token/request-otp | — | public / auth | — | — | yes | yes | `server/src/routes/public-approval.ts` |
| UC-POST-PUBLIC-ESTIMATES-TOKEN-SIGN | POST /public/estimates/:token/sign | — | public / auth | — | — | yes | yes | `server/src/routes/public-approval.ts` |
| UC-POST-PUBLIC-ESTIMATES-TOKEN-VERIFY-OTP | POST /public/estimates/:token/verify-otp | — | public / auth | — | — | yes | yes | `server/src/routes/public-approval.ts` |
| UC-POST-PUBLIC-LEADS | POST /public/leads | — | public / auth | — | — | — | yes | `server/src/routes/public.ts` |
| UC-POST-RECEIPTS | POST /receipts | owner, manager, advisor, accountant, frontdesk +1 | payments:c | — | yes | — | yes | `server/src/routes/invoices.ts` |
| UC-POST-RECEIPTS-ID-EMAIL | POST /receipts/:id/email | owner, manager, advisor, accountant, frontdesk +1 | payments:c | — | — | — | yes | `server/src/routes/messaging.ts` |
| UC-POST-RECEPTION-QUEUE | POST /reception/queue | owner, manager, advisor, frontdesk, callcenter +2 | appointments:c | — | — | — | yes | `server/src/routes/workshop-floor.ts` |
| UC-POST-RECEPTION-QUEUE-ID-TRANSITION | POST /reception/queue/:id/transition | owner, manager, advisor, frontdesk, callcenter +1 | appointments:e | — | — | — | yes | `server/src/routes/workshop-floor.ts` |
| UC-POST-REGISTRATION | POST /registration | owner, superadmin, test | admin:e | — | — | yes | yes | `server/src/routes/registration.ts` |
| UC-POST-REPAIR-CASES | POST /repair-cases | advisor, accountant, test | insurance:c | — | — | — | yes | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-CLOSE | POST /repair-cases/:id/close | owner, accountant, test | insurance:a | yes | — | — | — | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-COMPLETE | POST /repair-cases/:id/complete | advisor, accountant, test | insurance:e | — | — | — | — | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-CONFIRM-REFERENCES | POST /repair-cases/:id/confirm-references | advisor, accountant, test | insurance:e | — | — | — | yes | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-CONSENT | POST /repair-cases/:id/consent | advisor, accountant, test | insurance:e | — | — | — | yes | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-CONSENT-OTP-REQUEST | POST /repair-cases/:id/consent-otp/request | advisor, accountant, test | insurance:e | — | — | — | — | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-CONSENT-OTP-VERIFY | POST /repair-cases/:id/consent-otp/verify | advisor, accountant, test | insurance:e | — | — | — | yes | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-CONSENT-WITHDRAW | POST /repair-cases/:id/consent/withdraw | advisor, accountant, test | insurance:e | — | — | — | yes | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-DECISION | POST /repair-cases/:id/decision | owner, accountant, test | insurance:a | yes | — | — | yes | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-FINISH | POST /repair-cases/:id/finish | advisor, accountant, test | insurance:e | — | — | — | — | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-LINES | POST /repair-cases/:id/lines | advisor, accountant, test | insurance:e | — | — | — | yes | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-LINK-INVOICES | POST /repair-cases/:id/link-invoices | advisor, accountant, test | insurance:e | — | — | — | yes | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-PARTS-INVOICE | POST /repair-cases/:id/parts-invoice | advisor, accountant, test | insurance:e | — | — | — | yes | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-PAYMENTS | POST /repair-cases/:id/payments | owner, accountant, test | payments:e | — | — | — | yes | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-PHOTOS | POST /repair-cases/:id/photos | advisor, accountant, test | insurance:e | — | — | — | yes | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-PHOTOS-PHOTOID-REMOVE | POST /repair-cases/:id/photos/:photoId/remove | advisor, accountant, test | insurance:e | — | — | — | — | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-SIGNOFF | POST /repair-cases/:id/signoff | advisor, accountant, test | insurance:e | — | — | — | yes | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-SIGNOFF-OTP-REQUEST | POST /repair-cases/:id/signoff-otp/request | advisor, accountant, test | insurance:e | — | — | — | — | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-START-REPAIR | POST /repair-cases/:id/start-repair | advisor, accountant, test | insurance:e | — | — | — | — | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-SUBMIT | POST /repair-cases/:id/submit | advisor, accountant, test | insurance:e | — | — | — | — | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-SUPPLEMENT | POST /repair-cases/:id/supplement | advisor, accountant, test | insurance:e | — | — | — | yes | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-VERIFICATION-COMPLETE | POST /repair-cases/:id/verification-complete | advisor, accountant, test | insurance:e | — | — | — | — | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-VERIFY-HOLDER | POST /repair-cases/:id/verify-holder | advisor, accountant, test | insurance:e | — | — | — | yes | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-CASES-ID-VOID | POST /repair-cases/:id/void | advisor, accountant, test | insurance:e | — | — | — | yes | `server/src/routes/repair-cases.ts` |
| UC-POST-REPAIR-GUIDES | POST /repair-guides | owner, manager, advisor, frontdesk, test | jobcards:c | — | — | — | — | `server/src/routes/repair-guides.ts` |
| UC-POST-RETENTION-RUNS | POST /retention/runs | owner, superadmin, test | admin:e | — | — | — | — | `server/src/routes/retention.ts` |
| UC-POST-ROTATION-ASSIGNMENTS | POST /rotation-assignments | owner, manager, hr, test | technicians:c | — | — | — | — | `server/src/routes/rotation.ts` |
| UC-DELETE-ROTATION-ASSIGNMENTS-ID | DELETE /rotation-assignments/:id | owner, manager, hr, test | technicians:d | — | — | — | yes | `server/src/routes/rotation.ts` |
| UC-PATCH-ROTATION-ASSIGNMENTS-ID | PATCH /rotation-assignments/:id | owner, manager, hr, test | technicians:e | — | — | — | yes | `server/src/routes/rotation.ts` |
| UC-POST-ROTATION-PATTERNS | POST /rotation-patterns | owner, manager, hr, test | technicians:c | — | — | — | — | `server/src/routes/rotation.ts` |
| UC-DELETE-ROTATION-PATTERNS-ID | DELETE /rotation-patterns/:id | owner, manager, hr, test | technicians:d | — | — | — | yes | `server/src/routes/rotation.ts` |
| UC-PATCH-ROTATION-PATTERNS-ID | PATCH /rotation-patterns/:id | owner, manager, hr, test | technicians:e | — | — | — | yes | `server/src/routes/rotation.ts` |
| UC-POST-ROTATION-GENERATE | POST /rotation/generate | owner, manager, hr, test | technicians:c | — | — | — | yes | `server/src/routes/rotation.ts` |
| UC-POST-ROTATION-PREVIEW | POST /rotation/preview | owner, manager, hr, test | technicians:c | — | — | yes | yes | `server/src/routes/rotation.ts` |
| UC-POST-SALES-TARGETS | POST /sales-targets | owner, manager, advisor, accountant, frontdesk +1 | invoices:c | — | — | — | yes | `server/src/routes/sales-targets.ts` |
| UC-DELETE-SALES-TARGETS-ID | DELETE /sales-targets/:id | owner, accountant, test | invoices:d | — | — | — | — | `server/src/routes/sales-targets.ts` |
| UC-PATCH-SALES-TARGETS-ID | PATCH /sales-targets/:id | owner, manager, accountant, test | invoices:e | — | — | — | yes | `server/src/routes/sales-targets.ts` |
| UC-POST-SECURITY-ADMIN-IP-ALLOWLIST-RULES | POST /security/admin-ip-allowlist/rules | owner, superadmin, test | admin:e | — | — | — | yes | `server/src/routes/security.ts` |
| UC-DELETE-SECURITY-ADMIN-IP-ALLOWLIST-RULES-ID | DELETE /security/admin-ip-allowlist/rules/:id | owner, superadmin, test | admin:e | — | — | — | — | `server/src/routes/security.ts` |
| UC-POST-SERVICE-REMINDERS | POST /service-reminders | owner, manager, advisor, frontdesk, customer +1 | vehicles:c | — | — | — | — | `server/src/routes/service-reminders.ts` |
| UC-POST-SERVICE-REMINDERS-ID-SEND | POST /service-reminders/:id/send | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | — | `server/src/routes/service-reminders.ts` |
| UC-PATCH-SERVICE-REMINDERS-ID-STATUS | PATCH /service-reminders/:id/status | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | — | `server/src/routes/service-reminders.ts` |
| UC-POST-SHIFT-TEMPLATES | POST /shift-templates | owner, manager, hr, test | technicians:c | — | — | — | — | `server/src/routes/rotation.ts` |
| UC-DELETE-SHIFT-TEMPLATES-ID | DELETE /shift-templates/:id | owner, manager, hr, test | technicians:d | — | — | — | yes | `server/src/routes/rotation.ts` |
| UC-PATCH-SHIFT-TEMPLATES-ID | PATCH /shift-templates/:id | owner, manager, hr, test | technicians:e | — | — | — | yes | `server/src/routes/rotation.ts` |
| UC-POST-SUBSCRIPTION-REQUESTS | POST /subscription/requests | owner, superadmin, test | settings:c | — | — | — | yes | `server/src/routes/subscription.ts` |
| UC-POST-SUPPORT-CHAT-THREADS | POST /support/chat/threads | callcenter, test | callcenter:c | — | — | — | — | `server/src/routes/chat.ts` |
| UC-POST-SUPPORT-CHAT-THREADS-ID-MESSAGES | POST /support/chat/threads/:id/messages | callcenter, test | callcenter:c | — | — | — | — | `server/src/routes/chat.ts` |
| UC-POST-SUPPORT-CHAT-THREADS-ID-STATUS | POST /support/chat/threads/:id/status | callcenter, test | callcenter:e | — | — | — | — | `server/src/routes/chat.ts` |
| UC-PATCH-TECHNICIAN-PROFILE-ME | PATCH /technician-profile/me | owner, superadmin, manager, advisor, technician +2 | portaltech:v | — | — | — | yes | `server/src/routes/technician-profile.ts` |
| UC-POST-TIME-CLOCK-BREAK-END | POST /time-clock/break/end | owner, manager, technician, test | timeclock:c | — | — | — | yes | `server/src/routes/time-clock.ts` |
| UC-POST-TIME-CLOCK-BREAK-START | POST /time-clock/break/start | owner, manager, technician, test | timeclock:c | — | — | — | yes | `server/src/routes/time-clock.ts` |
| UC-POST-TIME-CLOCK-CLOCK-IN | POST /time-clock/clock-in | owner, manager, technician, test | timeclock:c | — | — | — | yes | `server/src/routes/time-clock.ts` |
| UC-POST-TIME-CLOCK-CLOCK-OUT | POST /time-clock/clock-out | owner, manager, technician, test | timeclock:c | — | — | — | yes | `server/src/routes/time-clock.ts` |
| UC-POST-TIME-CLOCK-ENTRIES-ID-CORRECT | POST /time-clock/entries/:id/correct | owner, manager, hr, test | timeclock:e | — | — | — | yes | `server/src/routes/time-clock.ts` |
| UC-POST-TIME-CLOCK-ENTRIES-ID-LOCATION-APPROVAL | POST /time-clock/entries/:id/location-approval | owner, manager, hr, test | timeclock:e | — | — | — | yes | `server/src/routes/time-clock.ts` |
| UC-POST-TIME-CLOCK-ENTRIES-ID-VOID | POST /time-clock/entries/:id/void | owner, manager, hr, test | timeclock:e | — | — | — | yes | `server/src/routes/time-clock.ts` |
| UC-POST-TRAINING-SESSIONS | POST /training/sessions | owner, hr, test | hr:? | — | — | — | yes | `server/src/routes/training-sessions.ts` |
| UC-PATCH-TRAINING-SESSIONS-ID | PATCH /training/sessions/:id | owner, hr, test | hr:? | — | — | — | yes | `server/src/routes/training-sessions.ts` |
| UC-POST-TRAINING-SESSIONS-ID-ENROLMENTS | POST /training/sessions/:id/enrolments | owner, hr, test | hr:? | — | — | — | yes | `server/src/routes/training-sessions.ts` |
| UC-DELETE-TRAINING-SESSIONS-ID-ENROLMENTS-ENROLMENTID | DELETE /training/sessions/:id/enrolments/:enrolmentId | owner, hr, test | hr:? | — | — | — | — | `server/src/routes/training-sessions.ts` |
| UC-PATCH-TRAINING-SESSIONS-ID-ENROLMENTS-ENROLMENTID | PATCH /training/sessions/:id/enrolments/:enrolmentId | owner, hr, test | hr:? | — | — | — | yes | `server/src/routes/training-sessions.ts` |
| UC-POST-TYRES-ID-MEASUREMENTS | POST /tyres/:id/measurements | — | public / auth | — | — | — | — | `server/src/routes/workshop-ops/tyres.ts` |
| UC-PATCH-USER-PREFERENCES | PATCH /user-preferences | owner, superadmin, manager, advisor, technician +8 | dashboard:v | — | — | — | yes | `server/src/routes/user-preferences.ts` |
| UC-POST-VEHICLE-CHECKLISTS | POST /vehicle-checklists | — | public / auth | — | — | — | — | `server/src/routes/workshop-ops/vehicle-checklists.ts` |
| UC-POST-VEHICLE-CHECKLISTS-ID-ANSWERS | POST /vehicle-checklists/:id/answers | — | public / auth | — | — | — | — | `server/src/routes/workshop-ops/vehicle-checklists.ts` |
| UC-POST-VEHICLE-CHECKLISTS-ID-PHOTOS | POST /vehicle-checklists/:id/photos | — | public / auth | — | — | — | — | `server/src/routes/workshop-ops/vehicle-checklists.ts` |
| UC-POST-VEHICLE-DOCUMENTS | POST /vehicle-documents | owner, manager, advisor, frontdesk, customer +1 | vehicles:c | — | — | — | yes | `server/src/routes/document-expiry.ts` |
| UC-DELETE-VEHICLE-DOCUMENTS-ID | DELETE /vehicle-documents/:id | owner, manager, test | vehicles:d | — | — | — | — | `server/src/routes/document-expiry.ts` |
| UC-PATCH-VEHICLE-DOCUMENTS-ID | PATCH /vehicle-documents/:id | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | yes | `server/src/routes/document-expiry.ts` |
| UC-POST-VEHICLE-DOCUMENTS-ID-REMIND | POST /vehicle-documents/:id/remind | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | — | `server/src/routes/document-expiry.ts` |
| UC-POST-VEHICLE-DRIVER-DOCUMENTS | POST /vehicle-driver-documents | owner, manager, advisor, frontdesk, customer +1 | vehicles:c | — | — | — | yes | `server/src/routes/document-verification.ts` |
| UC-POST-VEHICLE-DRIVER-DOCUMENTS-ID-VERIFY | POST /vehicle-driver-documents/:id/verify | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | yes | `server/src/routes/document-verification.ts` |
| UC-POST-VEHICLE-DRIVER-DOCUMENTS-ID-VERIFY-OFFICIAL | POST /vehicle-driver-documents/:id/verify-official | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | yes | `server/src/routes/document-verification.ts` |
| UC-POST-VEHICLE-STORAGE-ITEMS | POST /vehicle-storage/items | owner, manager, advisor, frontdesk, customer +1 | vehicles:c | — | — | — | — | `server/src/routes/workshop-ops/vehicle-storage.ts` |
| UC-POST-VEHICLE-STORAGE-ITEMS-ID-RELEASE | POST /vehicle-storage/items/:id/release | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | — | `server/src/routes/workshop-ops/vehicle-storage.ts` |
| UC-POST-VEHICLE-WALKAROUNDS | POST /vehicle-walkarounds | — | public / auth | — | — | — | — | `server/src/routes/workshop-ops/walkarounds.ts` |
| UC-POST-VEHICLE-WALKAROUNDS-ID-PHOTOS | POST /vehicle-walkarounds/:id/photos | — | public / auth | — | — | — | — | `server/src/routes/workshop-ops/walkarounds.ts` |
| UC-POST-VEHICLES-ID-HISTORY-SHARES | POST /vehicles/:id/history-shares | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | yes | `server/src/routes/vehicle-history-shares.ts` |
| UC-POST-VEHICLES-ID-HISTORY-SHARES-SHAREID-REVOKE | POST /vehicles/:id/history-shares/:shareId/revoke | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | yes | `server/src/routes/vehicle-history-shares.ts` |
| UC-POST-VEHICLES-ID-MAINTENANCE | POST /vehicles/:id/maintenance | owner, manager, advisor, frontdesk, customer +1 | vehicles:c | — | — | — | — | `server/src/routes/maintenance-schedules.ts` |
| UC-POST-VEHICLES-ID-TRANSFER-OWNER | POST /vehicles/:id/transfer-owner | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | — | `server/src/routes/vehicle-transfer.ts` |
| UC-POST-VIN-DECODE | POST /vin/decode | owner, manager, advisor, frontdesk, customer +1 | vehicles:c | — | — | — | yes | `server/src/routes/vin.ts` |
| UC-POST-VIN-DECODES-ID-SAVE-TO-VEHICLE | POST /vin/decodes/:id/save-to-vehicle | owner, manager, advisor, frontdesk, test | vehicles:e | — | — | — | yes | `server/src/routes/vin.ts` |
| UC-POST-WAITING-ROOM-DISPLAYS | POST /waiting-room/displays | owner, manager, advisor, frontdesk, callcenter +1 | appointments:e | — | — | — | yes | `server/src/routes/workshop-floor.ts` |
| UC-POST-WAITING-ROOM-DISPLAYS-ID-REVOKE | POST /waiting-room/displays/:id/revoke | owner, manager, advisor, frontdesk, callcenter +1 | appointments:e | — | — | — | yes | `server/src/routes/workshop-floor.ts` |
| UC-POST-WEBHOOKS-MESSAGING-UNIFONIC | POST /webhooks/messaging/unifonic | — | public / auth | — | — | — | — | `server/src/routes/messaging.ts` |
| UC-POST-WEBHOOKS-PAYMENTS-MOYASAR-WORKSHOP-ACCOUNT | POST /webhooks/payments/moyasar/:workshop/:account | — | public / auth | yes | — | yes | — | `server/src/routes/payments.ts` |
| UC-POST-WORKSHOP-TOOL-REQUESTS-ID-APPROVE | POST /workshop-tool-requests/:id/approve | owner, manager, parts, test | inventory:a | — | — | — | yes | `server/src/routes/workshop-tools.ts` |
| UC-POST-WORKSHOP-TOOL-REQUESTS-ID-CANCEL | POST /workshop-tool-requests/:id/cancel | owner, superadmin, manager, advisor, technician +4 | inventory:v | — | — | — | yes | `server/src/routes/workshop-tools.ts` |
| UC-POST-WORKSHOP-TOOL-REQUESTS-ID-REJECT | POST /workshop-tool-requests/:id/reject | owner, manager, parts, test | inventory:a | — | — | — | yes | `server/src/routes/workshop-tools.ts` |
| UC-POST-WORKSHOP-TOOLS-ID-CHECKOUT | POST /workshop-tools/:id/checkout | owner, manager, parts, procurement, test | inventory:e | — | — | — | yes | `server/src/routes/workshop-tools.ts` |
| UC-POST-WORKSHOP-TOOLS-ID-REQUESTS | POST /workshop-tools/:id/requests | owner, superadmin, manager, advisor, technician +4 | inventory:v | — | — | — | yes | `server/src/routes/workshop-tools.ts` |
| UC-POST-WORKSHOP-TOOLS-ID-RETURN | POST /workshop-tools/:id/return | owner, manager, parts, procurement, test | inventory:e | — | — | — | yes | `server/src/routes/workshop-tools.ts` |
| UC-POST-WORKSHOP-TOOLS-ID-SERVICE | POST /workshop-tools/:id/service | owner, manager, parts, procurement, test | inventory:e | — | — | — | yes | `server/src/routes/workshop-tools.ts` |
| UC-POST-WORKSHOP-QC-JOBID-PHOTOS | POST /workshop/qc/:jobId/photos | — | public / auth | — | — | — | — | `server/src/routes/workshop-ops/workshop-qc.ts` |
| UC-POST-WORKSHOP-QC-PHOTOS-ID-VISION-SCORE | POST /workshop/qc/photos/:id/vision-score | — | public / auth | — | — | — | — | `server/src/routes/workshop-ops/workshop-qc.ts` |
| UC-POST-ZATCA-INVOICES-ID-CANCEL | POST /zatca/invoices/:id/cancel | owner, manager, accountant, test | invoices:e | — | — | — | yes | `server/src/routes/zatca.ts` |
| UC-POST-ZATCA-ONBOARDING-COMPLIANCE-CHECKS | POST /zatca/onboarding/compliance-checks | owner, superadmin, test | admin:e | — | — | — | — | `server/src/routes/zatca.ts` |
| UC-POST-ZATCA-ONBOARDING-COMPLIANCE-CSID | POST /zatca/onboarding/compliance-csid | owner, superadmin, test | admin:e | — | — | — | yes | `server/src/routes/zatca.ts` |
| UC-POST-ZATCA-ONBOARDING-CSR | POST /zatca/onboarding/csr | owner, superadmin, test | admin:e | — | — | — | yes | `server/src/routes/zatca.ts` |
| UC-POST-ZATCA-ONBOARDING-PRODUCTION-CSID | POST /zatca/onboarding/production-csid | owner, superadmin, test | admin:e | — | — | — | — | `server/src/routes/zatca.ts` |
| UC-POST-ZATCA-ONBOARDING-REVOKE | POST /zatca/onboarding/revoke | owner, superadmin, test | admin:e | — | — | — | yes | `server/src/routes/zatca.ts` |
| UC-POST-ZATCA-SUBMISSIONS-DRAIN | POST /zatca/submissions/drain | owner, manager, accountant, test | invoices:e | — | — | — | — | `server/src/routes/zatca.ts` |

## The generated-collection pattern

Every writable collection gets the same five write use cases, so they are documented once:

| Use case | Route | Grant | Behaviour |
| --- | --- | --- | --- |
| Create one row | `POST /<collection>` | `c` | Validated, tenant-stamped, audited |
| Update one row | `PATCH /<collection>/:id` | `e` | Optimistic concurrency on `version`; a stale write is a 409 |
| Soft-delete one row | `DELETE /<collection>/:id` | `d` | Sets `deleted_at`; the row stays and is filtered out |
| Bulk update | `POST /<collection>/bulk-update` | `e` | One patch applied to many rows |
| Bulk delete | `POST /<collection>/bulk-delete` | `d` | Soft-deletes many rows |

All five run under row-level security, so a row outside the principal's scope is not merely refused — it is not visible to the statement at all.
