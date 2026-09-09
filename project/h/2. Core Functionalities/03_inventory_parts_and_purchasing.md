# Inventory, Parts, and Purchasing

| | |
|---|---|
| **Audience** | Parts managers, inventory controllers, purchase agents, warehouse managers, garage managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_service_operations_job_cards_and_appointments.md`, `04_invoicing_payments_and_accounting.md`, `../4. Emerging Technologies/01_ai_and_machine_learning.md`, `../9. Customization and Integration/02_integrations_and_api.md` |

## Summary

Parts are the second-largest cost in a garage after labour and the most common reason a job stalls. This document explains how SALIS AUTO tracks stock, how spare parts, tools, and suppliers are modelled, how a purchase order moves from draft to received, how deliveries are followed, and how auto-reorder and AI forecasting keep shelves stocked without tying up cash.

## The inventory control tower

The Inventory and Supply Chain page at `/inventory-management` opens on an Overview tab with four cards: Total Items, Total Value at cost, Low Stock Alerts, and Out of Stock. An orange badge on the Stock Levels and Auto-Reorder tabs shows how many items need attention. Two charts show stock by category and value distribution. A valuation summary and turnover analysis sit below.

| Screen | Route | Purpose |
|---|---|---|
| Inventory and Supply Chain | `/inventory-management` | Overview, stock levels, suppliers, auto-reorder |
| Spare Parts and Inventory | `/spare-parts` | Part master and per-part stock records |
| Tools Management | `/tools` | Workshop tools, availability, usage logs |
| Suppliers | `/suppliers` | Supplier records, performance, price lists |
| Purchase Orders | `/purchase-orders` | PO creation and lifecycle |
| Auto Reordering | `/parts-auto-reorder` | Reorder rules and history |
| Smart Inventory Forecasting | `/smart-inventory-forecasting` | AI demand prediction |
| Barcode Scanner | `/barcode-scanner` | Camera-based part lookup |
| Internal Warehouse | `/internal-warehouse` | Bin locations and transfers |

The parts family totals 14 modules, including the Vendor/Supplier Portal, Purchase Agent Portal, Parts Marketplace, Parts Supply Network, and the B2B Parts Network for inter-garage sharing.

## Spare parts and tools

A spare part record carries a part number, name, category, cost, sale price, and a minimum threshold. Each part has one or more inventory records (one per garage or warehouse) with quantity on hand. When quantity falls below the threshold a stock alert is raised; it is acknowledged once the part is back above threshold. A barcode or QR scanner, built on the zxing library, looks up parts by scanning the label.

Tools are tracked separately at `/tools` because they are assets, not consumables. Each tool has availability status and a usage log showing who took it and for which job, which limits loss and supports calibration schedules.

## Suppliers and price comparison

Supplier records hold contact details, payment terms, and performance metrics: on-time rate, average lead time, and quality score. Price lists store what each supplier charges per part, and the price comparison view ranks suppliers for a given part. Purchasing staff use it in step two of every restock decision. Suppliers also get their own portal to acknowledge purchase orders, confirm deliveries, and see payment status. TecDoc integration provides OEM catalogue lookup for part identification.

## The purchase order lifecycle

A purchase order is created against one supplier with line items, quantities, and prices. It then moves through fixed statuses; the actions menu only offers what is valid from the current state.

| Current status | Available actions |
|---|---|
| Draft | Send to Supplier, Cancel Order, Delete |
| Sent | Mark as Confirmed, Cancel Order |
| Confirmed | Mark as Partially Received, Mark as Fully Received |
| Partially Received | Mark as Fully Received |

The normal life cycle is Draft, Sent, Confirmed, optionally Partially Received, then Fully Received. Badges are colour coded: grey for Draft, blue for Sent, green for Confirmed and Received, amber for Partially Received, red for Cancelled. Receiving updates spare-part inventory and feeds the three-way match in accounts payable (purchase order, goods receipt, vendor invoice). Purchase tasks attach follow-up actions to a PO.

## Deliveries

Once a PO is sent, the delivery record shows a timeline of milestones and, where the carrier supports it, live tracking. Purchasing staff use this to tell service advisors when a waiting job can be scheduled.

## Auto-reorder

Auto-reorder turns threshold alerts into purchase orders with minimal clicks.

1. Review items needing reorder on the Auto-Reorder tab; each shows current quantity, threshold, and suggested order quantity.
2. Create a PO for a single item, or use Bulk Reorder All to raise POs for everything below threshold using default suppliers.
3. Define reorder rules per part: threshold, reorder quantity, preferred supplier.
4. Run a reorder check on demand, or let the scheduled check run.
5. Review reorder history to see what was ordered automatically and when.

## AI forecasting and recommendations

Two AI features sit on top of the inventory data. Smart Parts Recommendations proposes the parts a job will need from the vehicle and symptoms, with 96% reported accuracy over a catalogue of more than 10 million parts and a response under 500 ms. Smart Inventory Forecasting predicts demand with seasonality, for example winter tyres, summer air-conditioning repairs, and fleet service spikes, and feeds the reorder quantities. Chapter 4 explains the models.

## The restocking workflow end to end

| Step | Action | Where |
|---|---|---|
| 1 | Spot the shortage from Low Stock and Out of Stock cards | `/inventory-management` Overview |
| 2 | Confirm supplier and price using performance metrics and price comparison | Suppliers tab |
| 3 | Raise the PO, fastest through Auto-Reorder or controlled through Purchase Orders | Auto-Reorder tab or `/purchase-orders` |
| 4 | Send and confirm the PO | `/purchase-orders` |
| 5 | Track the delivery timeline | Deliveries |
| 6 | Receive goods, partially or fully | `/purchase-orders` |
| 7 | Stock updates, alert clears, AP bill matched | Automatic |

In one line: low-stock alert, choose supplier, create PO, send and confirm, track delivery, receive, stock updated and alert cleared.

## Parts and the job card

When a technician needs a part on a job, the system checks stock. If the part is in stock it is reserved to the job card. If not, a multi-supplier query starts, a PO is created, the part is received and quality checked, then assigned to the job card. Parts used on a job flow to the invoice as line items and to cost of goods sold in accounting.

## Roles and permissions

Most inventory pages require only a signed-in user. Deleting suppliers or purchase orders and changing PO statuses are intended for a garage administrator or purchasing manager. Parts Manager, Inventory Controller, and Purchase Agent sit at branch scope; Warehouse Manager sits at garage scope. Chapter 7 covers the permission model.

## Open items

- Whether inter-branch stock transfers through Internal Warehouse update valuation in real time or at day end `[to confirm]`.
- Carrier integrations available for live delivery tracking in Saudi Arabia `[to confirm]`.
