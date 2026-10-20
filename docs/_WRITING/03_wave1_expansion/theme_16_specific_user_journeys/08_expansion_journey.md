# The Expansion Journey — Single-Garage to Two Branches

## Executive Summary

Norah Al-Subaie did not start at Dammam Eastern Auto with four branches. She started with one — the original workshop in Dammam that her father-in-law had opened in 2009 — and over five years grew it to four. This document is the journey of the most important transition in that growth: the move from one branch to two. It is the moment most owners describe later as *"the day everything I thought I knew about running my workshop stopped being true."* The single-branch operator runs on intuition; the two-branch operator runs on systems. The single-branch operator knows every customer by face; the two-branch operator has to design ways of knowing customers they will never meet. The single-branch operator's bottleneck is the bay; the two-branch operator's bottleneck is the handoff between bays at different locations. This document covers the six-month arc from the moment Norah signed the lease on the second location in Al-Khobar to the moment six months later when both branches were stable, profitable, and operating as a unified service network rather than two independent workshops with the same brand. The journey covers what changes in the platform configuration, what changes in workflows, what changes in the customer experience, what changes in the CSM relationship, and what specific platform features become loadbearing for the first time. It is the document sales sends to every prospect who says, *"I'm thinking about opening a second location."*

## Table of Contents

1. Month 0 — The Decision and the Lease
2. Month 1 — The Platform Configuration
3. Month 2 — Multi-Location Dashboard
4. Month 3 — Inter-Branch Workflows
5. Month 4 — The Soft Launch
6. Month 5 — Stabilization
7. Month 6 — The Unified Network
8. What Changes for the CSM Relationship
9. Use Case Variants
10. Related Topics and Sources

---

## 1. Month 0 — The Decision and the Lease

Norah's decision to open a second branch was eighteen months in the making. The original Dammam workshop had been at 96% bay utilization for six consecutive months. The platform's capacity-planning widget had been amber for two quarters running and had crossed into red on three separate weeks. Customers were occasionally being told to come back the following week — a friction Norah found professionally embarrassing. Her sister-in-law Khalida — who handles the finances — had been pointing at the cash position for a year and saying it was time.

The Al-Khobar opportunity arrived through a personal connection. A friend of Norah's father-in-law was retiring from his own auto-glass shop on Prince Faisal bin Fahd Road and wanted to sell the lease and the equipment to someone he trusted. Norah went to see the space on a Thursday afternoon. It was the right size — eight bays in a long bay with good natural light — and the right neighbourhood. She signed the lease on a Monday morning.

She called her CSM at SalisAuto — at that point a man named Hassan, the predecessor to the role Norah herself would later take when she joined the platform company — within the hour of signing. The call was brief. *"Hassan, I just signed a lease for a second branch in Al-Khobar. I need to know what the platform can do for me and what I have to figure out on my own. Can you come down on Wednesday?"* Hassan was at the workshop on Wednesday morning.

The six-month plan that emerged from that meeting had four phases: month one for the platform configuration, month two for the multi-location dashboard build, month three for the inter-branch workflows, and months four-through-six for soft launch, stabilization, and the unified-network operating model. Norah agreed to the plan with one modification: she wanted the first month to also include a deliberate hiring plan, because the Al-Khobar branch would need a branch manager, a service advisor, and three technicians before it could open. Hassan added it.

## 2. Month 1 — The Platform Configuration

The platform configuration for a second branch is mechanically simple. The complexity is in the choices, not the steps.

### 2.1 The Branch Hierarchy

On a Wednesday morning, Hassan and Norah sit down in her office in Dammam with the platform open. The Branch Management screen shows one entry: *Dammam Eastern Auto — Main*. Hassan walks Norah through the *Add Branch* wizard. Norah enters the new branch's name (*Dammam Eastern Auto — Al-Khobar*), address, phone, target opening date, branch-manager assignment (placeholder; she will hire one in the next three weeks), service-bay count (eight), and operating hours (which she sets identical to the Dammam branch).

The wizard then asks the questions that matter for multi-branch operation. *Will this branch share the customer database with the Dammam branch?* Yes. *Will this branch share the inventory database with the Dammam branch?* No — separate inventory, with inter-branch transfers enabled. *Will this branch share the service catalogue?* Yes, with the option for branch-specific pricing overrides. *Will this branch share the loyalty program?* Yes — a customer's loyalty points and tier apply across both branches. *Will this branch share the staff database?* Yes for HR purposes, but staff are by-default scoped to one branch with explicit cross-branch assignment as needed.

Each of these questions has a default answer that the platform's two-branch playbook recommends, and a flag indicating whether the choice is reversible. The customer-database choice is reversible (the branches can be split later); the loyalty-program choice is harder to reverse; the inventory choice is essentially irreversible once inter-branch transfers begin. Hassan explains each. Norah picks the recommended defaults.

The branch is created in the platform within forty minutes. Norah's role assignments expand: her *Operations Manager* role, which had been branch-scoped to Dammam, is now expanded to the new *Multi-Branch Operations* scope that the platform creates automatically when a second branch is added. Her dashboard view will, from this moment forward, show data from both branches by default with a branch-filter dropdown to scope down.

### 2.2 The Service Catalogue

The shared service catalogue requires a decision Norah had not anticipated. The Dammam catalogue has 142 services accumulated over five years. Some of them are highly specific (a *"Datsun 280Z carburettor rebuild — vintage specialist"* line that exists because one specific customer brings his 1978 Datsun in twice a year). Hassan asks: *"Do we copy all 142 to Al-Khobar, or do we curate?"*

Norah curates. She and Hassan spend ninety minutes going through the catalogue line by line. They keep 118 services for Al-Khobar, drop 24 that are highly specific or rarely used, and add 6 new ones the Al-Khobar manager (when hired) is expected to be the lead specialist on. The curation will save the Al-Khobar advisors from being presented with services that do not fit their bay.

### 2.3 The Inventory Setup

Inventory is the hardest piece. The Dammam inventory has roughly twelve hundred SKUs, with the dollar value distributed in the long-tail pattern typical of workshops: thirty SKUs account for forty percent of inventory value; the remaining twelve hundred account for the rest.

Hassan asks Norah how she wants to seed Al-Khobar. The options are: (a) copy the Dammam catalogue and stock the same SKUs in Al-Khobar, (b) seed Al-Khobar with a curated subset based on expected demand, or (c) start Al-Khobar with only the top-thirty SKUs and let the demand teach the inventory.

Norah picks (c). It is the option Hassan recommended; it is also the option her sister-in-law Khalida — who is in the meeting on speakerphone — strongly advocates for on cash-management grounds. Al-Khobar will open with a thin inventory and rely on inter-branch transfers and supplier orders for the long tail until its own demand pattern emerges. This decision will, six months later, prove to be one of the most important commercial decisions of the expansion.

## 3. Month 2 — Multi-Location Dashboard

Month two is the dashboard work. Norah is, by this point, the early-stage version of the power user she will fully become in file 04. She wants the multi-branch dashboard to be sophisticated.

Hassan and Norah spend three sessions across two weeks designing the dashboard. The final design has four levels: a *network* view that shows both branches in summary, a *branch* view that shows one branch in detail, a *compare* view that puts the two branches side by side, and a *handoff* view that shows in-flight inter-branch movements (customers, vehicles, parts, staff).

The *network* view is the home screen Norah will use every morning from month four onwards. It has six tiles: total active job cards across both branches, network-wide revenue today, network-wide customer-satisfaction trailing-seven-day, network-wide bay utilization, the day's exceptions (jobs slipping their estimates, parts shortages, customer escalations), and a *cross-branch heatmap* showing where the work is currently concentrated.

The *compare* view becomes Norah's strategic tool. It puts the two branches' KPIs side by side and lets her see, weekly, whether the new branch is converging on Dammam's operating norms or diverging. The most important compare metric, in Hassan's experience with two-branch transitions, is the *first-time-fix rate*. New branches typically have a lower first-time-fix rate for the first three months while the new technicians are still learning the local customer base and the local vehicle mix. Watching this metric closely is the early-warning signal for whether the new branch is on track.

## 4. Month 3 — Inter-Branch Workflows

Month three is the workflow work. The platform's multi-branch capabilities are mechanically rich but require deliberate workflow design to actually deliver value.

### 4.1 Customer Records

A customer who lives in Dammam and works in Khobar might, after the second branch opens, drop the car at Khobar in the morning and pick it up from Dammam in the evening. The platform's customer record is shared, so this is possible. But the workflow needs design.

Norah and Hassan design the **Cross-Branch Pickup** flow. When a customer requests a different pickup location at drop-off, the service advisor at the drop-off branch flags the job card as *cross-branch pickup* and selects the target branch. The platform's overnight courier — which is a small van that runs between branches at 19:00 daily — picks up the vehicle from the drop-off branch and delivers it to the pickup branch. The customer receives a tracking notification when the vehicle arrives at the pickup branch the next morning. The pickup branch's service advisor receives the inbound notification and slots the vehicle into the pickup queue.

The cost of the courier is amortized across the branches; it is not charged separately to the customer. Norah considered charging for it and decided against — the convenience is the network's competitive differentiation.

### 4.2 Inventory Transfers

The inter-branch inventory transfer flow is, mechanically, well-supported by the platform. The workflow design is the question of how often, on what cadence, and who triggers.

Norah designs a daily 14:00 transfer window. The same van that does the customer-vehicle courier in the evening also does the parts courier in the early afternoon. Each branch's parts agent submits transfer requests by 13:00; the van leaves at 14:00; the parts arrive at the receiving branch by 15:30. This cadence means that any inventory item that exists somewhere in the network is available everywhere in the network within a half-day. It is the network's second competitive differentiation.

The cost of inventory carry — the working capital tied up in stocked SKUs across two branches — drops materially under this design. Khalida is happy.

### 4.3 Staff Cross-Branch Assignment

A senior technician who is on staff at Dammam can be temporarily assigned to Al-Khobar for a specific job, a specific week, or a specific project. The platform's role-and-branch model handles this cleanly. The technician's primary branch remains Dammam (for HR purposes); their secondary branch becomes Al-Khobar (for operational purposes).

The cross-branch staff assignment is, in practice, the most important capacity-buffering tool the network has. When Al-Khobar gets unexpectedly busy in month four, Norah moves Faisal — Dammam's senior diagnostic tech — to Al-Khobar for three days. The platform handles the assignment; the technician's mobile app updates to show the Al-Khobar job queue; the productivity tracking is correctly attributed.

## 5. Month 4 — The Soft Launch

Al-Khobar opens on a Sunday in May. The opening is, deliberately, a soft launch. Norah does not advertise. The branch manager — a man named Tariq, hired in month two — has been spending time in Dammam for six weeks shadowing Norah and learning the operating model. The Al-Khobar bay opens with two scheduled appointments (both customers who are personal contacts of Norah's family, who agreed to be the inaugural test customers) and capacity for walk-ins.

The first day produces three job cards. The second day produces seven. The first week produces forty-one. By the end of the first month, the branch has had two hundred and eighteen job cards, which is roughly half of Dammam's volume — a healthy ratio for a new branch.

The first month also produces friction. Three problems emerge.

The first: Tariq the branch manager is, in Norah's assessment, slightly under-prepared for the strategic aspects of his role. He is excellent operationally but uncertain about pricing decisions, customer escalations, and inter-branch coordination. Norah spends two days a week in Al-Khobar for the first month, partly to support him and partly to model the decision-making she wants him to absorb. By the end of month four, his confidence is materially higher.

The second: the inventory thin-start strategy creates more parts requests than expected. Forty percent of the first month's job cards have at least one part that needs to be transferred from Dammam or ordered from a supplier. The 14:00 inter-branch transfer window handles most of them; the supplier orders are the issue. Norah accelerates the next-quarter inventory plan: by month six, Al-Khobar will have its top-eighty SKUs in stock locally rather than its top-thirty.

The third: the customer experience is uneven. The Dammam branch's service-advisor culture — built over five years of Norah's attention — is not yet present in Al-Khobar. The first month's customer-satisfaction scores at Al-Khobar are 4.3 out of 5; the Dammam baseline is 4.7. The gap is mostly explainable by new-team-effect but Norah does not want to wait for it to close on its own. She brings the Al-Khobar service advisor to Dammam for two days of shadowing Reem — Dammam's senior advisor. Reem's quiet, careful, customer-first style transfers. By month six, the Al-Khobar satisfaction score is 4.6.

## 6. Month 5 — Stabilization

Month five is the stabilization. The cadences set in month four become normal. The inter-branch transfer flow runs without intervention. Cross-branch customer pickups happen at a rate of about two per day. The Al-Khobar branch's bay utilization has climbed to 68%, which is healthy for a five-month-old branch.

Norah's morning routine has evolved. She opens the network view at 08:00, scans for exceptions, drops into the Al-Khobar dashboard once a day around 11:00 to make sure Tariq is okay, and spends Friday morning each week in person at Al-Khobar. The two-branch operating model has become a rhythm.

The platform's compare view shows the convergence pattern Hassan had predicted. Al-Khobar's first-time-fix rate climbed from 71% in month one to 83% in month five (Dammam is 89%). Average ticket size converged from 380 SAR in month one to 470 SAR in month five (Dammam is 510 SAR). Customer-satisfaction converged from 4.3 to 4.6 (Dammam is 4.7). The branch is on track.

## 7. Month 6 — The Unified Network

By month six, the two branches are operating as a unified network rather than as two independent workshops. The phrase Norah uses to describe this — in her own words to her board at the six-month review — is *"we are no longer two workshops. We are one network with two locations."*

The unification shows in three places.

First, in the customer experience. A customer who visits Al-Khobar for the first time, having previously been a Dammam customer, finds that the system already knows them, their vehicles, their service history, their preferences, and their loyalty status. The service advisor at Al-Khobar greets them by name. The customer's experience is one continuous relationship with *Dammam Eastern Auto* rather than two separate relationships with two workshops.

Second, in the operating model. The 14:00 inter-branch transfer is no longer special — it is infrastructure. The cross-branch courier for customer vehicles runs three evenings a week and is utilized to about 60% of capacity. The cross-branch staff assignment happens informally; technicians refer to *"working at Khobar today"* the way they might refer to working a different shift.

Third, in the financial reporting. The network P&L is a single document. Branch-level P&Ls exist but are sub-views, not standalone reports. The capital allocation conversations Norah has with Khalida are about *where in the network* to invest, not about *which workshop* to invest in.

The six-month review confirms that the expansion has worked. Network revenue is 78% higher than the single-branch baseline. Margins are slightly higher than the single-branch baseline because of the inventory and supplier-purchasing leverage. Customer satisfaction is preserved. The team has grown from twelve to twenty-five.

Norah begins to think, quietly, about a third branch.

## 8. What Changes for the CSM Relationship

The CSM relationship changes materially when a customer expands from one to two branches. The CSM playbook recognizes the change and provides for it.

The frequency of contact increases temporarily. During the six-month expansion window, Hassan was on the phone with Norah weekly; during steady state for a single-branch customer, the cadence had been monthly. The intensity of contact decreases in steady-state at two branches — the customer is more self-sufficient, more sophisticated, more demanding of the CSM's time only when something material is happening.

The conversations shift from operational to strategic. With a single-branch customer, the CSM's value is largely in helping the customer use the platform well. With a multi-branch customer, the CSM's value increasingly comes from network insights — what other multi-branch customers are doing, what patterns are succeeding, what the platform's roadmap looks like for multi-branch features.

The CSM also becomes a peer-introduction broker. Hassan introduced Norah to two other multi-branch customers in month seven for a quarterly peer-learning call. The call had no agenda; it was three garage operators talking honestly about what was working and what was hard. Norah found it more valuable than any single-vendor session.

## 9. Use Case Variants

**Variant A — Single Owner Adding A Branch In A Different City.** The Dammam-to-Khobar expansion is geographically close. A customer expanding from Riyadh to Jeddah faces a longer-distance inter-branch logistics problem. The courier flow becomes a daily air-freight arrangement for parts; vehicle transfer becomes rare. The platform handles this with a different default-courier configuration. The operating model is otherwise similar.

**Variant B — Franchise Expansion.** A customer expanding by signing a franchisee rather than opening a corporate-owned second branch uses the platform's white-label multi-tenant capabilities. The franchisee operates as a separate tenant under the parent's brand. The CSM relationship branches: the parent owner and the franchisee both become customer accounts with different needs.

**Variant C — Acquisition Of An Existing Workshop.** A customer who buys an existing workshop and folds it into their network has a different month-one challenge: data migration from the acquired workshop's existing systems (often paper or a competitor platform). The expansion timeline is similar but the configuration work is heavier.

**Variant D — Closing A Branch.** Occasionally a customer closes a branch — sometimes a strategic decision, sometimes a forced one. The platform's branch-decommissioning workflow handles this with deliberate steps: customer migration to the surviving branch, inventory liquidation or transfer, staff redeployment, and a six-month archival period before the branch is fully removed.

**Variant E — Multi-Country Expansion.** A customer opening a branch in a different country (UAE, Bahrain) faces an additional layer of localization: a different currency, a different VAT regime, a different language balance. The platform supports this through its multi-country localization layer. The CSM relationship typically expands to include a country-specialist CSM in the destination country.

## 10. Related Topics and Sources

**Related Topics**

- File 04 in this theme — Norah's day as a power user across all four branches.
- File 07 — The long-term customer journey of which expansion is a key milestone.
- `_TOPIC_FULL/19_white_label_multi_tenant.md` — Multi-tenant architecture.
- `theme_08_multi_country/` — Multi-country expansion.
- `_TOPIC_FULL/04_platform_architecture.md` — Branch-and-tenant model.

**Sources**

- The two-branch expansion playbook used by the CSM team.
- Interviews with three multi-branch customers across the SalisAuto base.
- The branch-decommissioning workflow specification.
- The inter-branch courier operating model documentation.

**Audiences**

- Customer-success managers handling expansion conversations.
- Sales engineers in conversations with prospects who are growing.
- Customers who are themselves considering expansion (sent by their CSM).
- Product and engineering teams reasoning about multi-branch feature priorities.
