# Screen 236: Notification Preferences

## Overview
**Purpose**: Choose what the workshop may contact the customer about, and on which channel.
**Primary User Roles**: Customer
**Navigation Path**: Client Portal > Notification Preferences

## Layout Diagram
```text
+----------------------------------------------------------+
|  SALIS AUTO LOGO              [Global Search] [Notifications] [User Profile] |
+----------------------------------------------------------+
| Sidebar | Header: Notification Preferences                           |
|         | Breadcrumb: Client Portal > Notification Preferences          |
| Nav     +--------------------------------------------------+
| Group   | Contact preferences                             |
| Item 1  |            SMS   Email   WhatsApp               |
| Item 2  | Service updates  []     []      []                 |
| Item 3  | Estimates        []     []      []                 |
|         | Invoices         []     []      []                 |
|         | Appointments     []     []      []                 |
|         | Messages         []     []      []                 |
|         +--------------------------------------------------+
|         | Marketing (consent, recorded)                  |
|         | Allow marketing - SMS         [off]  2026-01     |
|         | Allow marketing - Email       [off]  no decision |
|         | Allow marketing - WhatsApp    [off]  no decision |
+---------+--------------------------------------------------+
```

## Key UI Sections
1. **Sidebar Navigation**: Resizable navigation bar providing access to all platform modules, grouped by workflow.
2. **Global Header**: Contains search, language toggle, notification bell, and user profile menu.
3. **Contact preferences grid**: One switch per event (service, estimate, invoice, appointment, message) and per channel (SMS, email, WhatsApp). Turning a switch off means the workshop will not use that channel for that kind of message.
4. **Marketing consent**: One switch per channel, off until consent is given. Each grant or withdrawal is recorded with its date and the notice version it was given against, and the recorded date is shown under the switch.

## User Actions & Flows
- **Set a preference**: Turn one switch off (or back on). Only that channel and event are written.
- **Give or withdraw consent**: Turn a marketing switch on to record consent, off to withdraw it. Both are kept permanently.
- **Review evidence**: Read the recorded date and notice version shown under each marketing switch.
- **Role-Specific Access**: Customer only. The account must be linked to a customer record, otherwise the screen says so instead of offering switches that could save nowhere.

## Related Screens
- Client Portal Profile
- Client Portal Reminders
- Customer Notifications

## Use Case Scenarios
1. **Stop one kind of message**: The customer keeps SMS for appointments but switches it off for invoices, and the workshop stops texting about invoices.
2. **Give consent for offers**: The customer allows marketing on email; the decision is recorded with its date and notice version.
3. **Withdraw consent**: The customer switches marketing off on WhatsApp; the withdrawal is recorded and the channel is never used for marketing again.
4. **Nothing stored yet**: A newly linked customer sees every transactional channel on and marketing off, which is the default the senders act on.