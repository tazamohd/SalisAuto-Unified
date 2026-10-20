---
title: "E-invoicing for car workshops: what it involves and how to prepare"
description: "A plain guide for Saudi workshops to what e-invoicing involves (QR code, hash chain, XML, clearance and reporting) and the practical steps to prepare."
keywords: "ZATCA e-invoicing for workshops, VAT invoicing for garages Saudi, garage management software Saudi Arabia, workshop management system KSA"
slug: preparing-for-e-invoicing
lang: en
needs_tax_adviser_signoff: true
---

# E-invoicing for car workshops: what it involves and how to prepare

> This article is general information for workshop owners, not tax advice. Rules, timelines and obligations are set by the Zakat, Tax and Customs Authority (ZATCA) and can change. Confirm what applies to your business with your tax adviser.

E-invoicing, known in Saudi Arabia as Fatoora, changes how a VAT invoice is made. It is no longer enough for an invoice to look right on paper. It has to be produced by a system, in a structured form, carrying information that lets anyone check it has not been altered.

For a workshop, that touches the counter, the accounts and the software. Here is what it involves, in plain terms, and what you can do now to be ready.

## Two phases

ZATCA has introduced e-invoicing in two phases.

**Phase 1 (generation)** requires invoices to be generated and kept electronically by a suitable system, rather than written by hand or in a word processor. Simplified (business-to-consumer) invoices carry a QR code.

**Phase 2 (integration)** connects the invoicing system to ZATCA's Fatoora platform. It is being rolled out to businesses in waves, and ZATCA notifies each business when its turn comes. Your tax adviser can tell you where your business stands.

## What an e-invoice carries

**A QR code.** It encodes the seller's name, the seller's VAT number, the invoice date and time, the total including VAT, and the VAT amount. Anyone can scan it with a phone.

**A hash chain.** Each invoice carries a cryptographic fingerprint (a hash) of the invoice before it. If an earlier invoice is changed, its fingerprint no longer matches, and the break in the chain shows. This is what makes quiet edits visible.

**A structured XML file.** In Phase 2, the invoice is produced as a structured file in a standard format (UBL), not only as a printable document. It carries the seller's and, where relevant, the buyer's details, each line, and the VAT calculation.

**A digital signature.** The XML is signed (using a standard called XAdES) so that its origin and integrity can be checked.

## Clearance and reporting

In Phase 2, invoices are sent to the Fatoora platform in one of two ways:

- **Clearance**, for standard tax invoices between businesses. The invoice is sent to ZATCA and cleared before it is shared with the buyer.
- **Reporting**, for simplified invoices to consumers. The invoice is given to the customer and reported to ZATCA within the time the rules set.

A workshop that serves both private customers and company fleets will usually issue both kinds.

## Invoices do not change after issue

Once an invoice is issued, it stays as it is. If something is wrong, the correction is made with a credit note or a debit note that refers to the original. The original stays in the chain.

For workshops used to editing an invoice when a customer disputes a line, this is the biggest habit to change.

## Retention

Invoices and their records must be kept for the period the regulations set, in a form that can be retrieved and read. Ask your tax adviser how long that is for your business.

## How to prepare, in practical terms

1. **Know your status.** Ask your tax adviser which obligations already apply to you, and watch for ZATCA's notification of your Phase 2 wave.
2. **Issue every invoice from one system.** Invoices from a second tool, a spreadsheet or a handwritten book break the chain and the numbering.
3. **Clean your customer data.** For business customers, record the correct legal name, address and VAT number. Missing or wrong buyer details are a common reason a business invoice cannot be cleared.
4. **Stop editing issued invoices now.** Start using credit and debit notes for corrections today, so the habit is in place before it is required.
5. **Ask your software provider precise questions.** Which parts of e-invoicing are implemented? Which are built but not yet connected to Fatoora? Has it been tested against ZATCA's own environments, or only a mock? Get the answers in writing.
6. **Plan onboarding.** Connecting to Fatoora involves registering the invoicing system with ZATCA through the Fatoora portal. Your adviser and your provider should plan this together.
7. **Have your adviser review real output.** Before you rely on any system, your tax adviser should look at the invoices, notes and files it produces.

## Where SALIS AUTO stands

We hold ourselves to the questions above.

E-invoicing: ZATCA Phase 1 (QR code and hash chain) is implemented. Phase 2 (UBL, XAdES, clearance and reporting) is built and tested against a local mock, and is pending Fatoora onboarding and tax-adviser sign-off.

In SALIS AUTO (سلس أوتو), every VAT invoice is built from the job card's lines, with amounts held in whole halalas, and corrections are made with credit and debit notes. The product as a whole is built and tested, and pre-launch. Your tax adviser should review the invoice output before you rely on it, and we will put that in writing.

You can see an invoice issue with its QR code and hash on demo data at [app.salisauto.app/login](https://app.salisauto.app/login). Questions: [info@salisauto.app](mailto:info@salisauto.app).
