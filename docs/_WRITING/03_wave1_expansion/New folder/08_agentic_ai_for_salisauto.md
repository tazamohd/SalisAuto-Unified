# Agentic AI for SalisAuto

## Executive Summary

Agentic AI — where an LLM autonomously decides which tools to call, what data to fetch, and how to compose multi-step actions — is the natural next step beyond RAG and structured chatbots. For SalisAuto it unlocks workflows that previously required two or three human handoffs: a Service Advisor agent that drafts the entire customer interaction from inbound complaint to scheduled appointment to follow-up; an Inventory Ordering agent that forecasts shortages, drafts purchase orders, and routes them for approval; a Diagnostic Triage agent that integrates job-card history with OEM bulletins to propose a starting hypothesis. This document specifies how those agents are built at SalisAuto: the tool-use patterns (Anthropic's tool-use API as the primary interface, ReAct as the planning paradigm), the guardrails that prevent runaway loops and unauthorised actions, the testing harness that gates promotion, and the operating model for a category of system that, by design, takes consequential actions on the business's behalf.

## Table of Contents

1. Why Agentic, and Why Now
2. The SalisAuto Agent Inventory
3. Tool-Use Patterns and Architecture
4. Guardrails — Authorisation, Limits, Kill Switches
5. The Service Advisor Agent
6. The Inventory Ordering Agent
7. Testing, Eval, and Release
8. Roles and Workflow
9. Practical Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Agentic, and Why Now

The honest case for agentic systems at SalisAuto is not that they unlock new capabilities — most of what an agent does could be done by a deterministic workflow with an LLM at one step. It is that the long tail of edge cases in a workshop or parts counter does not fit a deterministic workflow. A service advisor handling a customer whose vehicle is out of warranty, whose preferred technician is on leave, whose previous job had an unresolved noise complaint, and whose new request involves a part that has been superseded twice cannot be served by a flowchart. The advisor improvises across a half-dozen systems. An agent that can do the same — call the warranty API, check the rota, search the prior job history, look up the part chain — and make a coherent recommendation is a force multiplier for the human advisor.

The reason "and why now" is that tool-use APIs (Anthropic, OpenAI) are mature enough to deploy production agents without writing the planner from scratch, and that monitoring tooling (LangSmith, internal traces) is mature enough to observe what the agent is doing in detail. Both were missing eighteen months ago. Now they are not.

SalisAuto's stance is conservative: agentic AI is rolled out only on workflows where (a) the actions the agent takes are reversible, or (b) every consequential action requires a human approval click. There are no agents that send money. There are no agents that publish to customers without a human in the loop. Every agent has a kill switch.

## 2. The SalisAuto Agent Inventory

Five agents are in the production roadmap.

```
Agent                              Status        Risk    Approval mode
-----                              ------        ----    -------------
Service Advisor Agent              prod (beta)   med     human-confirm on customer send
Inventory Ordering Agent           prod          med     human-approve PO above threshold
Diagnostic Triage Agent            prod          low     read-only, advisory output
Appointment Scheduling Agent       prod (beta)   low     auto on conflict-free; ask on conflict
Refund/Adjustment Agent            design only   high    deferred — manual only for now
```

The agents share infrastructure: the tool layer (defined below), the audit log, the kill-switch service, and the eval harness. They differ in toolsets, prompts, and authorisation policy.

## 3. Tool-Use Patterns and Architecture

### 3.1 Tool Surface

Every agent's capability set is expressed as a JSON-schema tool list. Tools are versioned, scoped per agent, and registered in a central tool catalogue. A tool definition includes:

- Name and human-readable description.
- Input JSON schema with descriptive `description` fields (the model reads these).
- Output JSON schema.
- Side-effect classification: read-only, write-with-approval, write-auto.
- Per-tenant authorisation policy: which roles can authorise the agent to call this tool on their tenant.
- Rate limit and cost ceiling per agent-session.

A representative slice from the Service Advisor agent's catalogue:

```
- search_customer_history     (read-only, no approval)
- search_parts_catalogue      (read-only, no approval)
- check_technician_rota       (read-only, no approval)
- check_warranty_status       (read-only, no approval)
- draft_appointment_proposal  (write-auto, advisory)
- send_customer_message       (write-with-approval, mandatory)
- escalate_to_human           (write-auto)
```

### 3.2 Planning Paradigm

SalisAuto agents use a ReAct-style loop: the model alternates between *reasoning* (a short thought trace) and *acting* (calling a tool). The loop is bounded — no agent can make more than 15 tool calls per session without a guardrail intervention. Empirically, well-scoped tasks resolve in 4-7 calls; anything past 10 is a red flag that the agent is wandering.

```
                    +--------+
                    |  Plan  |  <-- model produces a thought + tool choice
                    +---+----+
                        |
                        v
                    +--------+
                    | Act    |  <-- tool executes, returns observation
                    +---+----+
                        |
                        v
                +-------+--------+
                | Observation    |
                | + state        |
                +-------+--------+
                        |
        +---------------+----------------+
        |  Goal reached?                 |
        +--YES--> compose response       |
        |                                |
        +--NO--> loop (max 15)           |
        |                                |
        +--Loop budget exceeded -------> escalate to human
```

### 3.3 Memory

Each session has scratchpad memory (the full reasoning + action trace) and long-term memory (a per-customer profile and per-vehicle history retrieved at session start). Long-term memory is read-only to the agent; updates go through dedicated tools that route to the source of truth.

### 3.4 Inter-Agent Communication

Agents do not call each other directly. If the Service Advisor agent needs the Inventory agent's forecast, it queries a shared `inventory_forecast` tool whose backing implementation may be the Inventory agent's outputs. This isolation is a guardrail: each agent has its own audit log, its own kill switch, and its own approval policy.

## 4. Guardrails — Authorisation, Limits, Kill Switches

Guardrails are what make agentic systems safe enough to deploy. SalisAuto runs seven.

**1. Tool authorisation.** Every tool call carries the session's authenticated principal. The tool gateway rejects calls outside the principal's scope. The model cannot decide to escalate its own permissions.

**2. Tool cost budget.** Every session has a per-tool and total cost ceiling. Crossing the ceiling halts the session and escalates to a human.

**3. Loop limit.** A 15-call cap per session catches runaway loops. Trip the cap and the agent ends the session with a "I was unable to complete this; escalating to a human" reply, leaving the full trace for review.

**4. Action approval.** Every write-with-approval tool — sending a message to a customer, submitting a PO above the threshold, modifying a calendar entry — requires a click from an authorised human. The UI shows the agent's reasoning and proposed action; the human can edit and confirm or reject.

**5. Output content policy.** Outputs to customers pass through the same content-policy classifier that gates the chatbot. Off-brand or unsafe outputs are blocked before send.

**6. Kill switch.** A single config flip disables an agent platform-wide within ~30 seconds. The flip is owned by Head of AI and Head of Eng jointly; either can trigger it. After flip, the agent surface returns a polite "currently unavailable" message.

**7. Audit log.** Every session's full trace (prompts, tool calls, observations, responses) is written to an append-only log with seven-year retention. The log is queryable by audit and is the basis for incident post-mortems.

### 4.1 Guardrail Failure Matrix

| Guardrail | What it prevents | Failure mode if absent |
|---|---|---|
| Tool authorisation | Privilege escalation | agent calls tools it shouldn't have access to |
| Cost budget | Runaway spending | a confused agent burns thousands of dollars in API calls |
| Loop limit | Infinite recursion | session never resolves, ties up resources |
| Action approval | Unauthorised customer sends | embarrassing or commercially-binding messages ship without review |
| Content policy | Off-brand or harmful output | reputational damage |
| Kill switch | No emergency stop | a regression has no manual mitigation |
| Audit log | No forensics | can't reconstruct what happened in an incident |

## 5. The Service Advisor Agent

The Service Advisor agent is the flagship. It handles inbound customer requests — typically arriving by chat or scheduled callback — and produces a draft interaction that the human service advisor reviews and sends.

### 5.1 Workflow

1. **Intake.** A customer query arrives ("My Camry is making a noise when I brake"). The agent loads the customer profile and the vehicle history.
2. **Triage.** The agent consults the prior diagnostic notes for this VIN and the OEM bulletin index for matching symptoms. Output: a ranked list of likely causes.
3. **Parts probe.** For each likely cause, the agent queries the parts catalogue for required parts and current stock.
4. **Schedule probe.** The agent checks the technician rota for a master tech qualified on this brand and proposes the next available slot.
5. **Draft.** The agent composes a customer-facing reply: acknowledgement, proposed diagnosis path, parts implication, scheduling suggestion, expected cost range.
6. **Approval.** The draft surfaces in the advisor's queue. The advisor edits or confirms; on confirm, the message ships and the appointment is held.

### 5.2 Where the Agent Stops

The agent does not commit price. The agent does not promise warranty coverage. The agent does not modify a customer's record. Each of those is a deliberate stop point with a tool call to *propose* the action, not to take it.

### 5.3 Eval Results

On the Service Advisor eval set (320 historical interactions with master-tech-annotated "ideal" responses):

- End-to-end resolution within 7 tool calls: 84%
- Diagnosis correctness vs master-tech rating: 87%
- Draft acceptance rate (advisor confirms without major edits): 71%
- Catastrophic failure (would have caused customer harm if shipped): 0% in the last 8 weeks of beta

The 71% acceptance rate is the headline. It represents a four-to-five-minute saving per interaction, multiplied across thousands of weekly customer contacts.

## 6. The Inventory Ordering Agent

The Inventory Ordering agent is the other production-grade case. It runs on a fixed schedule (twice daily) and on event triggers (a tenant flags an out-of-stock customer order).

### 6.1 Workflow

1. **Scan.** The agent queries current stock per SKU per warehouse against forecasted demand (a separate demand-forecasting model whose output is a tool the agent calls).
2. **Shortfall list.** The agent assembles a shortfall list: SKUs whose projected stock-out date is within the next 21 days.
3. **Supplier optimisation.** For each shortfall SKU, the agent queries the supplier catalogue for best price-vs-lead-time, applying tenant preferences (some tenants prefer OEM, some prefer aftermarket equivalents).
4. **PO draft.** The agent drafts a PO per supplier, batching SKUs by supplier to hit minimum-order incentives where available.
5. **Approval.** POs above $1,500 require human approval; below that, the agent submits to the supplier's API and notifies the parts manager. The cumulative auto-approve ceiling per agent-run is $8,000; above that, every PO escalates regardless of individual size.

### 6.2 Guardrails Specific to This Agent

The supplier optimisation tool is sandboxed: it returns supplier quotes but cannot actually commit. The commit happens through `submit_po`, which checks approval and budget. The agent cannot order the same SKU twice in a session. The agent cannot order a SKU it has not first verified is in shortfall.

### 6.3 Operating Results

Across the 14 tenants live on the Inventory Ordering agent:

- Stock-out incidents reduced by 41% vs baseline.
- PO drafting time reduced from ~25 minutes per cycle to ~3 minutes (parts manager time on approval, not authoring).
- One material incident in beta where the agent over-ordered a slow-moving SKU; root-caused to a forecast tool bug; demand-forecast model was patched and a hard cap of 1.5× trailing 90-day average was added as a guardrail.

## 7. Testing, Eval, and Release

### 7.1 Test Harness

Each agent has a recorded-trace test harness. A library of past sessions (real, anonymised) is replayed against the agent in a sandbox. The harness:

- Replays the same intake and observations.
- Records the agent's tool calls and responses.
- Compares against the recorded "correct" sequence (annotated by a domain expert).
- Reports drift in tool choice, drift in number of calls, drift in final answer.

### 7.2 Release Gates

A new agent build cannot promote if:

- Resolution rate regresses more than 2pp.
- Tool-call count increases more than 15%.
- Any new safety-critical failure appears.
- Cost per session increases more than 10%.

### 7.3 Canary

New builds canary to one tenant for a week before broader rollout. The canary tenant is informed and consents.

## 8. Roles and Workflow

| Activity | R | A | C | I |
|---|---|---|---|---|
| Tool catalogue ownership | Platform Eng | Head of Eng | All agent teams | Exec |
| Agent prompt and design | AI/ML Specialist | Head of AI | Domain | Eng |
| Guardrail policy | Head of AI + Head of Eng | CTO | Legal | Exec |
| Kill switch ownership | Head of AI + Head of Eng | CTO | SRE | All |
| Eval harness | QA + MLE | Head of AI | All | — |
| Incident response | On-call MLE + SRE | Head of AI | Legal | Exec |
| Audit log review | Compliance | Head of AI | All | Exec |
| Per-agent release approval | Head of AI | CTO | Product | All |

## 9. Practical Use Cases

### Use Case 1 — Service Advisor Agent Handles an After-Hours Inbound

A customer messages the chatbot at 22:40 about brake noise. The Service Advisor agent picks it up, retrieves the vehicle history (the brakes were serviced six months ago), checks the relevant TSB index (a known caliper-pin issue exists for this model year), confirms parts in stock, finds a master-tech slot at 09:00 the next morning, drafts a reply, and parks it for the morning advisor to review. The advisor opens at 07:30, reads the trace, edits one sentence for tone, and sends. The customer's appointment is held. Total advisor time: 90 seconds. Without the agent, the morning advisor would have spent 8-10 minutes assembling the same context.

### Use Case 2 — Inventory Agent Catches an Imminent Stock-Out

The twice-daily run flags a brake-pad SKU as projected to stock out in 9 days for one tenant. The standard lead time from the preferred supplier is 12 days. The agent identifies an alternate supplier with a 5-day lead at a 6% premium, drafts the PO, surfaces it for approval. The parts manager approves; the PO ships. The stock-out is avoided. Without the agent, the standard fortnightly review cycle would have caught it three days too late.

### Use Case 3 — Guardrail Stops a Runaway

A new prompt revision on the Service Advisor agent inadvertently encourages it to "double-check" every diagnostic claim, causing recursive search calls. The 15-call loop limit trips. The session escalates to a human with the full trace. The on-call MLE reviews, reverts the prompt revision, and adds a regression test against this failure mode. Customer impact: one delayed reply. Without the guardrail: a runaway session that could have generated hundreds of dollars in API spend and a confused customer interaction.

## 10. Related Topics

- Document 02 (RAG for Staff Assistant) — RAG is the read-only foundation agents build on.
- Document 03 (AI Red Team Program) — adversarial tests of agents.
- Document 06 (Model Monitoring) — agent traces are first-class monitored objects.
- Document 07 (Hallucination Detection) — agents inherit the hallucination stack.
- Document 10 (AI-Human Handoff UX) — handoff UI is the agent's safety net.

## 11. Sources

- Anthropic tool-use API documentation.
- "ReAct: Synergizing Reasoning and Acting in Language Models" — Yao et al, 2022.
- LangSmith agent tracing reference.
- OWASP Top 10 for LLM Applications — agent-specific items.
- Internal: `tool_catalogue.yaml`, `agent_guardrails.md`, `service_advisor_eval_set.json`.

## 12. Audiences

- AI/ML Specialists — primary builders.
- Platform Engineers — tool surface and gateway.
- Heads of AI and Eng — governance and kill-switch ownership.
- Master Technicians and Service Advisors — design partners and reviewers.
- Compliance and Legal — audit log review and policy sign-off.
- SRE — agent traces and incident response.
- Customer Success — escalation queue UX.
