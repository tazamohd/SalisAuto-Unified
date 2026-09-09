# Stages — Stage Template & Pack Library — Index

This folder is the fill-in template library for building and running SALIS AUTO as a company. Stages A to J mirror the ten business-building stages used in `d/Lettered_Project_Structure` (Ideation through Team & HR) and hold reusable templates, each with a worked SALIS AUTO example. Stages K to R are specialised packs that go deeper on one theme (team organisation, pitch video, case studies, competitive moat, ESG and Vision 2030, localisation). Founders, function leads, and new hires use these packs to produce consistent documents without starting from a blank page.

## Stage map

| Stage | Folder | Theme | Templates / documents |
|---|---|---|---|
| A | `Stage_A_/` | Ideation | Idea canvas, problem-solution fit worksheet |
| B | `Stage_B_Templates/` | Market Research | Market sizing, customer interview guide, competitor matrix |
| C | `Stage_C_Templates/` | Strategic Planning | Strategy one-pager, OKR template |
| D | `Stage_D_Templates/` | Business Planning & Financials | Business plan, financial model, pricing sheet |
| E | `Stage_E_Templates/` | Legal & Regulatory | Entity setup checklist, compliance register |
| F | `Stage_F_Templates/` | Branding | Brand brief, messaging matrix |
| G | `Stage_G_Templates/` | Funding | Pitch deck, investor update, data room checklist |
| H | `Stage_H_Templates/` | Product Development | PRD, release checklist |
| I | `Stage_I_Templates/` | Operations & Infrastructure | Runbook, SOP, vendor register |
| J | `Stage_J_Templates/` | Team & HR | Job description, onboarding plan |
| K | `Stage_K_Team_Organization_Pack/` | Team organisation | Org chart and the 24 roles, RACI matrix, rituals and communication |
| N | `Stage_N_Pitch_Video_Pack/` | Pitch video | Script, storyboard and shot list, production checklist |
| O | `Stage_O_Case_Studies_Pack/` | Case studies | Template plus two illustrative composite case studies |
| P | `Stage_P_Competitive_Moat_Pack/` | Competitive moat | The seven moats, positioning matrix, moat metrics |
| Q | `Stage_Q_ESG_Vision2030_Pack/` | ESG and Vision 2030 | ESG framework, Vision 2030 alignment map, ESG metrics (in `stage_q_docs/`) |
| R | `Stage_R_Localization_Pack/` | Localisation | Localisation strategy, Arabic RTL style guide, translation operations |

Stages L and M are not part of this library at present.

## How to use a template

1. Copy the template file into the working folder for the stage you are in (for example `d/Lettered_Project_Structure/<stage>/`). Do not edit the library copy.
2. Read the "Purpose and when to use" section first. If the trigger does not match your situation, pick a different template or skip it.
3. Fill every field in the fill-in structure. Write `[to confirm]` rather than guessing a number; the review step catches these.
4. Compare your draft against the SALIS AUTO worked example. The example shows the expected depth, not the required answer.
5. Keep the header table (Audience, Status, Last updated, Related) and bump the status from Draft to Reviewed once a second person has read it.
6. Store the finished document with the `NN_snake_case.md` naming convention and add a line to the stage folder's README.

## Conventions used across the library

- Product name is SALIS AUTO (SalisAuto in product docs, SLIS-GMS in engineering branches).
- Currency is SAR unless a source figure was published in USD; both are kept as published.
- Pricing tiers are Basic / Standard / Premium plus bespoke Enterprise per the current price card. Older planning documents use Starter / Growth / Pro / Chain; templates note this where it matters.
- Every non-README document follows the same format: header table, Summary, three to six sections, Open items.
- Arabic regulatory terms are used as-is: ZATCA, Fatoorah, Nitaqat, GOSI, Mada, PDPL, NCA-ECC, SDAIA, Qiwa, Mudad.

See also: `../d/Lettered_Project_Structure/` (stage working folders), `../2/` (PRD, SRS, business plan, RBAC matrix), `/c/docs/_WRITING/_PROJECT_PLANS/` (the 100 numbered plans these templates distil).
