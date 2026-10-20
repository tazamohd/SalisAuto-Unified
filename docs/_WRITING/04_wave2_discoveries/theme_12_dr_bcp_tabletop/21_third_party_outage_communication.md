# Third-Party Outage Communication — SalisAuto / SLIS-GMS

## Executive Summary

Third-party outages — cloud provider regional events, payment processor incidents, OEM data feed disruptions, telco outages — produce customer-visible degradation even when SalisAuto/SLIS-GMS systems are themselves healthy. How we communicate during these events directly affects customer trust, support volume, and brand. This playbook defines the third-party outage communication framework: detection-to-message timelines, channel matrix, status page operations, customer messaging templates, B2B-specific account communication, and the post-event communication closeout. Distinct from internal-outage comms (Doc 22) by external attribution, dependency on third-party information accuracy, and the trust dynamic of explaining problems we cannot directly fix.

## Table of Contents

1. Scope and Principles
2. Detection and Decision-to-Communicate
3. Channel Matrix
4. Status Page Operations
5. Customer Messaging Patterns
6. B2B Account Communication
7. Use Cases

## 1. Scope and Principles

Third-party outage communication covers events where a supplier service degradation affects SalisAuto-delivered service. Categories include:

- IaaS / cloud provider regional outages
- Payment processor outages
- ZATCA gateway outages
- OEM data feed outages
- Telco / SMS provider outages
- Identity / NAFATH outages
- Logistics partner system outages affecting fulfillment visibility

Communication principles:

1. **Acknowledge fast, accurate later.** A 15-minute "we are aware and investigating" beats a 90-minute fully-detailed update.
2. **Own the experience.** Customers are SalisAuto's customers; we communicate accountability for the experience even when the cause is a supplier.
3. **Be specific about impact, careful about cause.** Describe what users will see; describe causes only when verified.
4. **No supplier blame without confirmation.** Avoid naming suppliers as the cause without verified attribution and (where contracts apply) supplier consent.
5. **Update on cadence, not just on change.** Even "no new information" is information when published on schedule.
6. **Close cleanly.** Every event gets a closure communication and, for material events, a post-incident summary.

## 2. Detection and Decision-to-Communicate

Detection sources include monitoring, supplier status pages, supplier hotline, customer support volume signals, and social media indicators. Detection-to-decision flow:

```
   Detection signal
        |
        v
   +-----------+
   | Triage    |  -- Confirm reproducible impact
   +-----+-----+
         |
         v
   +-----------+
   | Classify  |  -- Severity 1-4; affected services
   +-----+-----+
         |
         v
   +-----------+
   | Decide    |  -- Comms threshold reached?
   +-----+-----+
         |
   yes-->| -- Activate comms playbook
   no -->| -- Continue monitoring
```

**Comms thresholds:**

| Severity | Threshold | First message SLA |
|---|---|---|
| Sev-1 | Service unavailable | 15 minutes |
| Sev-2 | Major function degraded | 30 minutes |
| Sev-3 | Limited function degraded | 60 minutes |
| Sev-4 | Background process delayed | Daily summary if persists |

Decision authority for comms activation rests with the on-call Incident Commander. For Sev-1, the comms lead is engaged within 10 minutes of declaration.

## 3. Channel Matrix

Channels are matched to audience, urgency, and content type:

| Channel | Audience | Latency | Use |
|---|---|---|---|
| Status page | All | 5 min update | Authoritative single source |
| In-app banner | Active users | 5 min | Direct user notification |
| SMS | Affected B2B users | 10 min | High-attention urgent |
| Email | All customers | 30 min | Detailed comms |
| Account managers | Key B2B accounts | 15 min | Personal, contextual |
| Social (X / LinkedIn) | Broad | 30 min | Brand-level acknowledgment |
| Support team brief | Internal | 5 min | Front-line preparation |
| Partner / OEM brief | Partners | 30 min | Coordination |

The status page is canonical: all other channels reference it. Conflicting information across channels is the single most damaging communication failure pattern; consistency is enforced through a single comms approver during active incidents.

## 4. Status Page Operations

The public status page is the foundation. Standards:

```
   Status Page Update Structure
   
   +----------------------------------------------+
   | [HEADLINE]  Identified | Investigating |     |
   |             Monitoring | Resolved       |    |
   +----------------------------------------------+
   | Affected components: [list]                  |
   | Impact: [what users will see]                |
   | Latest update: [timestamp] [content]         |
   | Next update: [time] or "On any change"       |
   +----------------------------------------------+
```

**Update cadence.** During active investigation: at minimum every 30 minutes during Sev-1, every 60 minutes during Sev-2. Update intervals can be longer when no new information is available, but a "no new information" update is still published on cadence.

**Language.** Plain language. Avoid jargon. Time-stamp in KSA time with second-line UTC. Use consistent terminology for components (matching the service catalogue).

**Subscription.** Status page allows email and SMS subscription per service. B2B account managers maintain awareness of which key contacts have subscribed.

**Historical record.** Resolved incidents remain available for 12 months. Post-incident summary added within 5 business days for any Sev-1 or Sev-2 incident.

## 5. Customer Messaging Patterns

Messages follow proven patterns:

**Initial acknowledgment.** "We are aware of an issue affecting [service]. Users may experience [specific impact]. We are investigating and will update by [time]."

**Update during investigation.** "We continue to investigate the issue affecting [service]. [What we know] [What we don't know yet] [What we're trying]. Next update by [time]."

**Confirmed third-party cause (verified).** "We have identified that the issue is related to a service we depend on. Their team is engaged. Our latest information indicates [as much as can be shared]. We will continue to update."

**Resolution.** "The issue has been resolved as of [time]. [Brief description of fix or recovery]. We are monitoring to confirm full restoration. We will publish a summary within 5 business days."

**Post-incident summary.** "Between [start] and [end], users of [service] experienced [impact]. The root cause was [verified explanation]. We have taken these actions to reduce recurrence: [list]. We are sorry for the disruption."

**Tone.** Calm, factual, accountable. Avoid minimizing language ("just a small issue") and avoid catastrophizing language ("major catastrophic outage"). State facts and impact.

```
   Message Anatomy
   
   +---------------------------------------------+
   | What is happening    -- the visible impact  |
   | Who is affected      -- which users/services|
   | What we know         -- current understanding|
   | What we're doing     -- next actions        |
   | When we'll update    -- next message time   |
   +---------------------------------------------+
```

## 6. B2B Account Communication

B2B customers — especially the top 50 accounts — require more personal communication. Account managers play the front-line role.

**Triggered alerts.** Account managers receive Sev-1/Sev-2 alerts simultaneously with incident declaration. They acknowledge the alert and confirm engagement with their accounts.

**Talking points pack.** Within 30 minutes of incident declaration, comms team publishes an internal Talking Points Pack covering: current understanding, impact framing, what we are doing, what we cannot say yet, FAQs likely to be raised. AMs use this as the basis for customer conversations.

**Personal outreach.** For Sev-1, AMs proactively contact their top accounts within 60 minutes. For Sev-2, within 2 hours. Outreach is logged to ensure no key account is missed.

**Service credits and remedies.** Material outages may trigger service credits per B2B contract. AMs proactively prepare for these conversations rather than waiting for customer demand.

**Post-event reconnect.** Within 5 business days of resolution, AMs reconnect with top affected accounts to share the post-incident summary, discuss any service credits, and gather feedback.

## 7. Use Cases

**Use Case A — Payment Processor Outage During Garage Peak Hours.** Payment processor regional issue affects card payments at garages. Detection at T+8 minutes (monitoring + customer support volume). Status page first update T+14 minutes. SMS to active B2B garage admins T+22 minutes with offline workaround instructions. In-app banner T+18 minutes. Resolved T+96 minutes. Post-incident summary published T+3 business days. Account manager outreach to top 20 affected accounts within 4 hours. Service credit applied to 12 accounts per contract terms.

**Use Case B — OEM Data Feed Stale Without Outage Declaration.** OEM feed continues to serve responses but data is stale (cached, not refreshed). Detection via SalisAuto's data-freshness SLI at T+45 minutes after last successful refresh. Status page update at T+60 minutes ("Some vehicle data may not reflect most recent updates"). In-app "data freshness" indicator shown to users. Resolved when OEM feed refresh restored. Post-event summary not at Sev-1 level; included in monthly customer ops report instead.

**Use Case C — Cloud Provider Regional Event.** IaaS provider acknowledges regional event affecting multiple services. SalisAuto declares Sev-1 because primary workloads are in affected region (warm DR build still in progress at time of event). Status page within 12 minutes. SMS to top 100 B2B accounts within 30 minutes. Manual DR failover initiated; partial restoration within 90 minutes; full restoration with provider recovery at 4 hours. AM outreach to top 50 within 90 minutes. Post-incident summary references the warm-DR acceleration plan as customer-facing learning.

## Related Topics

- Theme 12 / Doc 22: Corporate Communications During Crisis
- Theme 12 / Doc 23: Aftermath Lessons Documentation
- Theme 10 / Doc 21: Business Continuity Risk
- Theme 10 / Doc 22: Supply Chain Risk Assessment

## Sources

- SalisAuto Incident Response Plan
- Status Page Operations Standard
- Customer Communication Style Guide
- B2B Master Service Agreement templates (service credit terms)

## Audiences

- Incident Commanders
- Comms Lead
- Customer Support Leadership
- B2B Account Managers
- Brand and PR
- CIO / CISO
- COO
