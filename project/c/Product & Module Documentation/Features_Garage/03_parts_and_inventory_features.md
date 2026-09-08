# Parts and Inventory Features

| | |
|---|---|
| **Audience** | Parts managers, purchase agents, owners, sales engineers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_garage_core_features.md`, `02_service_bay_and_technician_features.md`, `../../Management_Functionalities/` |

## Summary

Parts are where a garage's working capital sits and where its margin leaks. The platform covers stock control, automated replenishment, supplier management, a dedicated purchase agent workspace, and a network that lets garages source from each other when a part is not on the shelf.

## Stock control

| Feature | What it solves |
|---|---|
| Inventory management | One authoritative stock figure instead of a spreadsheet and a guess |
| Spare parts catalogue | Consistent part identity across jobs, orders, and invoices |
| Internal warehouse | Location tracking so a part in stock can actually be found |
| Barcode and QR scanning | Picking and counting without transcription errors |
| Parts availability | Live check from inside the job card, before promising the customer |
| Interactive three-dimensional parts view | Identification of the right part for the right assembly |

The reference model attributes about SAR 1,500 a month of benefit in a five-bay shop to inventory optimisation, from reduced stockouts and less capital sitting on the shelf.

## Replenishment

Reorder points replace memory. When stock crosses its threshold the platform can raise the order automatically, and smart inventory forecasting sets the threshold from actual consumption rather than from a number someone typed a year ago.

| Capability | Effect |
|---|---|
| Automated reordering | Fast movers stop running out |
| Smart inventory forecasting | Reorder points track real demand, including seasonality |
| Smart parts recommendation | Suggests the parts a given job usually consumes, so the second trip to the counter stops happening |

## Suppliers and purchasing

Suppliers, purchase orders, and receiving are handled in the platform rather than in email. The vendor and supplier portal lets suppliers respond to requests and see orders directly, which removes a round of phone calls from every order.

## The purchase agent workspace

For shops with a dedicated buyer there is a full workspace: tasks, quotations, price comparison across suppliers, payments, delivery tracking, orders, supplier records, inventory view, and reports. The value is the price comparison and the tracking; a buyer working across four suppliers by phone cannot see, at a glance, which one is cheapest today and which order is late.

## The parts network

Garages on the platform can trade availability with each other. A shop that needs a part it does not stock can send a request to the network, receive quotations from other members, and order, without the customer waiting for a distributor's next delivery.

| Screen | Purpose |
|---|---|
| Network dashboard | What is moving, what is requested |
| Send request | Ask the network for a part |
| My requests | Track what was asked |
| Incoming requests | Respond to other members |
| Quotations | Compare offers |
| Members | Who is in the network |
| Orders | What was agreed and where it is |

## Pricing

Dynamic pricing and the intelligent price optimiser propose price positions from demand, capacity, and margin, with a floor the operator sets. Proposals are proposals: a person confirms. The reference model attributes about SAR 3,500 a month to parts upsell at a 20 percent lift in attachment, which comes as much from the recommendation engine as from pricing.

## Marketplace

The parts marketplace is both a feature for the garage and a revenue stream for the platform, since transaction commission is 20 percent of year-one revenue rising to 30 percent by year three. For the garage the value is supply; for the platform it is the compounding half of the business model.

## Open items

- Confirm parts network availability by tier and by geography. `[to confirm]`
- Confirm whether supplier catalogue integration is by file import, API, or both, per supplier. `[to confirm]`
