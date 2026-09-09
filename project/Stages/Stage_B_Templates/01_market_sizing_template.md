# Market Sizing Template (TAM / SAM / SOM)

| | |
|---|---|
| **Audience** | Founders, strategy and finance leads, anyone preparing an investor or board narrative |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `03_competitor_matrix_template.md`, `../Stage_D_Templates/02_financial_model_template.md`, `../Stage_G_Templates/01_pitch_deck_template.md` |

## Summary
This template sizes a market top-down and bottom-up, records every assumption with its source, and reconciles the two views into a defensible TAM / SAM / SOM. It exists because market numbers get quoted in pitch decks, business plans, and press for years, so they must be traceable. The worked example sizes the Saudi garage software market as SALIS AUTO has done in its briefs and plans.

## Purpose and when to use
Use at the start of Stage B for the core market, and again for every new vertical (fleet, insurance repair, EV service) or country (UAE, Bahrain). Refresh annually or whenever a source figure changes. The output feeds the strategy one-pager, the business plan, and slide 7 of the pitch deck.

## Fill-in structure

### Step 1: Definitions
| Term | Definition for this exercise |
|---|---|
| TAM | Total spend or total units in the whole category, regardless of reachability |
| SAM | The part of TAM your product and go-to-market can serve in the planning horizon |
| SOM | The part of SAM you can realistically win within three years |

### Step 2: Top-down
| Line | Value | Unit | Source | Confidence (H/M/L) |
|---|---|---|---|---|
| Category size | | | | |
| Growth rate | | % CAGR | | |
| Number of establishments | | | | |
| Share currently digitised | | % | | |

### Step 3: Bottom-up
| Line | Value | Source |
|---|---|---|
| Establishments meeting the minimum profile (size, connectivity) | | |
| Share willing to pay in the target price band | | |
| Blended annual revenue per account | | |
| SAM = establishments × willing share × revenue per account | | |

### Step 4: SOM by year
| Year | Accounts | Blended ARR per account | ARR | Share of SAM |
|---|---|---|---|---|

### Step 5: Assumptions log
| # | Assumption | Why it might be wrong | How we will test it |
|---|---|---|---|

### Step 6: Reconciliation
State where top-down and bottom-up disagree and which number is used in external documents.

## SALIS AUTO worked example

### Top-down (KSA automotive service market)
| Line | Value | Source | Confidence |
|---|---|---|---|
| Service market size (2025) | SAR 18.5 billion | Market brief 02 | M |
| Growth rate | 8.2% CAGR 2025 to 2030 | Market brief 02 | M |
| Garages in KSA | about 85,000 | Market brief 02 | M |
| Digitised today | about 12% (88% untapped) | Market brief 02 | M |
| Aftermarket sub-segment | USD 9.8 billion by 2025 | Market brief 02 | L |
| Aftermarket-services spend (alternate framing) | SAR 25 to 30 billion; about 25,000 independent garages | Strategic business plan 01 | M |

Discrepancy note: the briefs count all 85,000 garages, while the strategic plan counts about 25,000 independent multi-bay establishments. The plan figure is the narrower, more specific definition and is used for SAM.

### Bottom-up (independent garage segment)
| Line | Value | Source |
|---|---|---|
| Independent garages with internet, smartphones, and 5 or more bays | about 12,000 | Plan 01 §3.2 |
| Willing to pay SAR 300 to 1,500 a month | about 7,500 | Plan 01 §3.2 |
| SAM at full penetration | SAR 9M to 135M ARR depending on tier mix | Plan 01 §3.2 |

### SOM by year (as planned)
| Year | Accounts | Blended ARR | Notes |
|---|---|---|---|
| Y1 | 75 paying garages | about SAR 540K ARR | Riyadh, Jeddah, Dammam |
| Y2 | 400 paying garages | about SAR 3.6M ARR | Plus eight secondary cities |
| Y3 | 1,200 garages plus 60 multi-branch chains | SAR 12M to 15M ARR | UAE and Bahrain entry |

Discrepancy note: the product fact sheet and financial brief state revenue of USD 1.1M (Y1) to USD 4.5M (Y3) including transaction and advertising streams. The plan figures above are subscription ARR only. Quote the fact-sheet figures externally and keep both in the assumptions log.

### Vertical view (from the vertical plays theme)
The eight verticals (fleet, insurance repair, EV, tyre and quick-lube, specialty, dealer service, mobile, heavy vehicle) together cover an estimated SAR 14.2 billion of the SAR 18.5 billion market. Fleet, dealer, and body shop are about 32% of operator count but about 55% of realistic SAM because per-account ARR is much higher.

### Assumptions log (excerpt)
| # | Assumption | Why it might be wrong | Test |
|---|---|---|---|
| 1 | ZATCA enforcement pushes garages to buy software rather than outsource invoicing to an accountant | Accountants may absorb the compliance burden with generic tools | Track share of new tenants referred by accountants |
| 2 | 7,500 garages will pay SAR 300 to 1,500 a month | Willingness-to-pay study not yet run at scale | Van Westendorp survey with 200+ prospects per the pricing lab plan |
| 3 | Digitisation stays at about 12% until a vertical player arrives | Odoo and Zoho partners may move faster | Quarterly competitor refresh |

## Presentation rules
- Always show the definition used next to the number.
- Never mix SAR and USD in one table without labelling both.
- Round to two significant figures in slides; keep full precision in the model.

## Open items
- Reconcile the 85,000 total-garage count and the 25,000 independent-garage count into one published definition `[to confirm]`.
- Confirm which Y1 revenue figure (USD 1.1M all streams or SAR 540K ARR) is used in the current investor deck `[to confirm]`.
