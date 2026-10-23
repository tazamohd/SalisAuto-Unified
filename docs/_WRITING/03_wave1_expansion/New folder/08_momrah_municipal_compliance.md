# MoMRAH — Municipal Compliance, Operating Licenses & Environmental Permits

**Regulatory authority:** Ministry of Municipal, Rural Affairs and Housing (MoMRAH); local municipalities (Amana of Riyadh, Jeddah, Dammam, etc., as the implementing arms); Civil Defense (fire and life safety); Ministry of Environment, Water and Agriculture and the National Center for Environmental Compliance (NCEC) for environmental permits
**Primary instruments:** Municipal Licensing Regulations (Balady portal); Civil Defense Regulations and fire-safety code; Environment Law (Royal Decree M/165 of 1441H, 2020) and its Implementing Regulations; Hazardous Waste Regulations; Workshop Classification standards
**Document audience:** Branch managers, operations leads, compliance officers, sales engineers in multi-branch enterprise conversations, facilities owners
**Related canonical topic:** `_TOPIC_FULL/09_saudi_localization_and_compliance.md`; `_TOPIC_FULL/23_operations_runbooks.md`

---

## Executive Summary

MoMRAH and the municipalities under it regulate the **physical place** at which a garage operates. The CR (Commercial Registration) issued by MoCI is necessary but not sufficient to operate; the municipal license (the Balady license) authorizes a specific activity at a specific address with specific facilities. For an automotive workshop, the municipal license is qualified by the **workshop classification** — light (passenger cars only), medium (light commercial vehicles), heavy (trucks, buses, equipment) — and by the **service scope** — mechanical, body and paint, tyres, batteries, oil change, AC, transmission, electrical, and so on. Each classification carries facility requirements (minimum bay size, ventilation, drainage, fire suppression), environmental requirements (waste-oil collection, paint-shop air handling, hazardous-materials storage, used-tyre disposal), and inspection regimes (civil defense for fire, NCEC for environmental). For SalisAuto, the implication is that the branch profile must track the license, the classification, the environmental permits, and the inspection calendar; alerts must surface expiries, scheduled inspections, and pending corrective actions; multi-branch chains need a portfolio view. This document maps the municipal-licensing regime, the workshop classification taxonomy, the environmental permit regime (with particular focus on waste oil and hazardous materials), and the inspection-compliance workflow within SalisAuto.

---

## Table of Contents

1. MoMRAH in Context and the Municipal-Regulatory Layer
2. The Municipal License — Components, Lifecycle, the Balady Portal
3. Workshop Classification: Light / Medium / Heavy and Service-Scope Layers
4. Civil Defense Approval and Fire-Safety Compliance
5. Environmental Permits and the Waste-Oil Lifecycle
6. Hazardous-Materials Handling and Documentation
7. Inspection Workflow and Compliance-Readiness Within SalisAuto
8. Multi-Branch Compliance Portfolio Management
9. Practical Use Cases
10. Related Topics & Cross-References
11. Sources & Further Reading
12. Audiences

---

## 1. MoMRAH in Context and the Municipal-Regulatory Layer

The Ministry of Municipal, Rural Affairs and Housing oversees the country's 17 regional municipalities (Amanas) and the smaller municipalities under them. Each municipality operates under MoMRAH-issued regulations but with local interpretation and inspectorate. The Balady portal is the digital channel for municipal licensing and inspections.

A garage encounters MoMRAH on:

- **Initial site selection.** Zoning rules determine whether automotive-services activity is permitted at a chosen address.
- **Building permit.** Workshop construction requires a building permit before commencement.
- **Operating license.** The Balady license authorizes the specific activity at the specific address.
- **Civil Defense certificate.** Fire-safety certification is co-required.
- **Environmental permit.** Hazardous-activity environmental permits — issued by the Ministry of Environment and the NCEC.
- **Periodic inspection.** Municipal inspections covering licensing, hygiene, fire safety, environmental compliance.

MoMRAH also operates the **Tasattur monitoring** in cooperation with MoCI (anti-concealment), monitoring whether the licensed operator is the actual operator.

## 2. The Municipal License — Components, Lifecycle, the Balady Portal

A Balady license carries:

- License number.
- Garage / commercial name.
- Address (parcel identifier, building number).
- Activity scope (e.g., "Vehicle maintenance — light vehicles — mechanical and electrical").
- Conditions of operation.
- Issue and expiry dates.
- Inspector remarks.

License lifecycle:

```
[ Application via Balady portal ]
        |
        v
[ Pre-licence inspection: facilities, civil defense, environmental ]
        |
        v
[ Conditions raised? ]
        |
        v
[ Conditions remediated ]
        |
        v
[ License issued ]
        |
        v
[ Operating period ]
        |
        v
[ Renewal cycle, periodic inspections ]
```

The license is typically issued for 1, 3, or 5 years; renewal is via the Balady portal. Non-renewal results in operational shutdown of the licensed activity at the address.

SalisAuto's branch profile schema:

```sql
CREATE TABLE branches (
  id                   SERIAL PRIMARY KEY,
  garage_id            INTEGER NOT NULL REFERENCES garages(id),
  name                 TEXT NOT NULL,
  address_line         TEXT NOT NULL,
  parcel_id            VARCHAR(32),
  building_number      VARCHAR(8),
  national_address_short VARCHAR(8),  -- short national-address code
  city                 VARCHAR(64) NOT NULL,
  region               VARCHAR(64) NOT NULL,
  balady_license_no    VARCHAR(32),
  balady_license_expiry DATE,
  workshop_classification VARCHAR(16),  -- LIGHT, MEDIUM, HEAVY
  service_scope        TEXT[],          -- enum array
  civil_defense_cert_no VARCHAR(32),
  civil_defense_expiry DATE,
  environmental_permit_no VARCHAR(32),
  environmental_permit_expiry DATE,
  ...
);
```

A nightly job surfaces expiry alerts at 60 / 30 / 14 / 7 / 1 day thresholds. Branch closure of the operational scope is blocked by the platform when a critical license is expired (work-order creation is denied with a Compliance Warning).

## 3. Workshop Classification: Light / Medium / Heavy and Service-Scope Layers

The municipal license is qualified by:

**Workshop class** — based on vehicle size handled:

| Class | Description | Typical scope |
|-------|-------------|---------------|
| Light | Passenger cars and small SUVs | Most retail garages |
| Medium | Light commercial vehicles, vans, pickup trucks | Mixed-use garages |
| Heavy | Trucks, buses, heavy equipment | Specialist commercial workshops |

**Service scope** — what work is licensed:

- Mechanical (engine, drivetrain, suspension, brakes).
- Electrical (wiring, lighting, electrical accessories).
- Body and paint (panel work, painting — additional environmental permit).
- Tyres and wheel alignment.
- Batteries and battery service.
- Lubrication and oil change.
- Air-conditioning (refrigerant handling — additional permit for HFC management).
- Transmission (often a sub-specialty).
- Diagnostic and computer reprogramming.
- Detailing and cleaning.

Each scope carries facility requirements. Body and paint, for example, requires a sealed paint booth with extraction and a hazardous-air-pollutant filter; the booth's exhaust must meet NCEC emissions standards. AC service requires a closed refrigerant-recovery system; venting refrigerant is prohibited under environmental law and Montreal-Protocol-derived rules.

SalisAuto matches the service-scope flags on the branch against the service items the technician attempts to bill. A line for paintwork at a branch without paint-shop scope is flagged at the point of creation; the supervisor must justify or reroute.

## 4. Civil Defense Approval and Fire-Safety Compliance

The Civil Defense (under the Ministry of Interior) certifies the workshop's compliance with the fire-safety code. The certificate covers:

- Fire-extinguisher provision and currency.
- Hydrant and sprinkler infrastructure (where required by area).
- Fire-alarm and detection systems.
- Emergency lighting.
- Evacuation routes.
- Storage of flammable materials.
- Worker training in fire response.

For automotive workshops, fire-load risk is elevated by stored fuels, lubricants, solvents, and welding operations. The certificate is renewed periodically (typically annually) and is a prerequisite for the municipal license renewal.

SalisAuto's branch profile carries the certificate number, expiry, and the next scheduled fire-equipment inspection date. The HR module's safety-training tracker links to the certificate — a lapse in worker fire training is a Civil Defense observation. Worker training records are exportable in the inspection-pack format.

## 5. Environmental Permits and the Waste-Oil Lifecycle

The Environment Law of 2020 and its implementing regulations established a modernized environmental-permit regime, with NCEC as the implementing authority. Categories of permits relevant to garages:

- **General Environmental Permit** for workshops with potential environmental impact.
- **Hazardous Waste Generator Registration** for any operation generating hazardous waste (almost all workshops).
- **Air Emissions Permit** for paint shops and other emitting operations.
- **Wastewater Discharge Permit** where greywater is generated.

**Waste oil lifecycle.** Used motor oil, transmission oil, hydraulic oil, and brake fluid are hazardous waste under Saudi regulations. The generator (the garage) is responsible for proper containment, transport, and disposal. The chain of custody:

```
[ Service bay drain ]
        |
        v
[ On-site oil tank (sealed, bunded, signed) ]
        |
        v
[ Licensed hazardous-waste hauler (manifested pickup) ]
        |
        v
[ Licensed waste-processor (record retained) ]
```

At each handover, a manifest is signed; the manifest records date, quantity, type, hauler ID, processor ID. Manifests are retained by the garage for a minimum 5 years. SalisAuto's waste-oil module:

- Records the on-site tank capacity and current level.
- Schedules the pickup based on threshold.
- Generates the manifest from the pickup event.
- Reconciles the manifested quantity against the tank-level delta.
- Surfaces discrepancies (unexplained tank changes — possible illegal dumping; missed pickups — possible overflow risk).

Other hazardous waste streams: oil filters (containing residual oil), absorbent rags, paint waste, solvent waste, used batteries (a distinct stream with separate handler), used tyres (handled by tyre-management programs under MoMRAH).

**Used tyres.** Tyres present a fire-and-mosquito risk if stockpiled. Disposal must be via a licensed processor; municipal collection programs exist in some cities. The SalisAuto tyre-disposal module mirrors the waste-oil pattern.

## 6. Hazardous-Materials Handling and Documentation

Beyond waste streams, in-use hazardous materials require documentation:

- **Material Safety Data Sheets (MSDS).** Maintained for every chemical product on premises (engine cleaners, solvents, paint, paint thinners, refrigerants, brake fluid). Sheets are in Arabic or with Arabic translation; accessible to workers.
- **Inventory and storage controls.** Stored quantities tracked; storage in compliant cabinets (flammables in metal cabinets; corrosives separately).
- **Worker training.** Documented training on safe handling; signed records.
- **Personal Protective Equipment (PPE).** Provided and use enforced; gloves, eye protection, respirators where required.
- **Spill kits.** Available and stocked.

SalisAuto's HSE (Health, Safety, Environment) module within Operations runbooks records each of these and surfaces them in the inspection pack. Lacking MSDS for an in-use chemical is a common inspector finding.

## 7. Inspection Workflow and Compliance-Readiness Within SalisAuto

Municipal, civil-defense, and environmental inspections may be scheduled or unannounced. The inspector typically requests:

- The current Balady license.
- The CR.
- The Civil Defense certificate.
- The environmental permit.
- The hazardous-waste manifests (recent).
- Worker safety-training records.
- MSDS for in-use chemicals.
- Fire-equipment service records.
- The complaint register, if any.

The SalisAuto Inspection Pack (a counterpart to the MoL Inspection Pack described in `02_nitaqat_saudization_compliance.md`) compiles each of these on a single click. The pack is generated in Arabic, structured to match the inspector's checklist, and updated to reflect the inspector's specific questions if known.

**Common findings and their remediation pathways:**

| Finding | Frequency | Remediation |
|---------|-----------|-------------|
| Expired fire extinguisher | Common | Replace; update certificate |
| Missing MSDS for one or more chemicals | Common | Request from supplier; file in HSE module |
| Waste-oil manifest gap | Occasional | Reconstruct from hauler records; submit explanation |
| Unauthorized paint booth use | Rare but serious | Cease until permit obtained; remedial action plan |
| Worker without safety training | Common | Schedule training; document completion |
| Storage of refrigerant outside licensed bays | Occasional | Relocate; document |

Each finding opens a Corrective Action in SalisAuto's CAPA workflow, with a deadline and an owner; the inspector's report can be uploaded; the CAPA closes on evidence of completion.

## 8. Multi-Branch Compliance Portfolio Management

For multi-branch chains, the compliance burden compounds. SalisAuto's portfolio dashboard:

- Lists every branch with the status of every license (license, civil defense, environmental).
- Surfaces aggregate expiry alerts.
- Identifies branches outside their licensed scope (workshop classification mismatch).
- Reports the calendar of upcoming inspections (where pre-announced).
- Tracks open CAPAs by branch and severity.
- Computes a portfolio "Compliance Health Score" — a single 0–100 metric.

The portfolio view is the operational tool for a chain compliance officer covering 5, 10, 50 branches. Without it, compliance is reactive; with it, compliance is calendar-driven and risk-prioritized.

## 9. Practical Use Cases

**Use Case 1 — A new branch opening.**

A garage chain opens its fifth branch in a new district of Riyadh. The branch wizard guides through the licensing steps: zoning check (via Balady portal lookup), CR amendment to add the branch (MoCI portal), municipal license application (Balady), civil-defense submission, environmental-permit application. The wizard estimates timeline (typically 90–180 days) and tracks each step. SalisAuto does not issue licenses — only manages the workflow — but it ensures nothing is missed.

**Use Case 2 — A paint-shop launch.**

The garage adds body-and-paint services at an existing branch. SalisAuto's branch-profile change wizard recognizes that body-and-paint requires (a) facility upgrade (paint booth), (b) additional Civil Defense scope (welding hazards), (c) air-emissions permit, (d) MSDS for paints and thinners, (e) worker training expansion. A pre-launch checklist is generated; each item must close before the service scope is enabled in the work-order system.

**Use Case 3 — Surprise environmental inspection.**

An NCEC inspector arrives unannounced. The branch manager opens the Inspection Pack on the tablet, presents the environmental permit, last three months of hazardous-waste manifests, MSDS index, worker training register. The inspector identifies one gap — a hauler's pickup manifest is missing for a date two months ago. The branch manager retrieves the hauler's portal record showing the pickup and obtains a re-issued manifest within 24 hours. A minor observation is recorded; no penalty.

**Use Case 4 — A waste-oil tank overflow.**

A sensor alert indicates the waste-oil tank is at 95% capacity. SalisAuto's waste-oil module had scheduled pickup three days ago; the hauler had cancelled. The branch manager is alerted by the dashboard, schedules an emergency pickup via an alternate hauler, and notifies the primary hauler of the missed appointment. The tank is drained before overflow; no environmental incident.

**Use Case 5 — Workshop classification mismatch.**

A branch is licensed for light-vehicle work only but begins servicing a fleet customer's medium-duty pickups. The work-order line for a 4-tonne pickup is flagged at creation. The branch manager has two options: refuse the work (recommended), or apply for license amendment (longer-term). The portfolio view surfaces a recommendation to amend the license at the highest-volume branch given the new customer; the chain proceeds with the amendment.

## 10. Related Topics & Cross-References

**Within this theme:**
- `00_theme_overview.md` — regulator map.
- `02_nitaqat_saudization_compliance.md` — HR module integration for worker-training records.
- `07_moci_consumer_protection.md` — CR consistency with municipal license.

**Canonical topic files:**
- `_TOPIC_FULL/23_operations_runbooks.md` — HSE runbooks.
- `_TOPIC_FULL/06_modules_catalogue.md` — branch and facility modules.
- `_TOPIC_FULL/09_saudi_localization_and_compliance.md` — overall compliance posture.

**Other themes:**
- Theme 11 (Audit & Compliance Playbooks) — CAPA workflow.
- Theme 14 (Process Excellence) — operational excellence in HSE.

**Sources in `_ORGANIZED/`:**
- `security_compliance/compliance_flows_and_guide.md` — municipal license section, environmental section.
- `operations/health_safety_environment.md` (if present).

## 11. Sources & Further Reading

- **Municipal Licensing Regulations** — MoMRAH publications.
- **Balady portal** documentation, balady.gov.sa.
- **Civil Defense Regulations** and fire-safety code.
- **Environment Law** — Royal Decree M/165 of 1441H (2020); Implementing Regulations.
- **National Center for Environmental Compliance (NCEC)** publications.
- **Hazardous Waste Regulations.**
- **Used Tyres Management Regulation.**
- **Air Emissions Standards** — NCEC.
- **Wastewater Discharge Standards** — NCEC.
- **Workshop Classification Standards** — SASO and municipal references.
- **Anti-Concealment Law** — for license-holder verification.
- SalisAuto internal: `23_operations_runbooks.md`, `09_saudi_localization_and_compliance.md`.

## 12. Audiences

- **Branch managers** managing municipal-license maintenance and inspection readiness.
- **Operations leads** at chains, owning the multi-branch compliance portfolio.
- **HSE managers** maintaining environmental and worker-safety compliance.
- **Compliance officers** preparing for inspections and managing CAPAs.
- **Facilities owners** evaluating site selection and license-feasibility.
- **Sales engineers** in enterprise multi-branch conversations.
- **External auditors** validating branch-level compliance posture.
- **Executive sponsors** at chains using the portfolio dashboard as a board-level metric.
