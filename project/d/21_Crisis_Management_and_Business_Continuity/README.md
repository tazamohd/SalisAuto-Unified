# 21_Crisis_Management_and_Business_Continuity — Index

This folder holds the SALIS AUTO resilience set: how the company keeps serving garages when something breaks, how it recovers the platform, how it talks to customers and regulators during a crisis, and how it rehearses all of the above. Readers are the executive team, the incident-response team, the CISO and CTO, the crisis communications lead, and auditors looking for ISO 22301 exercising evidence.

| File | What it covers |
|---|---|
| `01_business_continuity_plan.md` | Business Continuity Plan: critical services, recovery priorities, RTO/RPO targets, roles and activation criteria. |
| `02_disaster_recovery_strategy.md` | Disaster Recovery Strategy: backup and failover approach for the Postgres, Redis and Caddy production stack, region-loss and data-corruption recovery paths. |
| `03_crisis_communications_playbook.md` | Crisis Communications Playbook: spokesperson rules, holding statements, regulator notification clocks, customer and press templates. |
| `04_tabletop_exercise_library.md` | Tabletop Exercise Library: annual exercise programme, roles, scoring rubric, five core scenarios with inject schedules, rotation pool, facilitator certification and the post-exercise remediation loop. |

How the four documents fit together:

1. The BCP (01) says what must keep running and in what order.
2. The DR strategy (02) says how the platform is technically restored.
3. The comms playbook (03) says what is said, to whom, and by when.
4. The tabletop library (04) is how all three are tested before a real incident tests them for us.

See also:

- `../09_Security_Compliance_and_Governance/` — incident response, NCA-ECC and PDPL obligations referenced by the scenarios.
- `../08_Deployment_Maintenance_DevOps/` — runbooks and production stack details behind the DR strategy.
- `../22_Exit_Strategy_and_Succession_Planning/` — key-person loss, which the Q4 tabletop rehearses.
- `../13_Lessons_Learned_and_Project_Closure/` — post-incident learning format reused by exercise after-action reports.
