# Source Document References

| | |
|---|---|
| **Audience** | Readers verifying a claim, documentation owners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_glossary.md`, `../../d/26_Appendices_References_Resources/03_source_library_reference.md` |

## Summary

This handbook was written from three libraries plus the original project documents. When a statement in the handbook needs checking, this page says where to look and which source wins when two disagree.

## The writing library

A large body of distilled documentation held outside this workspace, containing:

- **Thirty topic briefs**, each a dense summary of one subject: product identity, market, financials, architecture, navigation, modules, intelligence layer, design system, Saudi localisation, integrations, mobile, security, the 24 roles, workflows, service operations, accounting, human resources, reporting, white label, training, customer experience, emerging technology, runbooks, testing, governance, sales material, pricing and service levels, the interface surface, the data model, and power-user features.
- **The same thirty subjects at full length.**
- **Seventeen thematic deep-dive folders**, covering Saudi regulation, vertical segments, engineering operations, intelligence governance, customer lifecycle, brand, partners, multi-country expansion, people, risk, audit, continuity, hardware, process, documentation, user journeys, and founder material.
- **A hundred numbered plans**, one per business function, from strategy and product through to succession and brand voice.
- **A design brief** and **project management method notes**.

Use it for depth and background.

## The engineering documentation library

Written from the codebase and the authority on anything technical: deployment, database, front end, and the endpoint catalogues, plus a sixteen-chapter user manual, a role-based training curriculum, a knowledge base, and marketing material.

Two facts from it are worth repeating because they are commonly got wrong. There are seven interface languages, not two. And the container and deployment stack invoke a migration script that the package manifest does not yet define, which must be corrected before the next production image is built.

## The original project documents

Held in this workspace, in the folder numbered 2: product and software requirements, user stories, architecture and master architecture, the access control matrix, the execution plan, and the business, strategic, market, competitive, marketing, and sales plans, along with the press kit and a database hardening record.

## The legacy archive

An older organised estate of seventeen sections and roughly 1,900 entries, inventoried in a tree listing at the workspace root and mapped in the corporate handbook's archive section. Use it for history, not for current practice.

## Which source wins

1. **The running system**, for anything about how the product behaves today.
2. **The engineering documentation library**, for anything technical.
3. **The core reference set** in this workspace, for the current stated position.
4. **The writing library**, for depth and background.
5. **The legacy archive**, for history only.

Where a figure differs, the most recent and most specific wins, and the discrepancy is noted rather than quietly resolved. The standing example is the table count: earlier documentation says 320 or more, the shipped schema carries 407. Use 407.

## Where to find things in this workspace

| You want | Go to |
|---|---|
| The canonical technical answer | `../../a` |
| The delivery and operations record | `../../b` |
| Company operating material and executive packs | `../../c` |
| The formal corporate handbook | `../../d` |
| The knowledge base programme and published articles | `../../e` |
| A single pack to hand to an outsider | `../../f` |
| The nine-section documentation library and master index | `../../g` |
| Templates | `../../Stages` and `../../d/Lettered_Project_Structure` |
| Sales and compliance bundles | The bundle folders at the workspace root |

## A note on unverified statements

Anything in this workspace marked as needing confirmation is exactly that: a statement that could not be sourced at the time of writing. Do not repeat such a statement to a customer, a regulator, or an investor without checking it. The marking exists so that the gap is visible rather than hidden behind confident prose.

## Open items

- Confirm whether the writing and engineering libraries are backed up outside the local machine `[to confirm]`.
