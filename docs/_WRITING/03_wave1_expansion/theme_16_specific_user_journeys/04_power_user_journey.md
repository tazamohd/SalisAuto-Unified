# The Power-User Journey — Norah Al-Subaie, Operations Manager

## Executive Summary

Norah Al-Subaie is thirty-six years old, the operations manager at Dammam Eastern Auto, an MBA from KAUST, the daughter of a Saudi Aramco engineer and the mother of three, and the kind of platform user who makes the product team feel both proud and slightly embarrassed — proud because she is using SalisAuto in ways the designers intended, embarrassed because she is using it in ways the designers did not intend and is faster at it than the designers themselves. This document is a four-hour cross-section of her morning at Dammam Eastern's head office on Prince Faisal bin Fahd Road in Al-Khobar, eight in the morning until noon, and it shows what mastery of the platform looks like. The journey walks through her custom dashboards (she has built seven for herself, four for her direct reports, and twenty-three for the workshop managers across the four branches), her keyboard-shortcut fluency, her batch-operation patterns, her use of the API (she writes small Python scripts for the analytics that the built-in reports do not yet cover), her cross-branch comparison rhythm, and the small power-user secrets she has accumulated over fourteen months of daily use. It is the document the team should send to every prospect who is currently using a competitor and is asking the question, *"What does six months in look like, when I really know this tool?"* The answer is Norah.

## Table of Contents

1. 08:00 — The Pre-Bay Briefing
2. 08:30 — Custom Dashboards
3. 09:15 — Keyboard-Shortcut Fluency
4. 10:00 — Batch Operations
5. 10:45 — The API and Small Scripts
6. 11:15 — Cross-Branch Comparison
7. 11:45 — Power-User Secrets
8. Use Case Variants
9. Related Topics and Sources

---

## 1. 08:00 — The Pre-Bay Briefing

Dammam Eastern Auto's head office occupies the third floor of a glass building on Prince Faisal bin Fahd Road in Al-Khobar. Norah's office faces north toward the Arabian Gulf. Her desk has three monitors arranged in a slight arc: the left monitor is permanently fixed on the operations dashboard for all four branches, the centre monitor is her working surface, and the right monitor holds her email and chat. A wireless mechanical keyboard sits in front of the centre monitor. A second keyboard — a smaller one — sits in front of the left monitor, dedicated to the dashboard.

She arrives at 08:00. The bays in the Dammam branch and the Khobar branch open at 08:00; the Dhahran and Jubail branches open at 08:30. By the time she has unwrapped her own coffee, three of the four branches have already had at least one customer interaction. The left monitor is alive with movement: job cards appearing, status transitions, payment ticks, customer-arrival pings. The dashboard is her field of view.

She does not, for the first six minutes, touch the keyboard. She watches. This is the part of the morning Norah considers most important and the part she has not been able to explain to anyone who has not done her job: she is reading the dashboard the way an experienced doctor reads a patient. The rhythm of the morning, the proportion of bays loading, the cadence of estimate-to-approval times, the colour distribution of the customer-satisfaction widget — all of it tells her, before any individual data point, whether today is going to need her attention or not.

Today's reading: Khobar is fast. Dammam is slightly slow on estimate-to-approval — three estimates from this morning are still pending after twenty minutes, which usually means the service advisor (probably Walid, who tends toward chatty) is talking to customers instead of getting them to approve. Dhahran has not yet opened. Jubail is on time. Overall: a calm morning. She will be able to spend it on the strategic work she has scheduled.

## 2. 08:30 — Custom Dashboards

Norah has built a small empire of custom dashboards inside SalisAuto. The platform's Dashboard Builder — a tile-based, drag-and-drop interface that the product team rolled out six months ago at her request, after she had spent four months pestering them — lets her compose any view she wants from any data source the platform exposes.

### 2.1 Her Personal Dashboards

She has seven personal dashboards. They appear in her sidebar as her own custom navigation tree.

| Dashboard | Purpose | Refresh |
|---|---|---|
| Morning Read | The 08:00 view of all four branches | 30 seconds |
| Friday Brief | The weekly summary she sends to the owner | Manual |
| Technician Compare | All technicians ranked across branches | 5 minutes |
| Customer Pulse | Live satisfaction across branches | 15 seconds |
| Parts Risk | SKUs trending toward stockout | 1 hour |
| Cash Flow | AR, AP, deposits, cash drawer | 5 minutes |
| Variance Watch | Anything 2σ from its 90-day mean | 30 seconds |

The Variance Watch dashboard is her most expensive piece of work. It took her three weeks to build, two of which were spent learning the platform's metric-definition layer well enough to know which metrics had stable enough distributions to flag at two standard deviations. The dashboard now has nineteen tiles, each watching a specific metric — average estimate-to-approval time, average job-card cycle time, customer satisfaction, parts-margin-per-job, technician productivity ratio — and each turning yellow at 1.5σ and red at 2σ from the trailing 90-day mean. On a normal morning, two or three tiles are yellow. Red is rare. When red appears, she investigates.

Today, one tile is yellow: the Dammam parts-margin-per-job is running 1.8σ below normal for the week. She makes a note. She will pull the underlying data later in the morning.

### 2.2 Dashboards She Has Built For Others

She has built dashboards for her direct reports — the four branch managers — and for the workshop managers under them. The branch-manager dashboards are intentionally simpler than her own: each shows that branch's morning view, its top three watch metrics, and a small *"what Norah noticed"* tile that she updates from her side when she sees something worth flagging.

The workshop-manager dashboards are simpler still. Each shows the bay loading, the queue depth, and the top three jobs that are at risk of slipping their estimated completion time. The workshop managers do not have edit access to their own dashboards — Norah has them on a *"governed dashboard"* permission level that means she can update the tiles centrally and the changes propagate. This is a power-user pattern the product team had not specifically designed for but had not blocked; Norah figured it out and ran with it.

## 3. 09:15 — Keyboard-Shortcut Fluency

At 09:15, Norah moves into her working hour. The first task: respond to the Dammam parts-margin variance.

What this would look like for a new user: open Dammam dashboard, drill into the Parts module, filter by date, export to Excel, pivot, analyze.

What it looks like for Norah: she presses **Ctrl-K** to open the platform's command palette, types *"dammam parts margin 14d"*, presses Enter. The palette interprets this as a saved query — Norah has, over months, created a small library of named queries that the command palette recognizes by keyword. The query runs. The result appears in a panel: parts-margin-per-job by SKU category for the Dammam branch over the past fourteen days. Total time elapsed: nine seconds.

The result shows that the margin compression is concentrated in two SKU categories — wiper blades and brake-rotor consumables — and is driven entirely by a single supplier's price increase that has not been passed through to the customer-facing service-catalogue prices. She drills down with another keyboard shortcut (**G** for "go to," then *"sup"* for supplier, then Enter, which takes her to the supplier-management screen) and confirms: the supplier, Khaleej Parts, raised wholesale prices on 4 March, and the Dammam branch's service-catalogue updates have not yet absorbed the change. The other three branches have already updated; Dammam has lagged.

She fires a message in the team chat to the Dammam branch manager: *"Walid — wiper and brake-rotor SKUs need 6% catalogue update to absorb Khaleej Parts increase from March 4. The other three branches are already aligned. Can you do today?"* Walid responds within four minutes: *"On it. Will push by 11."*

The keyboard-shortcut layer is, in Norah's experience, the single biggest productivity multiplier the platform offers to a power user. She estimates she uses roughly two hundred shortcuts a day. The ones she uses most:

- **Ctrl-K** — command palette
- **G then [letter]** — go-to navigation
- **Ctrl-Shift-F** — global find across all records
- **Ctrl-Shift-N** — new (context-aware: new job card if in job-card view, new customer if in customer view, etc.)
- **Ctrl-Enter** — save and close
- **Alt-1 through Alt-7** — switch between her seven personal dashboards
- **/** — slash-command in any text field for templates and AI-assisted text generation
- **Esc Esc** — close any modal and return to dashboard

The shortcuts are documented but not aggressively surfaced. New users mostly do not know them. Power users like Norah live inside them.

## 4. 10:00 — Batch Operations

Mid-morning, Norah turns to a batch task that has been on her calendar for the week: a re-pricing of the inspection-service catalogue across all four branches.

The platform's batch-operation surface — accessible by selecting multiple records in any list view and pressing **B** — supports a small but powerful set of bulk actions: bulk update of fields, bulk re-categorization, bulk price adjustment by percentage or fixed amount, bulk inactivation, bulk export. Norah uses it constantly.

The re-pricing exercise has thirty-seven services across the four branches — the four branches each have their own service catalogues with shared core but local variations. She filters the service-catalogue view to *category = inspection*, multi-selects the thirty-seven affected services across all four branches, presses **B**, selects *Adjust Price by Percentage*, enters *+4%*, and submits. The platform asks for confirmation, shows a preview of the changes, asks for an audit-log comment (she types *"Annual inspection-services repricing — Q2 2026"*), and applies. The change is logged, propagated, and live within ten seconds.

She also batch-updates the appointment-reminder templates across all four branches to reflect new wording the marketing team agreed last week. She finds the templates via **Ctrl-K → "appointment reminder templates"**, multi-selects all four (one per branch), presses **B**, selects *Replace Template Text*, pastes the new wording, and submits. Done in forty-three seconds.

A new user would have done these tasks one record at a time, branch by branch, and would have spent forty-five minutes on what Norah just did in three.

## 5. 10:45 — The API and Small Scripts

The platform's built-in reporting is, in Norah's view, ninety percent of what she needs. The remaining ten percent is what makes her job interesting. For that ten percent, she writes small Python scripts that hit the platform's REST API.

Her scripts live in a small private Git repository she set up herself. There are forty-three scripts in there. Most are short — under fifty lines. They do things like:

- *Cross-branch technician-productivity quartile analysis* — pulls technician-time data from all four branches, normalizes by job-complexity weight, ranks technicians into quartiles, exports to her weekly slide deck.
- *Customer churn early warning* — pulls customer-visit data, identifies customers whose visit intervals have exceeded 1.5× their personal historical mean, exports the list to a CSV she imports into the platform's bulk-SMS module to send re-engagement messages.
- *Parts-supplier price-drift detection* — runs nightly against the suppliers' API endpoints, compares to last-known prices, flags drift, posts a summary to her morning brief.

She set up the scripts using the platform's API tokens — she has a dedicated *"Norah analytics"* role with read-only access to the data she needs and audit logging on every call. The API documentation at `/api/v1/docs` is comprehensive enough that she has been able to write everything she needs from the docs alone, though she has on three occasions emailed the product team a question and got a same-day answer.

She runs one of her scripts now — the customer-churn one — pulls thirty-one customers across the four branches who are at-risk, batches them into the appropriate per-branch re-engagement queues, and triggers the SMS send. The whole flow takes under two minutes including the script's execution.

The product team has, over the past six months, absorbed several of Norah's scripts into the platform proper. The customer-churn-early-warning logic is now a built-in widget. The parts-supplier price-drift detection is being prototyped for a future release. Norah likes that her work has compounded into the product; she also likes that the product team treats her as a design partner.

## 6. 11:15 — Cross-Branch Comparison

The next thirty minutes are spent on cross-branch comparison work. Norah's role is, fundamentally, to keep the four branches converging — to identify where one branch has figured something out that the others should adopt, and where one branch is drifting in a way that needs correction.

She opens her Technician Compare dashboard. It shows every technician across the four branches ranked on a composite productivity-and-quality score. The score is her own metric, built from job-card completion time vs book time (productivity), rework rate (quality), customer-satisfaction-by-technician (experience), and parts-margin-per-job (commercial). The four are weighted 30/30/25/15.

The dashboard surfaces three observations this morning. First, the top technician at the Jubail branch — a man named Saleh Al-Otaibi — has improved his score by 11% over the past sixty days. This is a meaningful jump for a senior technician. She makes a note to call the Jubail branch manager and ask what is going on. Second, two of the four Khobar technicians are clustered just below the rework-rate threshold she has set; this is a developing concern she will watch for another two weeks before acting. Third, the Dhahran branch has no technician in the top quartile — a structural issue she has known about for a quarter and is in the middle of addressing via a transfer of one of the Khobar technicians.

She drills into Saleh's profile. The job-card history shows that he has been doing more diagnostic work and less routine-service work over the past quarter, which suggests the Jubail branch manager has been steering him toward higher-complexity jobs. She messages the Jubail manager: *"Saleh's trajectory is striking. Is this deliberate? If yes I want to discuss in our next call as a model for the other branches."*

The reply comes within ten minutes: *"Yes, deliberate. He took the advanced diagnostics course in February. I've been queuing the trickiest cases to him for two months. Happy to share the playbook."* Norah saves the exchange to her *cross-branch learning* notebook. This is the kind of insight that, six months from now, will become an internal playbook adopted by all four branches.

## 7. 11:45 — Power-User Secrets

The last fifteen minutes before lunch are when Norah does her own learning. She has, over fourteen months, accumulated a small list of platform behaviours that the documentation does not surface but that have outsized impact on her workflow. She maintains a private *"power-user notebook"* — a Notion page — where she jots them down.

A sampling of the entries:

- *"Use the `/` command in any text field for templates. The marketing team set up our templates last quarter. Most of the operations team does not know they exist."*
- *"Holding Shift while clicking the bay-load widget shows the underlying bay-by-bay breakdown without opening a separate page."*
- *"The platform's audit log supports a `who-saw-what` query — you can see which users opened a specific customer record in the past 30 days. Useful when investigating a leak suspicion (so far we have not had one, but the capability is there)."*
- *"You can chain go-to commands: `G j 4371` jumps directly to job card 4371. `G c +966501234567` jumps directly to the customer with that phone number."*
- *"The platform's `export-with-context` shortcut (Shift-E in any list view) exports the visible columns plus three contextual columns (created-by, last-updated-by, last-modified-at). The default Excel export omits these. Always Shift-E for anything that goes to compliance."*
- *"When the dashboard tile is showing a number that does not match what you expect, click it twice quickly — the second click opens the underlying query. The first click drills down; the second click shows the SQL-equivalent. This is undocumented and I assume it will eventually be removed, but for now it is the fastest way to debug a tile."*

The notebook is fourteen entries this week. She estimates she has about ninety entries total. She has been considering whether to share it with the other power users in the SalisAuto customer base — there is an active customer community in the platform's Discourse forum — and she will probably share it next quarter.

At 11:55, she closes her laptop. She walks to the small kitchen at the end of the corridor and pours another cup of coffee. The morning has, by any measure, been good. The Variance Watch dashboard has one tile resolved and zero new red. The branch managers are coordinated. Saleh's playbook is on its way to the other branches. The customer-churn re-engagement messages are queued. The Q2 inspection repricing is done. By the time she returns to her desk, her last batch-export script will have finished writing her Friday brief to the shared folder; she will spend the afternoon reading it, refining it, and turning it into the slide deck the owner expects in his inbox by 17:00 on Friday.

This is what mastery looks like.

## 8. Use Case Variants

**Variant A — A Workshop Manager Using Norah's Dashboards.** Walid, the Dammam branch manager, opens his governed dashboard at 08:00 every morning. He does not build dashboards himself; he consumes the ones Norah has built. His workflow is slower than Norah's by design — he is closer to the bay floor and uses the dashboards mostly to know where to walk next.

**Variant B — A Solo Garage Owner-Operator Discovering The Power Layer.** Khalid Al-Otaibi at Wasl Auto Care, six months into his use of SalisAuto, discovers the command palette and the keyboard shortcuts. He moves from a forty-minute morning routine to a fifteen-minute one in three weeks. He will never build twenty-three dashboards, but the shortcuts alone reshape his day.

**Variant C — A Power User Who Started As A Reluctant User.** A user can transit from reluctance to mastery; many do. The product's adoption-progression model tracks this. A user who started in the bottom decile of feature adoption can, with eighteen months of daily use and a curious disposition, reach the top quartile. The path is not unusual.

**Variant D — A Multi-Tenant Franchise Power User.** A franchise corporate director using SalisAuto's white-label multi-tenant features has Norah's level of fluency applied to a different surface — they are tuning brand-level configurations, propagating templates across thirty franchisees, and watching brand-level metrics rather than branch-level. The patterns are similar; the scope is larger.

**Variant E — A Power User Building Public Plugins.** A few of SalisAuto's most advanced customers have started publishing plugins to the platform's nascent plugin marketplace. The plugin SDK exposes a curated subset of the API and a UI extension surface. Norah has been considering whether to publish her customer-churn-early-warning script as a plugin; she will probably do it in Q3.

## 9. Related Topics and Sources

**Related Topics**

- File 05 in this theme — Reluctant User, the inverse archetype.
- File 08 — Expansion Journey, where Norah is the protagonist again.
- `_TOPIC_FULL/05_workflow_navigation_groups.md` — Dashboard Builder and navigation taxonomy.
- `_TOPIC_FULL/28_api_surface.md` — The REST API Norah's scripts use.
- `_TOPIC_FULL/18_reporting_and_bi.md` — Reporting layer.

**Sources**

- The Dashboard Builder specification and the command-palette feature documentation.
- The platform's API documentation at `/api/v1/docs`.
- Interviews with two real power users in the SalisAuto customer base (anonymized).

**Audiences**

- Sales engineers in late-funnel calls with sophisticated buyers.
- Product designers reasoning about the depth tier of the platform.
- Customer-success managers planning power-user enablement programs.
- The product team itself, for inspiration.
