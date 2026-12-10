# SalisAuto Knowledge Base Starter — How to Use This Kit

This folder is a **starter kit** for teams standing up their own copy of the SALIS AUTO knowledge base: a franchise head office, a reseller, a large customer's internal IT team, or a new documentation owner inside SALIS AUTO itself. It is not the finished knowledge base. The finished, reader-facing articles live in the sibling folder `../SalisAuto Knowledge Base/`. This kit gives you the same six-folder structure, a section-specific article template for each folder, and one short worked example (a seed article) per section so that writers can see the standard before they write.

## How the two trees relate

| | `SalisAuto Knowledge Base/` (published) | `SalisAuto_KnowledgeBase_Starter/` (this kit) |
|---|---|---|
| Purpose | Read it | Copy it, then write into it |
| Content | Finished articles per section | Templates, writing guidance, one seed article per section |
| Audience | End readers (users, owners, investors, trainees) | Documentation writers and section owners |
| Folder names | Six sections | The same six sections, so paths and links carry over |
| Change policy | Edited by section owners on each release | Copied once, then customised by your team |

Seed articles are deliberately different from the published articles so you can compare a full article with a short one on a neighbouring topic.

## The six sections

| Folder | Section purpose | Seed article |
|---|---|---|
| `01_Introduction & Overview/` | Orient a reader who has never seen the product | Your first day in SALIS AUTO |
| `02_Project Management & Strategy/` | Explain how the product is planned and shipped | How to read a release note |
| `03_Business & Financial Documentation/` | Explain pricing, billing, and value | Understanding your monthly subscription invoice |
| `04_Investor & Shareholder Documentation/` | Present the company and its metrics to investors | How to read the KPI dashboard |
| `Help Center & Support/` | Answer daily how-to and troubleshooting questions | How to reset a user's password (admin) |
| `Learning & Certification/` | Guide learners through courses and credentials | How to enrol in a certification track |

Each folder contains `README.md` (what the section is for and who owns it), `01_section_starter_template.md` (the article skeleton, writing guidance, required metadata, and a pre-publish checklist), and `02_seed_article.md` (the worked example).

## Standing up your own knowledge base

1. **Copy this folder** to your documentation location and rename it (for example `Acme Motors Knowledge Base`). Keep the six folder names so cross-links in the published KB still resolve if you later merge content.
2. **Assign a section owner** per folder and record the name in that folder's `README.md`.
3. **Read the template** in each folder before writing anything. The metadata table, the Summary, the H2 sections, and the Open items list are mandatory in every article.
4. **Write your first article** by copying `02_seed_article.md`, renaming it with the `NN_snake_case.md` convention, and replacing the content. Keep the seed article until you have at least two real articles in the folder, then delete it.
5. **Update the folder README** each time you add an article: one row per file with a one-line description.
6. **Run the pre-publish checklist** at the bottom of the template before you mark an article `Published`.
7. **Verify the tree** with a line count so nothing is empty or oversized:

   ```bash
   find "Your Knowledge Base" -name "*.md" | xargs wc -l
   ```

## House rules carried over from the published KB

- Markdown only. One topic per file. 80 to 350 lines per article; split anything larger.
- Filenames: two-digit prefix, lowercase, underscores (`03_roi_calculator_guide.md`).
- Every article starts with the metadata table (Audience, Status, Last updated, Related), then a Summary of two to four sentences, then three to six H2 sections, then Open items.
- Amounts in SAR unless stated; VAT is 15%. Menu paths as `Sidebar group → Item`.
- Never copy environment values, keys, passwords, or connection strings. Refer to variables by name only (`ZATCA_CSID`).
- Do not invent product facts. If a number, date, or name is not in a source, describe the practice generically or mark it `[to confirm]`.
- Use Arabic regulatory terms where they matter: ZATCA, Fatoorah, Nitaqat, GOSI, Mada, STC Pay, PDPL, NCA-ECC, SDAIA.
- Status values: `Draft v1.0` (complete, one review pending), `Published` (reviewed), `Deprecated` (kept for history, do not link to it).

## Suggested review cadence

| Section | Review trigger |
|---|---|
| Introduction & Overview | Every major release, or when navigation groups or portals change |
| Project Management & Strategy | Each quarterly roadmap review |
| Business & Financial | Any price-card, SLA, or tax change |
| Investor & Shareholder | The 60-day executive one-pager cycle |
| Help Center & Support | Every release; support agents log articles that failed to resolve a ticket |
| Learning & Certification | Every release that changes a lesson's menu path; recertification cycle |

See also: `../SalisAuto Knowledge Base/README.md` (the published home page), `../2/` (product, architecture, and business plans used as sources).
