# Multi-Branch, Fleet, and Franchise Operations

| | |
|---|---|
| **Audience** | Business owners, franchise owners and managers, branch managers, fleet managers, enterprise administrators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_hr_payroll_and_technician_management.md`, `03_reporting_and_custom_reports.md`, `../9. Customization and Integration/01_white_label_and_tenant_customization.md`, `../2. Core Functionalities/02_customers_vehicles_and_crm.md` |

## Summary

SALIS AUTO was designed as multi-tenant and multi-branch from the start rather than retrofitted. This document explains the tenant, garage, and branch hierarchy, how roles attach at branch level, what consolidated views a multi-site owner gets, how franchise networks add contracts and revenue sharing, how fleet operators are served, and how OEM software subscriptions fit in. Enterprise and Franchise modules require the ENTERPRISE plan.

## The hierarchy

| Level | Meaning | Isolation |
|---|---|---|
| Tenant | The paying customer organisation; may be one garage or a franchise group | Branding, feature toggles, custom domain |
| Garage | A legal or operating entity with its own `garageId` | Every data query filters by `garageId` at storage, API, session, and DB layers |
| Branch | A physical location inside a garage | Role scope, inventory location, reporting dimension |
| Bay | A work position inside a branch | Scheduling resource |

The four role scopes map onto this hierarchy: SYSTEM (platform administration), GARAGE (owner, general manager, finance, HR, compliance), BRANCH (service, parts, front desk), and FRANCHISE (franchise manager). Portal users such as suppliers and customers sit outside the staff catalogue.

## Roles at branch level

A user's role is attached per branch, so a lead technician at one branch can be a service advisor at another. One role per user-branch pairing is marked primary. Per-user permission overrides grant or deny specific permissions with an optional expiry and an audit trail. The sidebar filters navigation by role and by minimum subscription plan, so a branch manager sees only their branch's operational groups while the owner sees everything.

## Running several branches as one business

| Need | How it is served |
|---|---|
| See all customers and vehicles | Garage filter on Customers and Vehicles screens; All Garages default on Reports |
| Compare branch performance | Reports and Business Intelligence with garage selector; Franchise performance comparison for networks |
| Share parts between branches | Internal Warehouse transfers and the B2B Parts Network |
| Consolidated accounting | Cost centres per bay and department; Branch Manager sees own branch, General Manager sees all |
| Staff working across branches | Branch-level role assignment described above |
| Consistent branding | Tenant-level branding applied to every branch (Chapter 9) |

The product analytics plan describes a consolidated multi-branch dashboard on the Chain tier as an in-product analytics deliverable, and the decade roadmap places the first multi-branch chain on the Chain tier in months 12 to 18. Both describe the planning baseline; the shipped product already reports across garages.

## Franchise management

Franchise Management at `/franchise-management` is the control centre for a network. It manages franchise groups, franchise contracts, revenue-sharing rules, cross-location analytics, performance comparison, and inventory sharing. The underlying API exposes franchise groups, contracts, revenue-sharing rules, analytics, locations, performance, and inventory sharing.

| Franchise object | Purpose |
|---|---|
| Franchise group | The network; owns branding and shared configuration |
| Franchise contract | Terms between franchisor and franchisee, with status and renewal dates |
| Revenue-sharing rule | Percentage or fixed fee the franchisor receives, by revenue type |
| Location | A franchisee garage inside the group |
| Performance comparison | Ranked KPIs across locations |
| Inventory sharing | Parts visibility and transfer between franchisees |

The Franchise Owner role has read access across all locations and financial reports; the Franchise Manager role carries multi-branch oversight and enterprise features. Franchise networks typically also use white-label branding so each location carries the network's identity (Chapter 9). Enterprise and franchise rollouts are scoped at 8 to 10 months against 4 to 6 weeks for a single mid-size garage.

## Fleet operators

Fleet operators are served two ways. A garage can hold fleet accounts for its corporate customers (Chapter 2), and a fleet operator can run SALIS AUTO for its own in-house workshop. The Fleet Manager role at garage scope owns `/fleet-management` and `/fleet-tracking`. Fleet vehicles carry status, next service due, and average monthly cost, and the Analytics tab shows revenue by account and cost by make. Telematics integration at `/telematics-integration` connects vehicle data such as odometer, fault codes, and location, which drives predictive maintenance (Chapter 4). Fleet APIs for corporate accounts such as telecoms, government, and logistics are a roadmap item for the enterprise release.

## OEM software subscriptions and globalization

Two enterprise modules support larger networks. OEM Software at `/oem-software` manages manufacturer product catalogues, OEM products, subscription licences, and a licence audit log, for dealers that must track diagnostic software seats. Globalization at `/globalization` manages multi-country settings such as locale, currency, and tax rules, which becomes relevant as the platform enters the UAE, Bahrain, and other GCC markets (Chapter 10).

## Plan gating

| Module family | Required plan |
|---|---|
| Enterprise and Franchise (franchise management, blockchain history, smart contracts, multi-location tools) | ENTERPRISE |
| Emerging Technologies (AR, VR, drone, digital twin, IoT, edge) | PRO |
| AI predictions | PRO |
| AI repair-guide generation and OBD diagnostics | ENTERPRISE |

If a plan does not include a module, the menu item shows an upgrade prompt instead of the screen. Plan names in the manual (PRO, ENTERPRISE) differ from the commercial tier names (Basic, Standard, Premium, Enterprise); the manual's flags are internal gating labels.

## Onboarding a multi-branch customer

1. Create the tenant and apply branding and feature toggles.
2. Create each garage and its branches, bays, and warehouses.
3. Import customers, vehicles, and parts per garage through Data Import/Export.
4. Create users and attach roles per branch, marking the primary role.
5. Configure cost centres and the chart of accounts once, then map branches.
6. For franchises, add the group, contracts, and revenue-sharing rules.
7. Validate consolidated reports before go-live.

## Open items

- How internal plan flags (PRO, ENTERPRISE) map to the commercial tiers Basic, Standard, Premium `[to confirm]`.
- Whether revenue-sharing rules post automatically to the franchisor's accounting or produce a statement only `[to confirm]`.
