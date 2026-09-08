# Managing Inventory and Reorders

| | |
|---|---|
| **Audience** | Parts staff, inventory managers, purchasing agents, garage managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_creating_and_managing_a_job_card.md](02_creating_and_managing_a_job_card.md) · [../../User Documentation/02_user_guide_back_office.md](../../User%20Documentation/02_user_guide_back_office.md) · [../../Best Practices/02_workshop_knowledge_capture.md](../../Best%20Practices/02_workshop_knowledge_capture.md) |

## Summary

This article covers the daily loop that keeps parts on the shelf: reading the inventory dashboard, spotting low and out-of-stock items, raising a purchase order (by hand, one-click, or bulk), receiving the delivery, and setting an auto-reorder rule so the same part never runs out twice. Screens live under the Parts & Inventory navigation group.

## Screens you will use

| Screen | Route | Use |
|---|---|---|
| Inventory & Supply Chain | `/inventory-management` | Control tower: Overview, Stock Levels, Suppliers, Auto-Reorder tabs |
| Spare Parts & Inventory | `/spare-parts` | Parts catalogue and per-garage inventory records |
| Suppliers | `/suppliers` | Supplier records and price comparison |
| Purchase Orders | `/purchase-orders` | Create, send, confirm, receive orders |
| Tools Management | `/tools` | Workshop tools and equipment (not consumables) |

## Step 1 — Read the inventory dashboard

1. Open **Inventory & Supply Chain**. It opens on the **Overview** tab.
2. Read the four summary cards: **Total Items** (active items), **Total Value** (at cost), **Low Stock Alerts** (below minimum threshold, orange), **Out of Stock** (zero on hand, red).
3. Below, **Stock by Category** (bar chart) shows quantity per category; **Value Distribution** (pie) shows the same by value.
4. The **Valuation Summary** gives Cost Value, Selling Value, Potential Profit, Total Quantity, and Total SKUs.
5. The **Turnover Analysis** shows, per category, how fast stock moves. Low turnover with high stock suggests over-ordering.

`[Screenshot: Inventory & Supply Chain Overview tab — four summary cards and the two charts]`

An orange number badge on a tab shows how many items need attention.

## Step 2 — Find low and out-of-stock items

1. Open the **Stock Levels** tab.
2. Search by part name, part number, or category.
3. Read the status badge on each row: **In Stock** (green), **Low Stock** (orange, at or below minimum), **Out of Stock** (red).
4. For the exact reorder list with suggested quantities and estimated cost, open the **Auto-Reorder** tab.

**Stock alerts** are raised automatically when a count crosses its threshold. Once you have acted on one, open it and choose **Acknowledge**. Acknowledging records that someone is handling it; it does not restock the item.

## Step 3 — Reorder a single item fast

1. On **Stock Levels**, find the Low Stock or Out of Stock row and select **Reorder** in the Actions column, or on **Auto-Reorder** select **Create PO**.
2. The system raises a purchase order against your first-listed supplier for the suggested quantity (or twice the minimum threshold if none is set).
3. Wait for the "Purchase Order Created" confirmation.

If you see "No Supplier — Please add a supplier before creating reorders", add a supplier first. Use **Bulk Reorder All (n)** on the Auto-Reorder tab to cover every low item at once.

## Step 4 — Create a purchase order by hand

1. Open **Purchase Orders** and select **Create Purchase Order**.
2. Select the **Garage** and **Supplier**; optionally set an **Expected Delivery Date** and **Notes**.
3. Add line items: Part Name, optional Part Number, Quantity, Unit Price. Select **+** for each. Subtotal, tax, and total update automatically.
4. Select **Create Purchase Order**. It appears as **Draft**.

`[Screenshot: Create Purchase Order dialog with two line items]`

Before choosing a supplier, compare published prices for the part from **Suppliers**, and check on-time rate, lead time, and quality score on the **Suppliers** tab of the inventory dashboard.

## Step 5 — Send, confirm, and receive

Life cycle: **Draft → Sent → Confirmed → Partially Received → Fully Received**.

1. On the PO row, open the three-dot actions menu.
2. On a Draft, choose **Send to Supplier**.
3. When the supplier accepts, choose **Mark as Confirmed**.
4. Track the inbound shipment under **Deliveries**.
5. When goods arrive, choose **Mark as Partially Received** for a partial delivery, then **Mark as Fully Received** when complete. Receiving closes the order and replenishes inventory; alerts clear once stock is back above threshold.

Cancel rather than delete anything past Draft so the record stays.

## Step 6 — Set an auto-reorder rule

1. Open the auto-reorder rules area.
2. Choose the part.
3. Set the reorder **threshold** and **quantity**.
4. Run a **reorder check** to scan inventory against all rules and trigger reorders for anything below threshold.
5. Review the **reorder history** to confirm reorders went through.

## Adding a new part to the catalogue

1. Open **Spare Parts & Inventory** and select **Add Spare Part**.
2. Fill **Part Name**, **SKU**, **Category**, and **Part Type** (OEM, Generic, or Consumable). Optional: description, subcategory, unit of measure, brand, manufacturer, barcode, notes.
3. Select **Create Spare Part**.
4. Create the part's inventory record for your garage with on-hand quantity and thresholds so it appears on the dashboard.

## Tips

- Correct wrong on-hand counts by editing the inventory record; receiving a PO also replenishes automatically.
- Technicians can look parts up from their portal and request parts for a job; requests land with the advisor or parts desk.
- The purchase-order tax rate shown in the current build differs from the 15% VAT applied to customer invoices; confirm your garage's setting with an administrator.

## Troubleshooting

| Problem | Likely cause | Fix |
|---|---|---|
| Charts say "No category data available" | Parts not categorised | Set categories on parts |
| Reorder button says "No Supplier" | No supplier on file | Add a supplier |
| PO form warns "No Items" | No line added | Select **+** after each line |
| Alert keeps showing after restock | Not acknowledged, or stock still below threshold | Acknowledge, or check the received quantity |

## Related articles

- [Creating and managing a job card](02_creating_and_managing_a_job_card.md)
- [Technician mobile app basics](06_technician_mobile_app_basics.md)

## Open items

- Confirm the purchase-order tax rate applied in the current build (the how-to source shows 10%, customer invoices use 15% VAT).
- Confirm whether the auto-reorder rules area is a tab on the inventory dashboard or a separate route.
