# Service Bay and Technician Features

| | |
|---|---|
| **Audience** | Workshop supervisors, technicians, trainers, sales engineers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_garage_core_features.md`, `03_parts_and_inventory_features.md`, `../../../a/09_Expert_Training/02_power_user_techniques.md` |

## Summary

What the workshop floor gets: a live picture of every bay, work assigned by skill and load rather than by shouting, a phone-based working surface for technicians, diagnostics attached to the job, and quality control that catches the missed item before the customer does.

## The service bay dashboard

One screen showing every bay, what is in it, who is working on it, how long it has been there, and whether it is running past its estimate. For a supervisor this replaces walking the floor to find out. Colour and position carry state, so the picture reads at a glance from across the room.

| Signal | What it tells the supervisor |
|---|---|
| Bay occupied and on time | No action |
| Bay occupied and over estimate | Investigate before the customer calls |
| Bay free with work queued | Assignment gap |
| Job awaiting parts | Chase the counter, not the technician |
| Job awaiting quality control | Ready to close |

## Assignment

Work reaches a technician by one of three routes: manual assignment by the supervisor, smart assignment which matches skill and current load, or self-selection from a queue where the shop works that way. Smart assignment matters most in shops with mixed skill levels, where the wrong pairing costs hours.

Routing optimisation sequences mobile and collection work so a mobile technician is not crossing the city twice.

## The technician experience

Technicians work from a phone. The mobile surface covers the day's jobs, the job detail with the customer's complaint and the diagnosis, the time clock, parts lookup and request, documentation and guides, attendance, and profile. A desktop portal exists for shops where technicians work at a shared terminal.

| Action on the phone | Replaces |
|---|---|
| Clock on and off against a job | A paper time sheet reconciled at week end |
| Request a part from the job | Walking to the counter and queuing |
| Photograph intake and completion | Nothing, which is the point |
| Read the guide for the procedure | A manual in the office, or guessing |
| See the next job | Asking the supervisor |

Voice commands cover hands-free lookup and status updates, which matters when hands are not clean.

## Time and productivity

Clocking on and off against the job produces two things at once: accurate job costing and accurate payroll. Because both come from the same record, the shop stops reconciling them. Technician performance, utilisation, and leaderboards are built from the same data, which makes them credible to the technicians themselves.

The reference model attributes about SAR 8,000 a month of benefit in a five-bay shop to labour efficiency, a 20 percent gain, and this is where most of it comes from.

## Diagnostics

| Feature | What it gives |
|---|---|
| On-board diagnostics hub | Codes read and attached to the job rather than written on paper |
| Diagnostic reports | A record the customer can be shown |
| Predictive diagnostics | Ranked probable causes from codes and symptom history, with the evidence |
| Predictive maintenance | Flags the next likely failure, which becomes a proactive booking |
| Telematics integration | Vehicle data feeds for fleet and connected vehicles |

## Quality control

Quality control is a checkpoint, not a hope. The job cannot close until the checklist is complete. Computer-vision quality control compares intake and completion photographs against the checklist and flags what looks unfinished or damaged. For a shop, the value is catching the missed item before the customer finds it, which is the difference between a five-minute fix and a lost customer.

## Tools and equipment

Equipment status, tyre management with position and tread history, loaner vehicle allocation, and towing coordination sit alongside the core flow for shops that need them.

## Open items

- Confirm which diagnostic hardware is supported directly and which requires a partner integration. `[to confirm]`
- Computer-vision quality control availability by tier. `[to confirm]`
