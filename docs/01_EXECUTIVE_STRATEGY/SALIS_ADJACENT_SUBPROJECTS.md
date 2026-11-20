# SALIS AUTO — Adjacent Sub-Projects Register

Businesses and products that work *around* SALIS, in the sense BimmerTech works
around BMW ownership: a focused, high-margin specialist operation that rides on
an existing platform, audience, and technical credibility.

## What makes a good SALIS sub-project

BimmerTech is a useful model because of *why* it works, not just what it sells.
It picked one brand, went deep on software and retrofits rather than mechanical
repair, sold globally from a narrow specialism, and built authority content that
made it the answer when an owner searched. Margins come from knowledge, not
labour hours.

So the filter for anything below is four questions:

1. **Does it reuse something SALIS already has?** The workshop, the technicians,
   the customer base, the data, or the software.
2. **Is the margin from knowledge rather than hours?** Knowledge scales; hours
   do not.
3. **Does it compound with the core?** Does it make the main workshop business
   stronger, or just busier?
4. **Can it survive on its own?** If it needs the core to subsidise it forever,
   it is a feature, not a sub-project.

Each entry below is scored on **Effort**, **Margin**, and **Strategic fit**
(does it compound), plus what it reuses.

---

## Group 1 — The BimmerTech analogues (specialist, knowledge-margin)

### 1. SALIS Coding & Retrofit — *the closest direct analogue*
**Effort: Medium · Margin: Very high · Fit: Strong**

ECU coding, feature activation, CarPlay/Android Auto retrofit, digital cluster
upgrades, camera and parking-sensor retrofits, performance software — focused on
two or three brands rather than all of them.

- **Reuses:** technicians, bays, diagnostic equipment, customer base.
- **Why it works in Saudi Arabia specifically:** the market is full of
  high-specification German and Japanese vehicles, many imported in lower trim
  levels with features physically present but disabled in software. Activating
  them is minutes of work and hundreds of riyals of value. There is also very
  little organised, trustworthy competition — the segment is dominated by
  informal operators with no warranty and no accountability.
- **Requires:** per-brand OEM data subscriptions (API catalogue, item 7), and
  real expertise. This is the one where "we are the professional, insured,
  guaranteed option" is the entire pitch.
- **Start with:** whichever brand your lead technician already knows best. Depth
  in one brand beats shallowness in six.

### 2. SALIS Performance & Tuning
**Effort: Medium · Margin: High · Fit: Moderate**

Stage 1/2 software, intakes, exhausts, suspension, brake upgrades.

- **Reuses:** bays, coding capability from item 1, the enthusiast audience.
- **Caution:** warranty and insurance implications, and it attracts a customer
  type that is price-sensitive and loud. Treat as a natural extension of item 1
  once that is established — not a starting point.

### 3. SALIS EV & Hybrid Service
**Effort: High · Margin: High · Fit: Strong, and increasingly urgent**

High-voltage battery diagnostics, module replacement, thermal system service,
hybrid transmission work. Lucid manufactures in Saudi Arabia; Tesla has entered
the market; Chinese EVs are arriving in volume.

- **Reuses:** the workshop premises and brand; needs new tooling and training.
- **Why to take seriously now:** the independent aftermarket has almost no HV
  capability, and the vehicle population is growing fast. The barrier is
  certification and safety equipment — which is exactly why early entry is
  defensible rather than quickly copied.
- **Requires:** HV safety certification, insulated tooling, isolated bay, and
  genuine training. Also the right play for **SALIS Academy** (item 12) to
  address, since nobody else is training for it.

### 4. SALIS Detailing, PPF & Protection
**Effort: Low · Margin: High · Fit: Moderate**

Paint protection film, ceramic coating, window tint, correction detailing.

- **Reuses:** premises, customer base, booking system.
- **Why it fits the Saudi market:** sun and heat make paint and interior
  protection a practical necessity, not a luxury. High ticket, fast turnaround,
  no parts supply chain.
- **Caution:** different skill set from mechanical work and competes for bay
  space. Works best as a separate bay with a separate team.

### 5. SALIS Classic & Restoration
**Effort: High · Margin: High but slow · Fit: Weak-to-moderate**

Restoration of classic Land Cruisers, Patrols, and older German cars.

- **Honest read:** emotionally appealing, operationally painful. Long projects
  tie up bays and cash, and scope creep is constant. Include it only as a
  deliberate brand-halo exercise with strict project accounting — never as a
  revenue plan.

---

## Group 2 — Data products (the highest-ceiling group)

### 6. SALIS Vehicle History — *the biggest opportunity here*
**Effort: High · Margin: Very high at scale · Fit: Very strong**

A Saudi vehicle service-history registry. Every job SALIS and its tenant
workshops complete writes a record keyed to a verified VIN. Buyers, sellers,
dealers, and insurers pay to read it.

- **Reuses:** the multi-tenant data SALIS already generates as a by-product.
- **Why this is the strategic prize:** Saudi Arabia has an enormous used-car
  market with very poor service-history transparency. "Carfax for Saudi Arabia"
  is a genuine gap. And critically, **SALIS does not need to buy this data — it
  creates it.** Every tenant workshop you sign makes the registry more valuable,
  which makes SALIS more valuable to the next workshop. That is a real network
  effect, and it is the only item on this list that has one.
- **Depends on:** Elm Yakeen (API catalogue, item 2) so records attach to a
  verified vehicle identity rather than a hand-typed plate. Without verified
  identity the registry is unreliable and therefore worthless.
- **Requires carefully:** tenant data-sharing consent in the DPA, PDPL
  compliance, and a clear value exchange for tenants (give them free history
  lookups in return for contributing). Do not quietly monetise tenant data —
  design the exchange openly from day one.
- **Sequencing:** this is a 2–3 year play that only works if you start recording
  in the right shape *now*. The cost of starting early is near zero. The cost of
  starting late is the data you did not capture.

### 7. SALIS Inspection / PPI (Pre-Purchase Inspection)
**Effort: Low · Margin: High · Fit: Very strong**

A standardised, photographed, timestamped multi-point inspection report sold to
used-car buyers.

- **Reuses:** bays, technicians, the vision QC model (API catalogue, item 24),
  the existing inspection checklist screens.
- **Why it is the best effort-to-value ratio on this entire list:** it needs
  almost no new capability. You already have inspection screens, photo capture,
  and technicians. It is a 60-to-90-minute job with a high ticket, no parts, and
  no comeback risk.
- **And it compounds twice:** every PPI feeds the vehicle history registry, and
  roughly a third of inspections surface faults the buyer then wants repaired —
  by you.
- **Do this early.** It is close to free to launch.

### 8. SALIS Diagnostics-as-a-Service
**Effort: Medium · Margin: High · Fit: Strong**

Remote expert diagnostic support sold to other workshops: they connect, send
codes and live data, your specialist interprets it.

- **Reuses:** the OBD bridge (API catalogue, item 21), the accumulated
  code-to-fix dataset, and your senior technicians' time in a leveraged way.
- **Why it works:** a small workshop cannot justify a master technician for every
  brand. Selling access to one, by the session, is pure knowledge margin — and
  it turns your best technician from a bottleneck into a product.
- **Depends on:** having a real code-to-repair dataset, which the OBD integration
  builds. Another reason to finish that integration.

---

## Group 3 — Channel and scale plays

### 9. SALIS Fleet
**Effort: Medium · Margin: Medium, but very high volume and sticky · Fit: Very strong**

Maintenance management for corporate, government, and rental fleets —
preventive scheduling, cost-per-kilometre reporting, downtime tracking.

- **Reuses:** essentially the core product, repackaged for a different buyer.
- **Why it is the most reliable revenue on this list:** fleet contracts are
  annual, predictable, and large. The buyer is a fleet manager who cares about
  cost-per-kilometre and vehicle availability — metrics your system can produce
  and a spreadsheet cannot.
- **Depends on:** telematics integration (API catalogue, item 23) so mileage
  arrives automatically. That is the mechanism that makes automated preventive
  scheduling possible across hundreds of vehicles.
- **Channel:** Etimad (accounts register, item 25) for government fleets.

### 10. SALIS Insurance Repair Network / TPA
**Effort: High · Margin: Medium · Fit: Strong**

Act as a managed network: SALIS software coordinates claims across many member
workshops, with standardised estimates and audit trails, selling that
consistency to insurers.

- **Reuses:** the multi-tenant architecture — this is arguably its highest-value
  application.
- **Why it is powerful:** insurers' core problem is inconsistent, unverifiable
  repair estimates across fragmented workshops. A network with one system, one
  estimating standard, and a photographic audit trail per claim is exactly what
  they want to buy.
- **Prerequisite:** Najm relationship and credibility first (accounts register,
  item 17). This is a later-stage play, but it is the one that could make SALIS
  strategically important rather than merely useful.

### 11. SALIS Parts Marketplace
**Effort: High · Margin: Low per transaction, high volume · Fit: Moderate**

A B2B exchange where tenant workshops and suppliers trade parts, including
surplus stock between garages.

- **Reuses:** the supplier portal, the parts master, the tenant network.
- **Honest read:** marketplaces are hard — chicken-and-egg liquidity, trust,
  returns, logistics. **But** SALIS has an unusual advantage: it already sees
  real demand signal (what parts are being requested, where, right now) and
  already has both sides as users. That is a far better starting position than a
  standalone marketplace.
- **Start narrow:** surplus/slow-moving stock between workshops in one city.
  Solve liquidity locally before going broad.

### 12. SALIS Academy
**Effort: Medium · Margin: Medium · Fit: Strong, mostly indirectly**

Technician training and certification — diagnostics, EV/HV safety, specific
brands, service-advisor skills.

- **Requires:** TVTC licensing (accounts register, item 32); HRDF support may
  fund Saudi trainees (item 31).
- **Why the indirect value is the real value:** the binding constraint on
  scaling any workshop business in Saudi Arabia is skilled technicians, and
  Saudization pressure makes it worse. An academy is a **recruitment pipeline
  disguised as a revenue line** — you train people, keep the best, and certify
  the rest into your franchise network.
- **Pairs with:** item 3 (EV/HV) where no training supply exists at all.

### 13. SALIS Franchise / White-label
**Effort: High · Margin: High · Fit: Very strong**

License the SALIS brand, system, processes, and supplier terms to independent
workshops.

- **Reuses:** literally everything — the software, the brand system in
  `app/public/assets`, the processes, the academy, the supplier agreements.
- **Why it is the end-state:** it is how a single workshop becomes a national
  presence without the capital of owning every site. And every franchisee feeds
  the vehicle history registry (item 6), which makes the network more valuable.
- **Prerequisite:** your own operation must be genuinely excellent and
  documented first. Franchising a process you have not perfected multiplies your
  problems rather than your revenue.

---

## Group 4 — Service extensions (operationally simpler, lower ceiling)

### 14. SALIS Mobile Service & Roadside
**Effort: Medium · Margin: Medium · Fit: Strong**

Vans for batteries, oil services, diagnostics, and minor repairs at the
customer's location.

- **Requires:** TGA licensing if transporting vehicles (accounts register,
  item 22).
- **Value:** convenience premium, and it captures jobs the customer would
  otherwise skip entirely. Also a strong fit with fleet contracts — service the
  fleet at the depot overnight instead of taking vehicles off the road.

### 15. SALIS Express — tyres, batteries, quick service
**Effort: Low · Margin: Medium · Fit: Strong**

A dedicated fast lane: oil, tyres, batteries, brakes, wipers. No appointment.

- **Why it matters more than it looks:** it is the top of the funnel. Quick
  service is how a customer meets you for the first time with low commitment,
  and how you then find the bigger work. It also smooths revenue between large,
  lumpy repair jobs.
- **Operationally:** keep it physically and financially separate from the main
  workshop, or it will cannibalise bay time and destroy your scheduling.

### 16. SALIS Warranty & Service Plans
**Effort: Medium · Margin: High · Fit: Strong**

Prepaid service packages and extended mechanical warranty products.

- **Why it is attractive:** deferred revenue, recurring relationship, and it
  locks the customer to your workshop for years. A prepaid service plan is the
  single best retention tool a workshop has.
- **Caution:** an extended *warranty* (as opposed to a prepaid service plan) is
  an insurance product and may require SAMA involvement or an insurer partner —
  see the accounts register, item 19. **Start with prepaid service plans, which
  are not insurance.** Get advice before selling anything that promises to cover
  unknown future failures.

### 17. SALIS Reconditioning (dealer & auction)
**Effort: Low · Margin: Medium · Fit: Moderate**

B2B reconditioning for used-car dealers — standardised cosmetic and mechanical
prep before resale.

- **Why:** predictable, high-volume, low-marketing B2B work that fills bays
  during retail troughs. And it pairs naturally with PPI (item 7) — you inspect
  for buyers and recondition for sellers.

### 18. SALIS Recycling & Waste Services
**Effort: Medium · Margin: Low–Medium · Fit: Moderate**

Collect and process waste oil, batteries, tyres, and catalytic converters —
yours and other workshops'.

- **Reuses:** the NCEC permit you already need (accounts register, item 9) and
  the compliance process you already built.
- **Why it is interesting:** you have to solve waste disposal anyway. Turning a
  mandatory cost centre into a service sold to other workshops — who also have to
  solve it and would rather not — is genuinely clever. Also a credible ESG story
  for enterprise and government tenders.

---

## Priority recommendation

If you pursue three things, pursue these:

| Priority | Sub-project | Reasoning |
|----------|-------------|-----------|
| **1** | **SALIS Inspection / PPI** (item 7) | Near-zero new capability, high margin, feeds both the repair funnel and the history registry. Launch in weeks, not quarters. |
| **2** | **SALIS Vehicle History** (item 6) | The only item with a genuine network effect and the highest long-term ceiling. Costs almost nothing to *start* recording correctly now; the data you fail to capture is gone forever. |
| **3** | **SALIS Coding & Retrofit** (item 1) | The true BimmerTech analogue. High margin from knowledge, little organised competition in Saudi Arabia, and it builds exactly the specialist brand authority that makes everything else easier to sell. |

**And one to decide on deliberately rather than drift into:** **SALIS Fleet**
(item 9) is the most reliable revenue on this list and reuses the core product
almost unchanged. If predictable recurring revenue matters more than margin
right now, it should displace item 3.

**The thread connecting the best items:** PPI generates history records, history
records make the registry valuable, the registry makes SALIS worth adopting,
every new tenant generates more records. Coding and retrofit builds the
specialist reputation that makes customers trust the inspection and workshops
trust the brand. These are not eighteen independent bets — three or four of them
reinforce each other, and the rest are optional.
