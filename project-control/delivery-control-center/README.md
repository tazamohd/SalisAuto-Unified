# SalisAuto Delivery Control Center

Open `index.html` directly in a modern browser. The dashboard reads its checked-in baseline snapshot from `baseline-data.js` and stores owner edits, evidence notes, tentative decisions, and change-log entries in that browser's local storage.

To refresh the embedded snapshot from the repository's current evidence files, run:

```powershell
node .\build-data.mjs
```

The snapshot is deliberately labeled with its source dates. Refreshing it does not run the evidence-producing gates. Links in the dashboard point back to the project-control documentation in this checkout.

## Scope

First six months: Garage Management System, Spare Parts v1, and the client app. Fleet and Insurance stay at their basic current-scope boundary. Garage-scoped technician capabilities are included. Standalone Mechanics/Technicians marketplace and Rental are FUTURE. Shared modules include Mini ERP, CRM, HR, Accounting, Sales, Marketing Hub, AI, Customer Service, Administration, BI/Analytics, Procurement, and Inventory.

The editable workspace uses local storage and is not a shared source of truth. Site deployment was not performed because this repository's AGENTS.md prohibits commits and pushes, which the Sites publishing workflow requires.
