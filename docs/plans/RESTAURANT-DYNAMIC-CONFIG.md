# Restaurant management — branch configuration (Canada)

Status: concept **and** first build. The branch panel, the capability model, the
order flow and the promotion rules are in the tree; the tables and the screen
registry entry are not. Everything below says which is which.

The source is a 53-minute recording (2026-12-27, 00:20) of two people in
Sudanese Arabic designing a restaurant and club system for Canada — Mo'taz and
Megahed — walking through a workflow they had already drawn and reviewed with
ChatGPT. The recording is the requirement; this document is the reading of it.

---

## 1. The recording, as a script

- **Clubs and restaurants in Canada.** Tables, or the bar? Every service is the
  same question: what does the guest want, who takes the order, who brings it.
- **Waiters are becoming robots** — the speaker rejects that: the waiter stays.
- **The perfect scenario, from a restaurant owner called Edward:** a **QR code on
  the table**. The guest scans it and it opens their own session. Different
  scenarios at the same table: a guest alone, a guest with a girlfriend, a group
  of friends, a business guest who pays separately.
- **Every guest gets their own session** and orders from it. The order goes
  straight to the kitchen. The waiter knows the order for his table, takes it
  to the table, and the guest can pay online, pay cash, or add a tip.
- **Three friends at one table each scan.** One of them holds the **admin
  session** for that table and can place orders for the others. Everyone has
  their own orders and their own bill — split bills, or one person pays.
- **A membership card with points** per guest.
- **Four sessions:** the client's, the waiter's, the kitchen's and the admin's.
  Branches live inside the restaurant.
- **The workflow, read back from the document (44:45–50:10):** table QR → guest
  scans → the guest orders → the waiter takes the card → the guest pays at the
  **card terminal** → the kitchen prints → the manager watches the branches →
  the menu report and the accepted requests sit with the manager → **Stripe**
  makes the accounts and the website sign-up.
- **The order takes seven steps.** Once accepted, **the table belongs to that
  waiter** — a colleague can take it over, but only with the owner's agreement.
  The waiter accepts, walks to the back, the kitchen accepts, and the order
  comes back to the table.

---

## 2. The concept

Two models, and the second one is the one that matters:

**A branch is a capability set, not a restaurant type.** A branch stores
capabilities and nothing else; the staffing, the stations, the tickets, the
sessions, the payment methods, the promotions and the tax profile are *derived*
from them by the server. A two-person pizza shop, a one-person counter and a
delivery kitchen are three capability sets, not three kinds of branch — which is
why one panel covers all of them.

**A guest is a session, not a row.** Client, waiter, kitchen and admin. The
guest's session is what carries their order, their bill, their tips and their
points; the table's admin session is what lets one guest order for the others.
Split bills need no special order type: they are the bills of the sessions on
one order.

---

## 3. The drop-down and what each capability adds

Turning a capability on adds what it cannot work without. The server applies
the counterpart rules and returns the freshly derived profile, so the panel
never shows a branch that is half-wired.

| Capability | Counterpart that appears with it |
|---|---|
| Dine-in | tables + the client session |
| Tables | the dine-in channel |
| Waiter station | tables + the waiter session |
| Client session | tables |
| Split bill | the client session |
| Kitchen 2 | kitchen 1 |
| Kitchen 1 (off) | kitchen 2, the kitchen session, the expo |
| Second kitchen | an expo station that merges the two and calls |
| Bar | the kitchen session, the drinks section, an age-restricted flag |
| Card terminal | the debit payment it is for |
| Any payment method | the POS terminal |
| Tip by percentage | the fixed tip goes |
| Fixed tip | the percentage tip goes |
| Loyalty promotion | loyalty points |

---

## 4. The seven steps, and who performs them

| Step | Actor | What happens |
|---|---|---|
| session_opened | client (or waiter) | the guest scans the table code; with no client sessions the waiter opens the table |
| order_placed | client | items go into a session; the table's admin session may order for the others |
| order_accepted | waiter (or client) | the order is accepted and **the table becomes that waiter's** |
| sent_to_kitchen | waiter | the ticket prints at every prep station that has items on it |
| kitchen_accepted | kitchen | the kitchen takes the ticket |
| ready_to_serve | kitchen | the food is on the pass and the table is called |
| settled | waiter or client | paid at the card terminal, in cash or online, with the tip |

**Table ownership.** The table belongs to the waiter who accepted the order. A
handover needs the current owner's agreement, and the handover is recorded.

**Ticket routing.** One ticket per prep station that has items on it: the pizza
goes to Kitchen A, the drinks to the Bar, a named section to its own station.
The barcode is on the ticket when the branch has a scanner.

---

## 5. The scenario catalogue (Canada)

| # | Archetype | Channels | Kitchen | Tables | Staffing | Sessions |
|---|---|---|---|---|---|---|
| 1 | Ghost kitchen | delivery | 1 | none | owner-operator | kitchen, admin |
| 2 | Counter pickup | pickup + delivery | 1 | none | 1–2 | client, kitchen, admin |
| 3 | One-person operator | pickup + delivery | 1 | none | one person: order, kitchen, register | client, kitchen, admin |
| 4 | Two-person pizza shop | pickup + delivery | 1 | optional | cashier + pizza maker | kitchen, admin |
| 5 | Full service | all | 1 | yes | waiter + cashier + maker | client, waiter, kitchen, admin |
| 6 | Two-kitchen house | all | 2 | yes | plus grill cook, bartender, expo | all four |
| 7 | Bar and kitchen | all | 1 | yes | bartender + cashier + maker (+waiter) | all four |
| 8 | Drinks only | pickup + delivery | 0 | optional | barista | client, kitchen, admin |
| 9 | Food truck | pickup | 1 | none | 2 | kitchen, admin |
| 10 | Multi-branch chain | per branch | per branch | per branch | per branch | template + overrides |

Ten archetypes, one panel, one derivation.

---

## 6. Payments, tips and tax

- **Methods:** cash, **debit (Interac)**, credit, online — the recording names
  the card terminal at the table and Stripe for the accounts. Debit and credit
  are separate methods; a debit transaction carries no surcharge.
- **Tip:** captured at payment, either a **percentage** or a **fixed value**,
  and never pre-added as a mandatory service charge — several provinces
  prohibit that.
- **Tax:** federal GST plus the province's HST/PST/QST, **configured per branch
  province** and never hardcoded. A branch in a GST-only province, an HST
  province and a QST province behave differently without a code change.
- **Money:** integer **Canadian cents** (CAD 18.40 is 1840). The platform's own
  rule is the one that matters — an integer count of minor units, never a float
  and never a currency in a column — and the currency is carried on the branch
  so a screen cannot format a Canadian total as riyals. **This is a deliberate
  departure from the halala convention** and it is flagged for review.

---

## 7. Promotions — the guest's own data

The guest's date of birth, their anniversary and their loyalty points travel
with the order. A rule on the branch reads them and the discount is applied to
that guest, on that day, with the reason printed on the ticket and the receipt.

| Rule | Trigger | Effect | Frequency |
|---|---|---|---|
| Birthday | the guest's date of birth is today | 10% off the order | once a year |
| Anniversary | the guest's anniversary is today | a flat amount off the order | once a year |
| Loyalty | the guest has the points | a points reward on an item | every visit |

A rule that runs once a year runs once a year: the redemptions the guest already
has are read before the rule is applied, so a second visit on the same birthday
does not pay out twice. A discount is never more than the order is worth, and a
rule that does not stack ends the run. A rule that needs a manager waits for
one.

---

## 8. Branch, template and branch

- A **template** is a named capability set — "Pizza shop, two staff", "Full
  service", "Two-kitchen house", "Ghost kitchen", "Drinks only", "Food
  truck".
- **From a template**: clone it, then override any capability per branch; the
  overrides are recorded as a diff.
- **From scratch**: an empty capability set and the drop-down.
- Both produce the same branch object, so there is one branch model to reason
  about. A branch carries its own province and tax profile; a multi-branch
  chain inherits channels and promotions from the restaurant and keeps its own
  kitchen and staffing.

---

## 9. What is in the tree

**Contract** — packages/contract/src/entities/
- restaurant-branch.ts — the capabilities, the templates, the sessions, the
  branch, the derived profile, the create and toggle shapes.
- restaurant-order.ts — the seven stages, the events, the sessions on an
  order, the lines, the tickets, the promotion rules, the customer context,
  the settlement and the flow response.
- Both are exported from the entities barrel.

**Server** — server/src/modules/restaurants/
- restaurant-branch.service.ts — the templates, the counterpart rules, the
  archetype, the derivation of staffing, stations, sessions, payments and
  promotions.
- restaurant-order-flow.service.ts — the seven steps, who may perform each,
  the ticket routing and the printer for each station, the table ownership
  and the handover, the split of the bill.
- restaurant-promotions.service.ts — the rule engine.
- restaurant-branch.repository.ts — the query seam (the tables are not part of
  this change).
- server/src/routes/restaurants.ts — the four HTTP endpoints.

**App** — app/src/
- data/repository/apis-restaurants.ts — the API client.
- screens/restaurant-app/RestaurantBranchPanel.tsx — the panel.
- screens/restaurant-app/restaurant-bits.ts — the capability groups, the
  templates, the CAD formatter.

**Tests** — server/tests/restaurant-branch.test.ts,
server/tests/restaurant-order-flow.test.ts,
server/tests/restaurant-promotions.test.ts,
app/tests/component/restaurant-branch-panel.test.tsx.

---

## 10. What is not in the tree, and what it needs

1. **The tables.** No branch, order, ticket, session, promotion or table-QR
   tables exist yet, and no migration or RLS policy. The queries are a seam in
   restaurant-branch.repository.ts; the tables need the tenant's own RLS policy
   and the migration range from the task brief.
2. **The permission module.** The routes ask for the restaurants module, which
   is not in the RBAC matrix — so every call is refused until the module and
   its grants are added. The matrix and the app's copy must stay identical, and
   the grant rows are a product decision.
3. **The screen registry entry.** The panel is not routed yet: the route table
   is generated from the design bundle, and a screen the bundle does not know
   has no route. It needs an entry in the design bundle, then the registry
   rebuild.
4. **The tax rates.** Per province, from an operator-maintained table or a tax
   service — not from this code.
5. **The delivery model.** First-party dispatch or a marketplace handoff, and
   who the courier is: no courier is derived as staff today.
6. **The payment provider.** Stripe was named in the recording; the platform
   already has a payments port, and the choice is between that and Stripe.

---

## 11. The decisions the recording leaves open

- Tip default: percentage options per branch, or one national default?
- Discount engine: owned by the platform, or delegated to each restaurant's own
  rules?
- Two kitchens: two menus, or two lines of one menu with an expo that merges?
- The membership card: points only, or points with tiers and expiry?
- The guest's own data: who holds it — the customer app, or the restaurant?
