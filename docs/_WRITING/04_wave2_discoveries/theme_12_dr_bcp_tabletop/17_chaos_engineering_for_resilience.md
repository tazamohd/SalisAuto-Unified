# Chaos Engineering for Resilience — SalisAuto / SLIS-GMS

## Executive Summary
DR plans pass tabletops and fail real incidents. The gap is between documented procedure and operational reality — assumptions that don't hold, dependencies not recognized, runbooks that drift. Chaos engineering closes that gap by injecting controlled failures into production-like environments to verify that resilience actually works. Originated at Netflix and now industry-standard at major cloud-native organizations, chaos engineering is increasingly relevant to SalisAuto as our digital footprint grows and our cloud architecture serves customer-facing services. This document defines our chaos engineering approach: principles, hypothesis-driven experiments, game-day cadence, fault-injection tooling, blast-radius controls, and the integration with traditional BCM that makes chaos a complement, not a competitor, to existing resilience practice.

## Table of Contents
1. Principles and Scope
2. Game Days vs Continuous Chaos
3. Hypothesis-Driven Experiment Design
4. Tooling and Fault Injection Catalog
5. Blast Radius Controls and Safety
6. Integration with BCM and Lessons Loop
7. Three Use Cases
8. Related Topics, Sources, Audiences

## 1. Principles and Scope
Chaos engineering is the discipline of experimenting on a system to build confidence in its ability to withstand turbulent conditions in production. Core principles:

1. Build a hypothesis about steady-state behavior
2. Vary real-world events
3. Run experiments in production (or production-like)
4. Automate experiments to run continuously
5. Minimize blast radius

**SalisAuto's scope.**
- In-scope: customer-facing digital services (customer portal, mobile app), internal critical systems (ERP, CRM, workshop systems), cloud infrastructure (regions, AZs, network)
- Phased: start in staging, progress to controlled production experiments
- Out-of-scope (for now): physical operations (workshop floor systems where life-safety dependent), real money-movement paths

**Anti-myth.** Chaos engineering is not "break things in production for fun". It is hypothesis-driven, instrumented, gated, and reversible.

```
CHAOS ENGINEERING MATURITY

Stage 1: Manual game days in staging. Quarterly. Learn the practice.
Stage 2: Manual game days in production. Quarterly. Tight blast radius.
Stage 3: Automated chaos experiments in production. Continuous. Selected services.
Stage 4: Self-healing patterns informed by chaos data.

SalisAuto target:
   Stage 1 — within 3 months
   Stage 2 — within 9 months
   Stage 3 — within 18 months for tier-1 services
```

## 2. Game Days vs Continuous Chaos
**Game days.** Scheduled events where a team gathers to inject specific failures and observe the system's response. Typically 2-4 hours. Used to learn, validate hypotheses, and verify runbooks.

**Continuous chaos.** Automated, scheduled or random injections running unattended. Used to maintain resilience against drift.

SalisAuto's plan starts with game days and graduates selected services to continuous chaos once mature.

**Game day structure.**
- Pre-brief (15 min): hypothesis, abort criteria, observer roles
- Experiment (60-120 min): inject failure, observe, capture
- Recovery: restore steady state
- Debrief (45 min): what we learned, what changed, follow-ups

**Game day cadence.**
- Quarterly cross-functional game day (major scenario)
- Monthly team-level game day (per service team)
- Annual all-services game day (largest scope)

**Continuous chaos pattern.**
- Randomized AZ-level instance termination in staging (24/7)
- Latency injection on internal APIs (controlled rate)
- Dependency unavailability simulation (selected services)

## 3. Hypothesis-Driven Experiment Design
Each experiment is a hypothesis test, not a stunt.

**Experiment template.**
- Steady-state definition: what the metric looks like normally (e.g., 99.5% successful checkouts per minute)
- Hypothesis: when we inject X, the system will continue to meet steady-state
- Variable: the failure we inject (e.g., terminate one instance in service Y)
- Method: how we inject, how we measure
- Abort criteria: conditions under which we stop and revert
- Predicted outcome
- Actual outcome (recorded post-experiment)
- Learning

**Hypothesis examples.**
- "If we terminate one Order Service instance, customer-facing latency stays within p99 < 800ms."
- "If we add 500ms latency to the Payment Gateway API, checkout completion rate stays > 95%."
- "If we make the Identity Provider 50% slower for 5 minutes, the customer portal serves graceful degraded mode rather than blanket failures."
- "If we kill the primary cache, the backing database stays within 60% CPU."

**Negative results matter.** A hypothesis that fails surfaces real fragility. The point is to find issues in controlled conditions, not in incidents.

```
EXPERIMENT CARD

Hypothesis
Steady state metric
Variable
Method
Blast radius
Abort criteria
Predicted outcome
Actual outcome
Lessons + follow-ups
```

## 4. Tooling and Fault Injection Catalog
**Tooling.**
- Open source: Chaos Mesh, Litmus, Gremlin Free, AWS Fault Injection Service (FIS), Azure Chaos Studio
- Commercial: Gremlin (enterprise), ChaosIQ
- Custom scripts for specific dependencies

**Fault injection catalog.**

| Category | Examples |
|---|---|
| Compute | Terminate instance / pod / VM; CPU spike; memory pressure |
| Network | Latency, packet loss, blackhole, DNS failure |
| Storage | Disk full; volume detach; slow I/O |
| Dependency | API unavailable; API slow; API error rate |
| Region / AZ | AZ unavailability; cross-AZ network partition |
| Time | Clock skew; certificate expiry simulation |
| Identity | IdP slow; token revocation |
| Data | Backup restore drill; replication lag injection |

**Tier of risk.**
- Tier 1 (safe): staging only; broad participation
- Tier 2 (controlled): production with tight blast radius and clear abort
- Tier 3 (high-risk): production with executive approval, business hours, comms standby

**Pre-experiment checklist.**
- Steady-state baseline captured
- Observability sufficient to detect impact within seconds
- Abort path tested
- Communication plan in place
- On-call team aware
- Customer-facing impact possibility assessed and disclosed if any

## 5. Blast Radius Controls and Safety
Chaos engineering's reputation depends on never causing a real customer outage from a chaos experiment.

**Blast radius minimization techniques.**
- Start in staging
- Production experiments scoped to a single instance / pod / single user cohort
- Canary-style: 1% traffic affected
- Time-boxed (e.g., 15 minutes max)
- Auto-abort on customer-facing SLO breach
- Out-of-hours where possible for first runs

**Safety rules.**
1. Never on payment-processing flows without payment-team approval and rollback path
2. Never on customer-facing data integrity (no data corruption injection in production)
3. Never on safety-critical workshop systems
4. Always with on-call ready
5. Always with clear abort criteria pre-defined
6. Always with a written experiment plan reviewed by service owner

**Audit trail.** Every experiment logged with hypothesis, plan, outcome, learning. Reviewed quarterly for safety record.

**Stop conditions.**
- Customer-impact SLO breached
- Observability lost
- On-call team requests stop
- Real incident occurs (real comes first)

```
ABORT CRITERIA EXAMPLE

Experiment: Inject 500ms latency on Payment Gateway
Abort if:
  - p99 latency on /checkout > 1500ms for 60 seconds
  - Successful-checkout rate < 90% for 60 seconds
  - Any 5xx error rate > 2% on /checkout
  - On-call calls abort
  - Real incident anywhere in the platform
```

## 6. Integration with BCM and Lessons Loop
Chaos engineering is operationally distinct from BCM but feeds the same goal — verified resilience.

**Integration points.**
- Hypotheses derived from BIA dependency map
- Chaos experiments validate RTO assumptions
- Findings feed BCM risk register
- Major chaos lessons feed BCM scenario library
- BCM exercises can include chaos injects for added realism

**Lessons loop.**
1. Experiment finds a fragility (e.g., service does not degrade gracefully when dependency fails)
2. Engineering ticket created to fix (e.g., add circuit breaker)
3. Fix deployed and verified
4. Experiment re-run to confirm fix
5. Lesson documented in service runbook
6. Pattern (if generalizable) added to architecture standards

**Governance.** Chaos engineering practice owned by SRE / platform engineering, with quarterly summary to CISO and CTO. Annual chaos report to Risk Committee covers what was found and fixed.

```
LESSONS LOOP

Experiment → Finding → Fix → Re-test → Document → Architectural pattern
                                                          ↓
                                                  BCM risk register +
                                                  Service runbook +
                                                  Future hypothesis backlog
```

## 7. Three Use Cases

**Use Case 1: First Game Day — Staging.**
SRE team runs first game day in staging: terminate one Order Service instance during simulated load. Hypothesis: customer-facing impact under 30 seconds. Actual: 90 seconds — health-check tuning had drifted. Fix deployed; re-test confirms. Team builds confidence in the practice.

**Use Case 2: Production AZ-Loss Experiment.**
After 6 months of game days, SRE runs first production AZ-loss experiment during low-traffic window with comms standby. Hypothesis: no customer impact, automatic failover within 60 seconds. Actual: 45 seconds, no customer impact. Validated investment in multi-AZ architecture; reported to ExCo as concrete evidence of resilience.

**Use Case 3: Continuous Chaos in Staging.**
Tier-1 services in staging run continuous random instance termination. After 3 months: caught 4 latent issues (poor restart behavior, missing readiness probes, stuck connection pools) that would have surfaced as production incidents. Estimated incident-cost-avoided: 2-3 incidents per quarter.

## Related Topics
- Theme 12 — DR / BCP playbooks (cloud region, data corruption, vendor failure)
- Theme 12 — Game day exercises and crisis simulation
- Theme 11 — Resilience controls (ISO 22301)
- Engineering — SRE practice, observability

## Sources
- Netflix Tech Blog — Chaos Engineering Principles
- AWS Well-Architected Reliability Pillar
- Google SRE Book — Chapter on Testing for Reliability
- O'Reilly Chaos Engineering (Rosenthal et al)

## Audiences
- Primary: SRE / Platform Engineering, CISO, CTO
- Secondary: Service owners, BCM Lead
- Tertiary: ExCo (resilience evidence)
