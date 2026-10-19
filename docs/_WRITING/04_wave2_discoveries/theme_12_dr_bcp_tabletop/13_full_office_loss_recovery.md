# Full Office Loss Recovery Tabletop

## Executive Summary

The Riyadh headquarters becoming unavailable — fire, structural failure, civil-defense closure, regional power outage, or extended access denial — is a low-probability but high-impact scenario. The IT systems mostly run in cloud, so SaaS continuity is intact, but ~200 people depend on the office for desks, meeting rooms, network, parking, and the physical workshops adjacent to it. This playbook covers detection, immediate evacuation/accounting, remote-work activation, satellite-site failover, customer-facing service continuity (including in-person workshops), and rebuild planning over six months.

## Table of Contents

1. Scenario Profile and Probability
2. Pre-Loss Resilience Already In Place
3. The First Six Hours
4. Day 1-7: Remote Work Activation
5. Day 7-30: Satellite Sites and Workshop Continuation
6. Customer and Stakeholder Communication
7. Long-Tail: Rebuild, Relocation, Lessons
8. Use Cases, Sources, Audiences

## 1. Scenario Profile and Probability

We plan against five concurrent variants:

| Variant | Probability | Duration | Salvageable Assets |
|---|---|---|---|
| Fire (partial) | Low | 2-6 weeks | Some |
| Fire (total) | Very low | 6-12 months | Few |
| Civil defense closure | Low | Days to weeks | All |
| Power outage (extended) | Medium | Hours to days | All |
| Structural / flooding | Low | Weeks to months | Some |
| Civil unrest / access denied | Very low | Days to weeks | All |

For tabletop purposes we assume **scenario: major fire on Friday morning** with full evacuation, no casualties, building inaccessible for ~8 weeks, IT room intact, paper records partial loss.

## 2. Pre-Loss Resilience Already In Place

Resilience comes from architectural choices made well before the event:

- **Cloud-first SaaS stack**: Microsoft 365, SLIS-GMS, Oracle Fusion, Slack, GitHub, all accessible from anywhere with credentials.
- **Laptop-first endpoint fleet**: every staff member has a laptop they take home daily (mandatory policy).
- **Zero-Trust network**: no dependency on corporate VPN to corporate office; identity-based access.
- **Backup workshop in Jeddah and Dammam**: SLIS-GMS-managed sites that can absorb some Riyadh load.
- **WFH playbook tested quarterly**: every team runs one "office unreachable" exercise per quarter.
- **Civil defense compliance**: smoke detection, sprinklers, fire wardens, biannual drills.
- **Insurance**: property + business interruption + extra-expense coverage.
- **Vital records register**: lists critical paper documents, scan status, off-site copy.

```
+------- Resilience Pillars -------+
|                                  |
|  Architecture: SaaS + laptops    |
|  Geography: multi-city presence  |
|  People: WFH-trained             |
|  Documents: scanned + backed up  |
|  Insurance: BI + extra-expense   |
|  Comms: out-of-band channels     |
|                                  |
+----------------------------------+
```

## 3. The First Six Hours

```
T+0h    Fire alarm; floor wardens lead evacuation
T+0h10  Assembly point headcount; missing-person check
T+0h20  Civil defense arrives; site control transferred
T+0h30  CMT convenes (off-site or remote)
T+1h    Staff dismissal to safe locations
T+1h30  Status check on key systems (all cloud, ok)
T+2h    Communications to all staff (Slack + SMS)
T+3h    Customer-facing impact assessed (workshop bays)
T+4h    Civil defense initial damage estimate
T+5h    Decision: declare BCP activation
T+6h    Day-2 plan published; remote work confirmed
```

Critical decisions in the first six hours:

1. Confirm headcount; nobody left behind. **Always priority one.**
2. Activate out-of-band comms (WhatsApp + SMS + Slack backup workspace).
3. Decide whether to attempt re-entry for laptops/keys (almost always no).
4. Cancel today's customer appointments; reschedule.
5. Bank, IT, and legal notified.
6. Insurance carrier notified within policy window.

## 4. Day 1-7: Remote Work Activation

Most staff already have their laptops. Those who left them in the office (against policy) need replacements. We tap the loaner pool (see hardware infra theme #13) and emergency procurement.

```
+--- Day-1 Triage of Workforce ---+
|                                 |
|  Has laptop @ home: 78%         |
|  Needs loaner: 14%              |
|  Needs new device: 6%           |
|  Unavailable (caregiving etc): 2%
|                                 |
+---------------------------------+
```

Work patterns:

- All meetings: video / Teams. Open offices in homes; cameras-on culture relaxed.
- Engineering, finance, marketing, BD: full WFH from Day 1.
- Customer service phone lines: forwarded to mobile devices and Genesys cloud.
- Reception & switchboard: virtual receptionist + IVR with explanatory message.
- Cash handling: paused; customer collections via online only for the duration.

Daily 30-minute virtual all-hands at 09:30 for first two weeks, then weekly. This signals continuity and absorbs anxiety.

## 5. Day 7-30: Satellite Sites and Workshop Continuation

Office work is fine remote. **Physical workshops are not.** SalisAuto's value depends on hands-on vehicle service. The workshop continuity plan:

- **Riyadh second site**: small workshop in Al-Malqa already serves as overflow; capacity quadruples temporarily by extending hours to 06:00-23:00.
- **Jeddah and Dammam sites**: absorb Riyadh customers willing to relocate (rare for service; common for fleet pick-up/return).
- **Mobile workshop vans** (see theme #14 file 11): dispatched to customer sites at no surcharge for affected period.
- **Partner workshops**: pre-arranged backup agreements with two partner workshops in Riyadh activate.

```
+------- Workshop Continuity Tree -------+
|                                        |
|  Primary loss: HQ-adjacent workshop    |
|       |                                |
|       v                                |
|  Tier 1: Al-Malqa overflow site        |
|       |                                |
|       v                                |
|  Tier 2: Mobile workshop vans          |
|       |                                |
|       v                                |
|  Tier 3: Partner workshops             |
|       |                                |
|       v                                |
|  Tier 4: Customer relocation to other  |
|          cities (last resort)          |
|                                        |
+----------------------------------------+
```

Capacity math: Al-Malqa @ 4x = 60% of primary; mobile vans add 15%; partners add 20%. Total: ~95% of normal capacity within Day 7. We accept ~5% backlog and stretch SLA on non-urgent work.

## 6. Customer and Stakeholder Communication

Communications cadence:

```
Day 0   All customers: SMS + email — service may be impacted
Day 1   All customers: detailed update + booking changes
Day 2   Affected customers: personal call from CSM
Day 7   Update on workshop continuity; revised SLAs
Day 14  Progress on rebuild / re-entry / relocation
Day 30  New office / workshop plan announced
Weekly  Status email until full restoration
```

Investor and lender notice:

- **Day 1**: heads-up note on event.
- **Day 7**: BI claim status, financial impact estimate.
- **Day 30**: detailed update; covenant compliance discussed if applicable.

Press / public: holding statement Day 0, fuller statement Day 2 once facts are firm. No speculation on cause.

## 7. Long-Tail: Rebuild, Relocation, Lessons

Two architectural choices await:

**Choice A: Rebuild same site.** Pros: brand continuity, sunk costs. Cons: long downtime, repeats risk.

**Choice B: Relocate.** Pros: faster occupancy via lease, distributed risk going forward. Cons: brand disruption, moving costs.

Likely actual outcome: a hybrid — secure a temporary leased office within 2-4 weeks while planning the rebuild/relocate over 6-12 months.

Lessons-learned exercise:

- Where did WFH activation falter?
- Which customer types tolerated delay best/worst?
- Which suppliers needed clearer BCP commitments?
- Which paper records were not backed up?
- How well did Al-Malqa absorb load?

Updated BCP plan and a re-tabletop within 90 days post-restoration.

## Three Use Cases

**Use Case A: Major Fire (Above).** Played in the body of this doc. Result: ~95% capacity within Day 7, full restoration Day 60 at temp office, rebuild Day 270.

**Use Case B: Extended Power Outage.** Grid fault leaves district without power for 48 hours. UPS/generator (see hardware theme #1) keeps IT room alive; staff WFH; workshops idle 24 hours then resume.

**Use Case C: Civil Defense Closure for Adjacent Hazard.** A neighboring building's chemical leak causes a 5-day exclusion zone around HQ. Office inaccessible but undamaged. Pure WFH activation; workshop relocated to Al-Malqa for the period.

## Related Topics

- `theme_12_dr_bcp_tabletop/01_climate_disaster_planning.md`
- `theme_12_dr_bcp_tabletop/05_talent_business_continuity.md`
- `theme_13_hardware_infrastructure/13_loaner_device_pool_management.md`
- `theme_14_process_excellence/11_mobile_workshop_model.md`

## Sources

- ISO 22301 BCM standard
- KSA Civil Defense General Directorate guidelines
- FM Global property loss prevention data sheets
- Internal Riyadh HQ site survey 2025
- Property insurance policy + BI rider

## Audiences

- Facilities and BCM Manager (primary)
- ExCo and CMT
- HR (people care and WFH activation)
- Workshop operations leadership
- Customer Success and BD
