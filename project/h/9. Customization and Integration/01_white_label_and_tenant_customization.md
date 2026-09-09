# White-Label and Tenant Customization

| | |
|---|---|
| **Audience** | Franchise owners and managers, enterprise administrators, resellers, implementation partners, marketing managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_integrations_and_api.md`, `../3. Advanced Functionalities/02_multi_branch_fleet_and_franchise.md`, `../7. Security and Data Privacy/01_security_architecture_and_rbac.md`, `../5. Customer Experience/01_customer_portal_and_mobile_app.md` |

## Summary

White-label customization lets a franchise, reseller, or large operator present SALIS AUTO under its own identity while sharing the core platform. Branding is stored per tenant and applied at runtime, custom domains route to the right tenant, feature toggles shape the module mix, and invoices, emails, and public pages carry the tenant's look. This document explains what can be customised, how it works, and what stays fixed.

## What a tenant can customise

| Area | Options |
|---|---|
| Logos | Main logo, light-mode logo, dark-mode logo, favicon |
| Colours | Primary, secondary, and accent colours |
| Typography | Font family from Inter, Roboto, Open Sans, Lato, Montserrat, Poppins, Playfair Display; optional separate heading font |
| Company identity | Company name (required), address, phone, email, website, social links for Facebook, Twitter, Instagram, LinkedIn |
| Domain | Custom domain per tenant |
| Attribution | Powered-by badge on or off, default on |
| Features | Named module toggles per tenant |
| Documents | Branded invoice PDFs and email templates |
| Public pages | Homepage, about, terms and conditions, privacy policy, contact |
| Workflows and preferences | Custom workflows and integration preferences per tenant |

Defaults in the branding schema are a blue primary, a purple secondary, a lighter blue accent, and the Inter font. These differ from the SALIS AUTO brand palette (blue gradient #0A5ED7 to #0BB3FF, navy #0B1F3B, orange #F97316) because they are placeholders a tenant replaces; the platform's own brand is used when no tenant branding is set.

## How branding is stored and applied

Four tables hold tenant customization: tenant branding, tenant features, custom pages, and tenant email templates. At runtime a theme loader fetches the tenant's branding record, sets CSS variables for the colours and fonts on the document, swaps the logo image, updates the favicon, and sets the page title to the company name. Base CSS variables in the stylesheet provide the fallback. The result is that every screen, including the customer portal, reflects the tenant without a rebuild.

The Branding Editor has three parts. A logo uploader posts each image to the branding upload endpoint. A colour scheme editor updates the primary, secondary, and accent variables live as the administrator picks colours. Typography settings offer the font dropdown, an optional heading font that defaults to the same as the body, and a live preview block.

## Custom domains

1. The tenant creates a DNS CNAME record pointing its chosen hostname, for example a garage subdomain of the company's domain, at the platform's hostname with a one-hour TTL.
2. The administrator records the custom domain on the tenant's branding record.
3. Server middleware resolves the incoming hostname to the tenant and attaches the tenant to the request, so downstream handlers scope data and apply the right theme automatically.

TLS certificates for custom domains are handled by the edge proxy in the production stack `[to confirm]`.

## Feature toggles

Six named toggles are documented, each persisted per tenant and each hiding the module from the sidebar and gating its routes when off.

| Toggle | Module |
|---|---|
| AI Chatbot | Customer-facing chatbot |
| Predictive Maintenance | AI maintenance predictions |
| Parts Marketplace | External marketplace listings (eBay and Amazon referenced) |
| Video Estimates | Advisor video quotes |
| Barcode Scanner | Camera-based part lookup |
| Customer Portal | Customer self-service |

Toggles sit alongside plan gating: a toggle can turn off a module the plan includes, but cannot turn on a module the plan excludes. Chapter 3 lists the plan gates.

## Branded documents and pages

Branded invoice PDFs insert the tenant logo and use the primary colour for the company-name heading before rendering the standard content: line items, VAT at 15%, and the ZATCA QR code. The ZATCA fields are never altered by branding. Branded emails are HTML templates with the primary colour interpolated into the header; subject, header, footer, and custom CSS are stored per template type. Custom pages carry a slug, title, content, SEO title and description, and a published flag, giving each tenant a public homepage, about page, terms, privacy policy, and contact page under its own domain.

## What stays fixed

- Tenant isolation, RBAC, and audit logging cannot be weakened by branding.
- ZATCA invoice content, QR, and clearance behaviour are identical for every tenant.
- The seven UI languages and RTL behaviour are platform-level.
- Design System v14.0.0 components and accessibility targets apply under any palette; a tenant chooses colours, not layouts.

## Other per-tenant settings

Beyond branding, System and Settings holds the tenant's subscription, general settings, backup and export, profile, notifications, document management, data import and export, integrations, and digital signage. The Globalization module adds locale, currency, and tax settings for multi-country tenants. Financial settings hold tax rates and discount rules. Together these make one platform serve a single-bay garage and a national franchise with different names, colours, modules, and rules.

## A franchise rollout in practice

1. Create the franchise group and tenant.
2. Upload logos and set colours and fonts in the Branding Editor; confirm contrast still meets WCAG 2.1 AA.
3. Point the custom domain and verify the middleware resolves it.
4. Set feature toggles for the network's standard module mix.
5. Load email templates and custom pages in Arabic and English.
6. Add locations, branches, and staff with branch-level roles.
7. Issue a test invoice to confirm the branded PDF still validates for ZATCA.

## Open items

- Status of the white-label system: the brief marks it planned v1.0 dated 2025-11-03, while the franchise feature pack describes it as delivered `[to confirm]`.
- TLS provisioning for custom domains `[to confirm]`.
- Whether the Powered-by toggle is restricted to certain plans `[to confirm]`.
