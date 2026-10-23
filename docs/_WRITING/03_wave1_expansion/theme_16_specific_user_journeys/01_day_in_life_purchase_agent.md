# A Day in the Life — Khalid Al-Mutairi, Purchase Agent at Riyadh Auto Care

## Executive Summary

Khalid Al-Mutairi is forty-three years old, the senior parts manager at Riyadh Auto Care on King Fahd Road, and the man who decides — between the first dawn coffee at 06:40 and the last supplier call at 18:55 — whether the bay floor has the air filter it needs for the 09:00 Land Cruiser job, the brake pads for the 11:30 Tahoe, and the timing belt that Bay 3 will scream for at 14:00 when the technician opens the engine and finds the old one cracked. This document walks an hour-by-hour day in Khalid's life inside SalisAuto. It is the day the purchasing module is built for, the day the supplier integrations earn their keep, the day the inventory ledger and the job-card queue and the WhatsApp threads and the price-history dashboard all converge in one stressed-and-competent man's head. By 19:00 Khalid has placed eleven purchase orders, negotiated two price reductions, processed three returns, and prevented a single missed appointment.

## Table of Contents

1. 06:40 — The Pre-Dawn Inventory Sweep
2. 07:30 — The Morning Standup and the Day's Demand Signal
3. 09:00 — The First Supplier Call
4. 11:00 — The Mid-Morning Stockout Crisis
5. 13:30 — Returns, Warranty Claims, and the Awkward Conversation
6. 15:30 — Negotiation Hour with the Tier-1 Suppliers
7. 17:00 — Reconciliation, Receiving, and the Close-Out
8. Common Stumbling Blocks
9. Use Case Variants
10. Related Topics and Sources

---

## 1. 06:40 — The Pre-Dawn Inventory Sweep

Khalid arrives at Riyadh Auto Care at 06:40, twenty minutes before the bay opens, ten minutes before any of the technicians stir, and just as the muezzin's call has faded from the speakers above the parts counter. The building is on King Fahd Road, three blocks south of the Al-Aqariya Tower, in a strip of automotive workshops that have served the central Riyadh fleet market for thirty years. He unlocks the side door — the one that opens directly into the parts cage, not the customer-facing entrance — and turns on the fluorescent lights above the shelving. There are eleven aisles, each labelled in Arabic and English, each running the length of a forty-foot warehouse bolted to the back of the workshop.

He has, by 06:42, opened the SalisAuto Purchasing dashboard on the laptop at the counter. The dashboard is the first surface of his day and the last surface of his night. It shows him, at this moment, six things in a single glance: the **low-stock list** (today, fourteen SKUs are below their reorder threshold), the **out-of-stock list** (today, three SKUs hit zero overnight), the **incoming POs** expecting delivery today (four — two from Al-Futtaim Auto Parts in Riyadh, one from Mohamed Yousuf Naghi Motors, one from a small specialty supplier in Sharjah that he uses for European brake components), the **pending returns** waiting on supplier credit notes (two — both seven days old, both with Al-Futtaim, both starting to annoy him), the **today's job-card demand** (the system projects parts demand based on the day's scheduled work orders — today, twenty-nine jobs are scheduled across five technicians), and the **price-alert feed** (two SKUs have had price changes from their primary supplier in the past twenty-four hours).

He sips his Saudi coffee — the small cup with cardamom that he carries in from the cafeteria — and reads the screen for a quiet seven minutes. This is the seven minutes that decides whether the day is fluid or panicked.

### 1.1 The Three Stockouts

The three SKUs that hit zero overnight are an OEM cabin air filter for the Lexus LX 570 (his second-most-common premium vehicle), a Mobil 1 5W-40 case of twelve litres (his highest-volume oil), and a Continental brake pad set for the front of a Toyota Land Cruiser VXR 2018-2022. The system flags each one with a small red triangle and, next to it, a number in parentheses: *(3)*, *(8)*, *(2)*. Those numbers are the count of scheduled job cards today that need that SKU. He has, in eight minutes, three different small fires to put out before the bay opens.

He clicks the Land Cruiser brake pads first. The system shows him: last purchased from Al-Futtaim Auto Parts at 184 SAR per set, last purchased six days ago, quantity ordered 10, quantity sold since 8, quantity returned 0, current stock 0. It also shows him an alternative supplier — Mohamed Yousuf Naghi Motors — at 196 SAR per set, with a two-hour delivery window if ordered before 09:00. He clicks *Compare*. The system overlays a sixty-day price history for both suppliers. Al-Futtaim has been trending up; Naghi has been flat. He clicks *Create PO* and the system pre-fills the supplier, the SKU, the unit cost, and asks him for the quantity. He types 12, confirms the delivery address (Main Branch), and clicks *Send*. The PO goes out by API directly to Naghi's order portal at 06:51. The system writes its first audit-log entry of the day.

He does the same for the cabin air filter (from Al-Futtaim, four-hour delivery) and for the Mobil 1 case (from his oil distributor, Petromin, six-hour delivery). By 07:08 he has placed three POs and the morning's first crisis is contained.

## 2. 07:30 — The Morning Standup and the Day's Demand Signal

The morning standup at Riyadh Auto Care is at 07:30 in the small briefing area between the service counter and the bay entrance. Five technicians, the service advisor Ahmed Al-Ghamdi, the workshop manager Saud Al-Qahtani, Khalid, and the accountant Norah Al-Subaie (who comes in three mornings a week) stand in a rough semicircle around the SalisAuto dashboard projected onto a fifty-inch monitor mounted on the wall. The screen cycles through three views: today's job-card queue, today's appointment schedule, and the parts-demand projection. Saud runs the standup; Khalid speaks for the parts cage.

### 2.1 The Parts-Demand Projection

The parts-demand projection is one of the SalisAuto modules Khalid has come to lean on most heavily. It looks at every job card scheduled for the day, expands each job into its expected parts list (using the service-catalogue defaults plus any technician-noted exceptions from the previous day's diagnostic appointments), and produces a single rolled-up list: *"Today's bay will consume 14 oil filters of various types, 8 brake pad sets, 3 alternators, 2 timing belts, 9 air filters, 6 sets of spark plugs, 4 cabin filters, 1 EGR valve, 2 wheel bearings,"* and so on down a list of forty-three line items. Each line shows current stock, projected demand, and a small status colour. Green is comfortable. Yellow is tight. Red is *"you do not have enough."*

This morning there are two yellows and one red. The red is on a Mercedes air-mass-flow sensor for an E-Class job booked at 14:00. The system shows him that the customer dropped off the car yesterday afternoon, the diagnostic technician (Sami Al-Otaibi) opened a sub-task last night noting that the MAF sensor was almost certainly the cause of the rough idle, and the job card was pre-flagged for parts requisition before this morning. Khalid had missed it in his pre-dawn sweep because the requisition was tagged as *"technician-confirmed"* rather than *"system-projected"* and lives in a different widget.

He pulls up the SKU. Bosch OEM, Mercedes-specific, 1,247 SAR per unit, last purchased eight months ago, current stock zero. He has two options: call Bosch's authorized Saudi distributor (Sahara Auto) for same-day delivery at full retail, or call an aftermarket-but-OEM-quality alternative from a German parts importer in Jeddah who can ship up via Aramex but will not arrive until tomorrow morning. He needs it by 14:00. He picks up his phone.

## 3. 09:00 — The First Supplier Call

The call is to Mansour Al-Dosari at Sahara Auto, who has been Khalid's primary Bosch contact for four years. Mansour picks up on the second ring. They exchange the usual *"sabah al-khair, kayf halak"* and then Khalid reads him the part number off the screen. Mansour types it into his own system and comes back forty seconds later: *"Yes, three in stock at our King Abdulaziz Road warehouse. Same price as your last order, 1,247. Delivery by motorcycle today before noon if you confirm by 09:30."* Khalid says yes immediately. Mansour says he will send the proforma invoice by WhatsApp within ten minutes.

The proforma arrives at 09:14. Khalid opens it on his phone, checks the part number, the quantity, and the price, then forwards it to the SalisAuto purchasing module via the WhatsApp-to-PO integration. The integration is one of the small features that Khalid did not understand the value of when Norah demoed it during onboarding eighteen months ago and now uses fifteen times a day. He forwards the proforma to a dedicated WhatsApp number; the SalisAuto OCR layer parses it, extracts the supplier name (matched against the supplier directory), the part number (matched against the SKU catalogue), the quantity, and the unit price; and creates a draft PO that Khalid confirms with a single tap. The PO is logged at 09:15:42. Mansour's motorcycle leaves the King Abdulaziz Road warehouse at 09:34.

### 3.1 The Supplier Directory

Khalid manages sixty-three active suppliers in the SalisAuto supplier directory. They are organized by tier — Tier 1 are his three primary distributors (Al-Futtaim, Naghi, Sahara), Tier 2 are eleven specialty suppliers, Tier 3 are smaller boutique vendors he uses for European cars and high-end Japanese performance parts. Each supplier record holds contact details (a primary contact name with phone and WhatsApp, a secondary contact, an accounts-receivable contact), payment terms (Net 30 for Tier 1, Net 15 for most Tier 2, COD for some Tier 3), credit limit (his total allowable outstanding balance with that supplier), historical performance scores (delivery on-time, price competitiveness, return-handling promptness, dispute resolution speed), and a notes field where Khalid has, over four years, written things like *"Mansour prefers WhatsApp over email,"* *"Naghi will negotiate on quantity over 50 units,"* and *"never order from this one on a Thursday afternoon — accounts close at 14:00 and the PO won't post until Sunday."*

The supplier directory is the most personally curated module in his entire system. He maintains it himself. He has refused, twice, to delegate the maintenance to anyone else.

| Time | Activity | Surface |
|---|---|---|
| 06:40 | Arrives, opens dashboard | Laptop |
| 06:42–06:49 | Reads dashboard, six panels | Laptop |
| 06:51 | Sends PO 1 (Naghi — brake pads) | API integration |
| 06:58 | Sends PO 2 (Al-Futtaim — cabin filters) | Supplier portal |
| 07:08 | Sends PO 3 (Petromin — Mobil 1) | Email + API |
| 07:30 | Morning standup | Briefing wall |
| 07:51 | Identifies MAF-sensor red | Demand projection widget |
| 09:00 | Call to Sahara Auto | Phone |
| 09:14 | Proforma received | WhatsApp |
| 09:15 | PO 4 confirmed via WhatsApp-to-PO | WhatsApp integration |
| 11:14 | First stockout call from bay | Internal radio |
| 13:30 | Returns batch processed | Returns module |
| 15:30 | Quarterly review call — Al-Futtaim | Video call |
| 17:00 | Receiving the day's deliveries | Receiving module |
| 18:55 | Close-out, last reconciliation | Dashboard |

## 4. 11:00 — The Mid-Morning Stockout Crisis

At 11:14 the parts cage radio crackles. It is Faisal Al-Mutairi (no relation), the senior technician in Bay 2, asking why there is no cabin filter for the Toyota Camry hybrid he just put on the lift. Khalid pulls up the SKU. The Camry hybrid cabin filter is a slightly different part number than the regular Camry — narrower, with a different pleat density — and the system shows current stock of two units. Faisal claims there are zero on the shelf.

This is a moment that happens twice a week. The system says two; the shelf says zero. Khalid walks to aisle four, location 4-C-3, with his barcode scanner and a slight tightness in his chest. The shelf has, in fact, two units. They are behind a misplaced box of standard Camry filters. Faisal had looked at the bin, seen the wrong-shape boxes, and assumed there were none.

Khalid pulls one and walks it to Bay 2. He does not lecture Faisal. He does, when he returns to the parts cage, open the SalisAuto inventory module and run a *"bin audit"* on aisle four. The bin audit shows him that two SKUs are misplaced (the misplaced standard-Camry filters and a Highlander filter that has wandered into the Avalon bin). He fixes them and writes a note in the inventory module's audit log: *"Aisle 4 cleaned 11:24. Standard Camry filters were on top of hybrid bin — moved back. Highlander filters moved from 4-B-2 to 4-D-1."* The audit log will surface this in next week's parts-cage review with Saud.

### 4.1 The Lesson Khalid Drilled Last Year

Eleven months ago Khalid spent two weekends with Saud and the technicians retraining the entire workshop on what he calls *"the trust loop."* The trust loop is the agreement that if the SalisAuto inventory ledger says a part exists in a location, the technician must look in that location with the barcode scanner before declaring a stockout. Before the trust loop, technicians would call the parts cage every time they did not see what they expected at first glance, and Khalid would lose forty minutes a day chasing phantom stockouts. After the trust loop, phantom stockouts dropped from about nine a week to one or two a week, and the relationship between the parts cage and the bay floor became measurably less tense.

He thinks about this every time the radio crackles.

## 5. 13:30 — Returns, Warranty Claims, and the Awkward Conversation

After the noon prayer and a quick lunch from the cafeteria, Khalid sits down with the returns batch. There are three items waiting.

The first is an alternator for a Nissan Patrol that the technician (Yusuf Al-Harbi) installed three weeks ago and that failed at 1,800 km. It is under the supplier's six-month warranty. Khalid opens the SalisAuto returns module, creates a warranty-claim record, links it to the original PO (six weeks old, from Al-Futtaim), attaches the technician's diagnostic notes and three photographs Yusuf took when he removed the failed unit, and submits the claim through Al-Futtaim's supplier portal. The system pre-fills nearly all the fields by pulling from the original PO and the linked job card. He spends, in total, four minutes on a returns submission that used to take him forty.

The second is a set of brake rotors for a Ford Explorer that the customer rejected — they wanted ceramic instead of metallic and the service advisor had not caught the preference on the intake form. This is not a supplier issue; it is an internal estimate-and-intake issue. Khalid creates a return-to-supplier record (because the rotors are unused and within the thirty-day exchange window) and processes a swap-PO with Al-Futtaim for the ceramic equivalent. The price differential — about 380 SAR — is logged against the original job card and surfaced for the service advisor's review. This is the awkward part. Ahmed, the service advisor, will see a *"recover-from-customer or write-off"* prompt on his dashboard tomorrow morning and will have to call the customer.

The third is more difficult. It is a Bosch fuel pump for a BMW that the customer is now disputing. The pump was installed eleven days ago. It works. The customer drove the car for five days, then noticed an unrelated engine warning light and decided the whole job had been done wrongly and wants a refund. The technician's diagnostic notes are thorough; the pre-installation photographs are clear; the post-installation test results are documented. Khalid does not process this as a return. He opens the customer-dispute module, attaches the evidence, escalates it to the workshop manager Saud, and adds a note for the customer-success function. This is not a parts return — it is a customer-relationship problem, and the SalisAuto system distinguishes between the two.

## 6. 15:30 — Negotiation Hour with the Tier-1 Suppliers

Khalid blocks 15:30 every Tuesday for his quarterly Tier-1 review call. Today's call is with Bandar Al-Anazi, the senior account manager at Al-Futtaim Auto Parts Riyadh. They have done these calls for three years. Khalid opens the SalisAuto **supplier-performance dashboard** before the call connects.

### 6.1 The Supplier-Performance Dashboard

The supplier-performance dashboard has, for Al-Futtaim, the following data over the past ninety days: 187 POs placed, 184 delivered (98.4% fill rate), 162 delivered on-time (87.7% — down from 93% the previous quarter), average price-per-SKU drift of +2.1% versus the same SKUs from Naghi, 23 returns processed (with an average return-credit turnaround of 11 days versus the SLA of 7), and three pricing disputes resolved (one in Khalid's favor, two in Al-Futtaim's). The dashboard also shows a small heat map of the categories where Al-Futtaim has lost share to other suppliers in the past quarter — brake components (down 12%), filters (flat), batteries (down 5%), and lubricants (flat).

Khalid opens the call by congratulating Bandar on the Eid holiday last week and asking after his family. They exchange ninety seconds of pleasantries. Then Khalid says: *"Bandar, I want to talk about three things. First, the on-time delivery rate has slipped to 87% this quarter, which is below our agreed 92%. Second, your brake-component pricing is 4% above Naghi's on the SKUs we both order. Third, the returns turnaround has slipped from 7 days to 11 days. I would like to understand what is happening and what we can fix."* He is reading from the dashboard. He is not improvising.

Bandar acknowledges the on-time slip — there was a logistics disruption at the Riyadh dry port — and offers a one-percent volume discount for the next quarter to compensate. Bandar pushes back on the brake-pricing comparison, asking which SKUs specifically; Khalid sends him the comparison report directly from the dashboard via WhatsApp during the call. Bandar promises to come back within forty-eight hours with a counter. The returns turnaround Bandar concedes immediately — *"yes, we lost one person from the returns desk, we are recruiting"* — and commits to resuming the 7-day SLA by the end of the month.

The call ends at 16:18. Khalid logs the action items in the supplier-relationship module. The system creates three tasks with due dates and assigns them to the Bandar contact record with reminders.

```
+--------------------------+--------------------------+
|  AL-FUTTAIM Q-REVIEW     |   AGREED ACTIONS         |
+--------------------------+--------------------------+
|  Fill rate    98.4%      |   1% volume discount     |
|  On-time      87.7%      |   commit to 92% by Aug   |
|  Price drift  +2.1%      |   review brake pricing   |
|  Returns SLA  11d (7d)   |   restore 7d by Jul-end  |
|  Returns count    23     |                          |
+--------------------------+--------------------------+
```

## 7. 17:00 — Reconciliation, Receiving, and the Close-Out

The afternoon's deliveries arrive in a cluster between 16:45 and 17:30. Khalid receives them on the loading dock with Mubarak Al-Otaibi, the parts-cage assistant who handles the physical receiving while Khalid handles the system. Each delivery is scanned at the dock: the supplier's invoice is photographed (which the SalisAuto receiving module OCRs and matches against the open PO), each box is opened, each SKU is scanned with the barcode reader, and quantities are confirmed.

Two of the day's eleven POs come in with discrepancies. The Naghi delivery is short two brake pad sets — they sent ten instead of twelve. The system flags this immediately and prompts Khalid to choose between accepting the short shipment and creating a back-order, or rejecting the delivery and asking for a redo. He accepts the short shipment, the system creates a back-order PO for the missing two units (set to arrive tomorrow morning), and Mubarak signs the delivery slip with the noted exception. The second discrepancy is on the Petromin oil delivery, which arrived with one case damaged. Khalid photographs the damage at the dock, the receiving module attaches the photos to a damage claim, and Petromin's accounts receivable is automatically notified.

By 17:50 receiving is complete. The inventory ledger now reflects the day's intake. Khalid runs the end-of-day reconciliation report. It compares the day's projected parts demand, the day's actual parts consumption (recorded job-card by job-card as technicians scanned parts to their work orders), the day's purchases, the day's returns, and the resulting end-of-day stock position. The report shows that the day's parts cost-of-goods came to 47,840 SAR, the day's parts revenue came to 71,210 SAR (a gross-margin of 32.8% on parts, which is one point above Khalid's target), and the end-of-day inventory value is 1,247,300 SAR (against an opening of 1,221,930, so net inventory grew by 25,370 SAR after the day's purchases and consumption).

He sends the report to Saud and Norah, closes the dashboard, drinks the last cold sip of his morning coffee, and walks out at 18:55. Mansour Al-Dosari texts him as he is unlocking his car: *"Same brake pad job tomorrow morning if you need them. I'll save you 12 units. Same price."* Khalid texts back a thumbs-up.

## 8. Common Stumbling Blocks

The purchase agent's day has six recurring stumbling blocks that Khalid has learned to navigate over four years on SalisAuto.

**Phantom stockouts.** The bay floor and the parts cage drift out of sync without the trust loop. SalisAuto's barcode-first scan discipline is the only durable fix. Without it, the day is consumed by radio calls.

**Supplier portal fragmentation.** Riyadh suppliers maintain three different ordering channels — web portal, WhatsApp, email — and pricing on each can differ. The SalisAuto multi-channel PO integration (with WhatsApp-to-PO OCR and supplier-portal APIs) collapses the fragmentation but only if Khalid keeps the supplier directory up to date.

**Return-credit aging.** Supplier credits silently age and erode. The dashboard's *"returns over 7 days without credit"* widget is the only reliable nag.

**Price drift between quarterly reviews.** Suppliers raise prices invisibly between negotiations. The price-history dashboard catches the drift, but only if Khalid runs the comparison report before each quarterly review.

**Internal mis-estimation.** Service advisors occasionally promise parts that are not in stock and not on order. The demand-projection widget catches this — but only at 07:30, not at the point of estimate. Khalid is pushing for the projection to become a real-time check at estimate creation.

**Warranty-claim photo discipline.** Technicians forget to photograph failed parts before disposing of them. Without photos, suppliers reject warranty claims. Khalid runs a monthly photo-discipline review at the standup.

## 9. Use Case Variants

**Variant A — Single-Branch Independent Workshop.** A solo parts manager at a single-bay workshop uses a stripped-down version of the dashboard: low-stock list, today's job-card demand, and a simplified supplier directory of six to ten suppliers. Quarterly reviews collapse into informal monthly check-ins by WhatsApp.

**Variant B — Multi-Branch Network Parts Manager.** A network parts manager overseeing parts cages at four branches sees an aggregated dashboard with branch-level breakdowns. Inter-branch transfer becomes a daily activity. The supplier directory is shared across branches; the supplier-performance dashboard includes branch-by-branch performance scores.

**Variant C — Body Shop Parts Specialist.** A body-shop parts specialist works to longer cycles (parts often arrive over three to five days from overseas), uses a different supplier mix (paint suppliers, panel suppliers, glass distributors), and integrates more tightly with insurance estimating systems. The returns module handles a different kind of dispute — color-match failures and panel-fit issues.

**Variant D — Fleet-Service Parts Manager.** A parts manager serving a fleet contract (taxi company, government fleet, courier service) plans against a known service schedule and pre-positions inventory. The demand projection becomes a thirty-day rolling forecast rather than a daily window. Negotiation power is higher; pricing is fixed by contract; the dashboard shows contract-cost compliance rather than spot-pricing.

**Variant E — Specialty European Parts Importer.** A specialty parts buyer who imports European parts directly (BMW, Mercedes, Audi from German distributors) runs longer lead times, deals with customs and SASO certification, and uses a different supplier-performance dashboard weighted toward landed-cost rather than spot-price.

## 10. Related Topics and Sources

**Related Topics**

- File 02 in this theme — Day in Life: Accountant Norah Al-Subaie, who reconciles Khalid's PO and receiving data into the general ledger every evening.
- File 03 — Ramadan Operating Journey, where Khalid's day compresses into eight hours and supplier cutoffs change.
- File 05 — Cybersecurity Incident, where the day Khalid arrives to find the supplier portal locked.
- `_TOPIC_FULL/06_inventory_and_procurement.md` — Underlying inventory and procurement model.
- `_TOPIC_FULL/14_user_workflows_and_scenarios.md` — Scenarios `P-01` through `P-12`.

**Sources**

- The SalisAuto purchasing and inventory module specifications.
- Supplier directory and supplier-performance dashboard documentation.
- WhatsApp-to-PO OCR integration runbook.
- Parts-cage operational playbook used by network parts managers.

**Audiences**

- Parts managers and purchase agents reading to validate their day against the platform.
- Workshop managers reading to understand the parts cage's rhythm and constraints.
- CSMs onboarding new purchase agents.
- Product managers evaluating the procurement module's coverage.
