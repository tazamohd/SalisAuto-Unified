# Glossary

| | |
|---|---|
| **Audience** | Everyone, particularly new hires and anyone new to the vehicle aftermarket |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_acronyms_and_saudi_regulators.md`, `../../b/Lessons Learned & Industry Knowledge/03_workshop_domain_glossary.md` |

## Summary

Terms used across this handbook, grouped by where a reader meets them. Where the Arabic term is the one used on the workshop floor, it is noted.

## Product and platform

| Term | Meaning |
|---|---|
| Tenant | One garage business on the platform. Isolation is enforced by the garage identifier at four layers |
| Multi-tenant | One deployment serving many tenants with their data strictly separated |
| Navigation group | One of the 18 sidebar groupings, organised by workflow rather than by data type |
| Module | A functional area of the platform. There are 156 or more |
| Portal | A dedicated interface for a specific audience: customer, VIP client, technician, vendor, purchase agent, parts network, kiosk |
| Progressive web application | A web application installable from the browser rather than an app store. The current mobile experience |
| White label | Tenant-branded deployment with own logo, colours, custom domain, and branded invoices |
| Design system | The shared component and token set, currently version 14.0.0 |
| Storage layer | The data-access boundary between route handlers and the database, which enforces tenant scoping |
| Envelope | The consistent response wrapper: success, data, error, and metadata for collections |
| Service template | A pre-built set of labour and parts lines for a recurring job |
| Saved view | A stored filter on a list, shared as a team standard |
| Automation rule | A deterministic trigger and action configured per tenant |

## Workshop and aftermarket

| Term | Meaning |
|---|---|
| Job card | The unit of work: customer, vehicle, complaint, diagnosis, technician, bay, parts, labour, status |
| Bay | A physical service position in the workshop |
| Service advisor | Counter staff who receive customers, quote, and hand over |
| Walkaround | Structured photographic inspection at intake, timestamped, which prevents damage disputes |
| Estimate | Priced proposed work requiring customer approval before it proceeds |
| Approval | The customer's authorisation of specific estimate lines |
| Quality control | The checkpoint that must pass before a job closes |
| Attachment rate | The share of jobs that include parts sales |
| No-show | A booked customer who does not arrive |
| Aftermarket | Vehicle service outside the manufacturer's own dealer network |
| Independent garage | A workshop not tied to a manufacturer |
| Multi-brand | A workshop servicing several manufacturers |
| Fleet | A business operating vehicles, billed under contract rather than retail |
| Loaner | A vehicle lent to a customer while theirs is in service |
| Parts network | Garages on the platform trading parts availability with each other |
| Purchase agent | A dedicated buyer role, with its own workspace |
| Reorder point | The stock level that triggers replenishment |

## Finance and compliance

| Term | Meaning |
|---|---|
| E-invoicing | Structured electronic invoicing required by the tax authority. Phase 2 adds clearance |
| Clearance | Submitting an invoice for authority validation before it is final |
| VAT | Value added tax, 15 percent in the Kingdom |
| Zakat | Islamic wealth levy, 2.5 percent where applicable |
| Tax registration number | The tenant's registration, 15 digits, required on invoices |
| Audit trail | The immutable record of who changed what and when |
| Retention | How long a record must be kept. Invoices, five years |
| Service credit | Compensation owed when an uptime commitment is missed: 5, 10, or 15 percent of the monthly fee by tier |

## Commercial

| Term | Meaning |
|---|---|
| Tier | Subscription level: Basic, Standard, Premium, with bespoke Enterprise |
| Activation | The point where a tenant is genuinely running on the platform, targeted inside 30 days |
| Retention | The share of customers who stay, targeted at 90 percent annually |
| Expansion | Additional revenue from an existing customer through sites, tiers, or add-ons |
| Attach rate | Here, the share of tenants transacting through the marketplace |
| Payback | How long until a customer recovers their cost. Under one month in the reference model |
| Land and expand | Winning a single site then growing within the account |

## Company and governance

| Term | Meaning |
|---|---|
| Objectives and key results | The quarterly goal framework |
| Weekly business review | The recurring operating meeting |
| Horizon one, two, three | Run and improve, adjacent expansion, exploration |
| Postmortem | Blameless review after an incident |
| Lessons register | The durable record of what was learned and what changed as a result |
| Guardrail | A metric that must not degrade, overriding any primary improvement |
| Nitaqat | The Saudization compliance framework, with colour bands by ratio |

## Open items

- Arabic workshop terminology varies regionally. Confirm regional variants before using this glossary in training `[to confirm]`.
