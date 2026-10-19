# Screen 237: Brand Identity

## Overview
**Purpose**: Brand the documents the workshop hands a customer, without being able to change the parts the law fixes.
**Primary User Roles**: Owner
**Navigation Path**: Admin > Brand Identity

## Layout Diagram
```text
+----------------------------------------------------------+
|  SALIS AUTO LOGO              [Global Search] [Notifications] [User Profile] |
+----------------------------------------------------------+
| Sidebar | Header: Brand Identity                                     |
|         | Breadcrumb: Admin > Brand Identity                           |
| Nav     +--------------------------------------------------+
| Group   | Names | Colours and type | Images | Signatory       |
| Item 1  +--------------------------------------------------+
| Item 2  | Document layouts      Invoice | Estimate | Job Card |
| Item 3  |   Above the legal section   [ optional blocks ]    |
|         |   LOCKED BY LAW             [ fixed, no controls ] |
|         |   Below the legal section   [ optional blocks ]    |
|         +--------------------------------------------------+
|         | Branch details        one card per branch          |
|         | Preview of the saved brand   [ document frame ]    |
+---------+--------------------------------------------------+
```

## Key UI Sections
1. **Sidebar Navigation**: Resizable navigation bar providing access to all platform modules, grouped by workflow.
2. **Global Header**: Contains search, language toggle, notification bell, and user profile menu.
3. **Names, colours and type**: The brand name in both languages, three colours (each shown with its contrast against white paper), a typeface from a fixed list, body size, paper and header alignment.
4. **Images**: Logo, letterhead, stamp and signature, each a PNG, JPEG or WebP of at most 1 MB.
5. **Document layouts**: Per document kind, the order of the optional blocks above and below a locked legal section. The locked section is drawn as one fixed panel with no controls.
6. **Branch details**: Address, phone, e-mail and hours per branch, printed in the Branch details block.
7. **Preview**: A labelled sample drawn by the server with the saved brand, in a frame that runs no script.

## User Actions & Flows
- **Save the brand**: A stale save is refused so one owner cannot overwrite another's change.
- **Arrange a layout**: Move optional blocks up, down, or across the legal section; the legal section never moves.
- **Print a document**: Pick an invoice, estimate or job card, preview it in the brand, then print, download, archive or send it.
- **Role-Specific Access**: Owner changes the brand; roles with the Admin module can view it.

## Related Screens
- Templates
- Document Management
- Branches

## Use Case Scenarios
1. **First-time branding**: The owner enters the brand name, picks colours, uploads a logo, and sees a sample invoice in the brand.
2. **A colour that cannot be read**: The owner picks a pale primary colour; the screen shows it as too light and the server refuses it.
3. **Try to move the QR**: There is no control to move or hide any legal block; a request that names one is refused.
4. **Archive and send**: An issued invoice is previewed, archived with its hash, and e-mailed to the customer.
