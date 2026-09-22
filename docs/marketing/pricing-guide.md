# SALIS AUTO -- Pricing Guide

| Field         | Value                                      |
|---------------|--------------------------------------------|
| Document ID   | SA-MKT-008                                 |
| Version       | 1.0                                        |
| Date          | 2026-08-31                                 |
| Author        | SALIS AUTO PMO                             |
| Status        | Approved                                   |
| Classification| Internal -- Confidential                   |

---

## 1. Introduction

This document defines the pricing structure for SALIS AUTO, including subscription tiers, add-on modules, implementation fees, and discount policies. All prices are in Saudi Riyals (SAR) and exclude VAT unless stated otherwise. VAT at 15% applies to all fees per ZATCA regulations.

This guide is for internal sales use. Do not share this document directly with prospects. Use it to prepare customer-facing proposals.

---

## 2. Subscription Tiers

### 2.1 Tier Comparison

| Feature                        | Starter              | Professional          | Enterprise            |
|--------------------------------|-----------------------|-----------------------|-----------------------|
| **Monthly Price**              | **SAR 999**           | **SAR 2,499**         | **Custom**            |
| Annual Price (15% discount)    | SAR 10,190/year       | SAR 25,490/year       | Custom                |
| Branches                       | 1                     | Up to 3               | Unlimited             |
| Users                          | Up to 10              | Up to 50              | Unlimited             |
| Storage                        | 10 GB                 | 50 GB                 | Custom                |

Naming note: in the application's data model the subscription tiers are `starter`, `business` and `enterprise`; the tier marketed here as **Professional** is the `business` tier. These are commercial names, and the prices above are unaffected.

### 2.2 Module Access by Tier

| Module                         | Starter | Professional | Enterprise |
|--------------------------------|---------|--------------|------------|
| Workshop (Job Cards, Bays)     | Yes     | Yes          | Yes        |
| Registry (Vehicles, Customers) | Yes     | Yes          | Yes        |
| Finance (Invoicing, Payments)  | Yes     | Yes          | Yes        |
| Accounting                     | Basic   | Full         | Full       |
| CRM & Marketing                | --      | Yes          | Yes        |
| Administration                 | Basic   | Full         | Full       |
| Authentication                 | Yes     | Yes          | Yes        |
| AI Platform                    | --      | Yes          | Yes        |
| Parts & Inventory              | Basic   | Full         | Full       |
| Call Center                    | --      | Yes          | Yes        |
| Reports & Analytics            | Basic   | Full         | Full       |
| Team & HR                      | --      | Yes          | Yes        |
| Portals (Customer App)         | --      | Yes          | Yes        |
| ZATCA Phase 2 E-Invoicing      | Basic   | Full         | Full       |
| Arabic RTL Support             | Yes     | Yes          | Yes        |
| API Access                     | --      | Read-only    | Full       |

### 2.3 Module Detail: Basic vs. Full

| Module       | Basic Access                                | Full Access                                   |
|--------------|---------------------------------------------|-----------------------------------------------|
| Accounting   | Invoice journal entries only                | Full chart of accounts, GL, bank recon        |
| Parts        | Manual stock tracking                       | Automated reorder, supplier catalogs, POs     |
| Reports      | 5 pre-built reports                         | Custom report builder, scheduled delivery     |
| ZATCA        | Simplified tax invoices                     | Standard + simplified, credit/debit notes     |
| Admin        | Basic user management                       | Full RBAC, audit logging, branch config       |

---

## 3. Tier Details

### 3.1 Starter (SAR 999/month)

**Target**: Single-location independent workshops needing core digitization and ZATCA compliance.

| Parameter              | Value                                              |
|------------------------|----------------------------------------------------|
| Monthly Subscription   | SAR 999                                            |
| Annual Subscription    | SAR 10,190 (save SAR 1,798)                        |
| Branches               | 1                                                  |
| Named Users            | Up to 10                                           |
| Storage                | 10 GB (documents, photos, attachments)             |
| Support                | Email support, 24-hour response SLA                |
| SLA                    | 99.5% uptime                                      |
| Data Backup            | Daily, 14-day retention                            |
| Updates                | Included, automatic deployment                     |

**Included modules**: Workshop, Registry, Finance (basic ZATCA), Authentication, Basic Accounting, Basic Parts & Inventory, Basic Reports, Basic Administration.

**Not included**: AI Platform, CRM & Marketing, Call Center, Team & HR, Customer App portal, API access, advanced ZATCA (credit/debit notes), custom reports.

### 3.2 Professional (SAR 2,499/month)

**Target**: Multi-branch workshops seeking comprehensive operations management with ZATCA compliance and AI capabilities.

| Parameter              | Value                                              |
|------------------------|----------------------------------------------------|
| Monthly Subscription   | SAR 2,499                                          |
| Annual Subscription    | SAR 25,490 (save SAR 4,498)                        |
| Branches               | Up to 3                                            |
| Named Users            | Up to 50                                           |
| Storage                | 50 GB (documents, photos, attachments)             |
| Support                | Email + phone, 4-hour response SLA                 |
| SLA                    | 99.9% uptime                                      |
| Data Backup            | Daily, 30-day retention                            |
| Updates                | Included, automatic deployment                     |

**Included modules**: All 13 domains with full access. Full ZATCA Phase 2 (standard + simplified invoices, credit/debit notes). AI Platform (Assistant, Knowledge Base, Agents, Smart Scheduling). Customer App portal. Read-only API access.

**Most popular tier**: The Professional tier covers the needs of the majority of multi-branch workshop groups and provides the best value per branch.

### 3.3 Enterprise (Custom Pricing)

**Target**: Large franchise groups, fleet maintenance operators, and organizations with 4+ branches or specialized requirements.

| Parameter              | Value                                              |
|------------------------|----------------------------------------------------|
| Monthly Subscription   | Custom (contact sales)                             |
| Branches               | Unlimited                                          |
| Named Users            | Unlimited                                          |
| Storage                | Custom allocation                                  |
| Support                | Dedicated account manager, 1-hour response SLA     |
| SLA                    | 99.95% uptime with SLA credits                     |
| Data Backup            | Real-time replication, 90-day retention             |
| Updates                | Included, scheduled deployment windows             |

**Included modules**: All 13 domains with full access. Full API access (read/write). Custom integrations. Dedicated infrastructure option. Priority feature requests.

**Enterprise pricing guidelines** (internal):

| Branch Count  | Indicative Monthly Price | Per-Branch Rate      |
|---------------|--------------------------|----------------------|
| 4-5           | SAR 4,000-5,000          | SAR 1,000/branch     |
| 6-10          | SAR 6,000-8,000          | SAR 800/branch       |
| 11-20         | SAR 10,000-14,000        | SAR 700/branch       |
| 20+           | SAR 14,000+              | SAR 600/branch       |

---

## 4. Add-On Modules

### 4.1 Available Add-Ons

| Add-On                        | Monthly Price | Compatible Tiers     | Description                                    |
|-------------------------------|---------------|----------------------|------------------------------------------------|
| Additional Branch             | SAR 800       | Professional         | Add branches beyond the included 3             |
| Additional Users (10-pack)    | SAR 200       | Starter, Professional| Add 10 named users beyond tier limit           |
| Additional Storage (10 GB)    | SAR 100       | All tiers            | Additional document and media storage          |
| AI Platform                   | SAR 500       | Starter              | Add AI Assistant, Knowledge Base, Agents       |
| Customer App Portal           | SAR 300       | Starter              | Enable customer-facing mobile portal           |
| CRM & Marketing               | SAR 400       | Starter              | Campaign management, loyalty, leads            |
| Advanced Reporting            | SAR 300       | Starter              | Custom report builder, scheduled delivery      |
| API Access (Read-Only)        | SAR 200       | Starter              | REST API for data extraction                   |
| API Access (Full)             | SAR 500       | Professional         | Full read/write API access                     |
| SMS Package (1,000 messages)  | SAR 150       | All tiers            | For OTP, notifications, and campaigns          |
| WhatsApp Business Integration | SAR 300       | Professional, Enterprise | WhatsApp messaging channel                 |
| Custom Integration            | SAR 1,000+    | Enterprise           | Third-party system integration (per system)    |

### 4.2 SMS Usage

| Tier           | Included SMS/month | Additional Package                |
|----------------|--------------------|------------------------------------|
| Starter        | 100                | SAR 150 per 1,000 messages        |
| Professional   | 500                | SAR 150 per 1,000 messages        |
| Enterprise     | 2,000              | SAR 120 per 1,000 messages        |

---

## 5. Implementation Fees

### 5.1 Standard Implementation

| Service                        | Starter       | Professional  | Enterprise    |
|--------------------------------|---------------|---------------|---------------|
| Account Setup & Configuration  | SAR 2,000     | SAR 5,000     | SAR 10,000    |
| Data Migration (basic)         | SAR 1,500     | SAR 4,000     | SAR 8,000     |
| Data Migration (complex)       | SAR 3,000     | SAR 8,000     | SAR 15,000+   |
| ZATCA Configuration & Testing  | SAR 1,500     | SAR 3,000     | SAR 5,000     |
| User Training (per session)    | SAR 1,000     | SAR 1,000     | SAR 1,000     |
| Go-Live Support (1 week)       | Included      | Included      | Included      |

### 5.2 Implementation Packages

| Package        | Scope                                          | Price (SAR)    |
|----------------|------------------------------------------------|----------------|
| Quick Start    | Basic setup, minimal migration, 2 training sessions | 5,000      |
| Standard       | Full setup, data migration, 4 training sessions    | 12,000     |
| Premium        | Full setup, complex migration, 8 training sessions, dedicated PM | 25,000+ |
| Enterprise     | Custom scope, multi-branch rollout, on-site training | Custom     |

### 5.3 Ongoing Services

| Service                        | Price                                  |
|--------------------------------|----------------------------------------|
| Additional Training Session    | SAR 1,000 per session (up to 10 users) |
| Custom Report Development      | SAR 500 per report                     |
| Configuration Changes          | SAR 200/hour                           |
| Data Import (ad-hoc)           | SAR 500 per import                     |
| On-Site Support (daily rate)   | SAR 2,000 per day                      |

---

## 6. Discount Policies

### 6.1 Standard Discounts

| Discount Type           | Value   | Conditions                                    |
|-------------------------|---------|-----------------------------------------------|
| Annual Commitment       | 15%     | 12-month prepaid subscription                 |
| Multi-Year (2 years)    | 20%     | 24-month prepaid subscription                 |
| Multi-Year (3 years)    | 25%     | 36-month prepaid subscription                 |

### 6.2 Special Programs

| Program                  | Discount | Conditions                                   |
|--------------------------|----------|----------------------------------------------|
| Early Adopter            | 20%      | First 50 customers, 12-month commitment      |
| Partner Referral         | 10%      | Referred by registered SALIS AUTO partner    |
| Implementation Bundle    | 10%      | Implementation purchased with annual sub     |
| Non-Profit / Government  | 15%      | Verified non-profit or government entity     |

### 6.3 Discount Authority

| Discount Level    | Maximum    | Approval Required                              |
|-------------------|------------|------------------------------------------------|
| Standard          | 15%        | Sales Representative (auto-approved)           |
| Extended          | 25%        | Sales Manager approval                         |
| Strategic         | 30%        | VP Sales approval                              |
| Exceptional       | 30%+       | CEO approval                                   |

---

## 7. Billing and Payment

### 7.1 Payment Terms

| Parameter              | Value                                              |
|------------------------|----------------------------------------------------|
| Billing Cycle          | Monthly or annual (prepaid)                        |
| Payment Methods        | Bank transfer, Mada, credit card                   |
| Currency               | SAR only                                           |
| VAT                    | 15% applied to all fees                            |
| Invoice Timing         | 1st of each month (monthly), subscription start (annual) |
| Payment Terms          | Net 15 days from invoice date                      |
| Late Payment           | 2% monthly on overdue balances                     |

### 7.2 Contract Terms

| Term                   | Detail                                             |
|------------------------|----------------------------------------------------|
| Minimum Term           | 1 month (monthly), 12 months (annual)              |
| Auto-Renewal           | Monthly: auto-renew, Annual: 30-day notice         |
| Cancellation           | Monthly: 30-day notice, Annual: at term end        |
| Upgrade                | Immediate, prorated for annual plans               |
| Downgrade              | At renewal, no mid-term downgrade                  |
| Data Export             | Available upon request within 30 days of termination|
| Data Retention Post-Term| 90 days, then permanent deletion                   |

---

## 8. Competitive Pricing Context

| Solution             | Comparable Scope           | Monthly Cost (est.)      | SALIS Advantage          |
|----------------------|----------------------------|--------------------------|--------------------------|
| CDK Global           | Enterprise DMS             | SAR 15,000-50,000        | 90%+ lower cost          |
| Odoo Enterprise      | ERP + customization        | SAR 3,000-8,000          | No customization needed  |
| Local Desktop Tools  | Limited scope              | SAR 300-1,500            | Cloud, ZATCA, mobile     |
| Paper / Manual       | No software                | SAR 0 (+ hidden costs)  | ZATCA compliance         |

---

## 9. Proposal Preparation Guide

### 9.1 Proposal Components

| Component              | Source Document                                     |
|------------------------|-----------------------------------------------------|
| Executive Summary      | SA-MKT-001 (Product Overview)                       |
| Feature Overview       | SA-MKT-002 (Feature Highlights)                     |
| ROI Analysis           | SA-MKT-004 (ROI Calculator) -- customized           |
| Pricing Table          | This document (SA-MKT-008)                          |
| Case Study             | SA-MKT-005 (Case Study Template)                    |
| Implementation Plan    | Standard implementation timeline                    |

### 9.2 Pricing Table Template

| Line Item                          | Qty | Unit Price | Total (SAR) |
|------------------------------------|-----|------------|-------------|
| [Tier] Monthly Subscription        | 12  | [price]    | [total]     |
| Annual Discount (15%)              |     |            | -[discount] |
| Implementation Package             | 1   | [price]    | [total]     |
| [Add-on 1]                         | 12  | [price]    | [total]     |
| [Add-on 2]                         | 12  | [price]    | [total]     |
| **Subtotal**                       |     |            | **[total]** |
| VAT (15%)                          |     |            | [vat]       |
| **Total Year 1**                   |     |            | **[total]** |

---

## 10. Frequently Asked Questions

| Question                                          | Answer                                              |
|---------------------------------------------------|-----------------------------------------------------|
| Can we start with Starter and upgrade later?      | Yes. Upgrades are immediate with prorated billing.  |
| Is there a free trial?                            | We offer a 14-day guided trial with demo data.      |
| What happens to our data if we cancel?            | Data export available for 30 days, then deleted after 90 days. |
| Are SMS costs included?                           | Each tier includes a base SMS allocation. Additional packs available. |
| Can we pay quarterly?                             | We offer monthly or annual billing only.            |
| Is implementation mandatory?                      | Quick Start is recommended but self-onboarding is available for Starter. |

---

## 11. Cross-References

| Document                                           | Relevance                      |
|----------------------------------------------------|--------------------------------|
| SA-MKT-004 (ROI Calculator)                        | ROI model for justifying price |
| SA-MKT-003 (Competitive Analysis)                  | Pricing context vs. competitors|
| SA-MKT-007 (Sales Playbook)                        | Objection handling for pricing |
| `../project-management/prince2/business-case.md`   | Financial model assumptions    |

---

*Prices are subject to change. This guide reflects pricing effective 2026-08-31. All prices exclude 15% VAT unless stated. Enterprise pricing requires VP Sales or CEO approval. Do not share this document externally.*
