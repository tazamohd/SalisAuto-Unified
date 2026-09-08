# How to Reset a User's Password (Admin)

| | |
|---|---|
| **Audience** | Garage administrators (Admin) and platform administrators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_section_starter_template.md`, `../../SalisAuto Knowledge Base/Help Center & Support/03_troubleshooting_common_issues.md`, `../../SalisAuto Knowledge Base/Help Center & Support/01_getting_help.md` |

## Summary

This is a worked example of a short how-to article. Staff in SALIS AUTO cannot reset their own passwords; an administrator does it for them. Use this procedure when a user reports that their password is rejected, they have forgotten it, or they are locked out. Customers using the Customer Portal are handled the same way by the garage, since there is no customer self-service reset either.

## Before you start

- **Role required:** Admin for users in your garage; Platform Admin for any garage.
- **Plan required:** none; user management is available on all tiers.
- **Have ready:** the user's login email and a way to hand them the new temporary password in person or by a channel you trust. Never send passwords by SMS or WhatsApp campaign tools, and never by email to an address you have not verified.
- **Rule out the simple causes first:** ask the user to check for typos or trailing spaces in the email and confirm Caps Lock is off. Passwords are case-sensitive.

## Steps

1. Confirm the account is **active**. Open the user management area under **System & Settings** (or the Platform Administration console for another garage) and find the user by email. An inactive or suspended account rejects every password; reactivate it before resetting.
2. Open the user's record and choose the **reset password** action.
3. Set a **temporary password** that meets the platform's strength rules, or let the system generate one.
4. Save. The change is recorded in the **Audit Logs** tab under **Security** with your user as the actor.
5. Hand the temporary password to the user in person or by a verified channel.
6. Ask the user to sign in, open **System & Settings → Profile → Change Password**, enter the temporary password as the current password, and set a new one twice.
7. If the user is an administrator, confirm that **two-factor authentication** is still enabled under **Security → 2FA**. If their backup codes were lost, run the 2FA setup again and have them store the new codes securely.

## What happens next

- The user's existing sessions end; they must sign in again with the new password.
- The audit trail shows who reset the password and when. Do not reuse the same temporary password across users.
- Nothing else on the account changes: role, branch assignment, and permission overrides stay as they were.

## If it does not work

| Symptom | Likely cause | Fix |
|---|---|---|
| Reset action is not visible | You are not Admin, or you are looking at a user in another garage | Ask a Platform Admin, or confirm you have the Admin role in this garage |
| User still cannot sign in | Account inactive, or user typing the old password | Reactivate the account; confirm they are using the temporary password exactly |
| User sees "Unauthorized" after signing in | Session expired during the change | Sign out fully and sign in again |
| User cannot complete 2FA | Authenticator lost and no backup codes | Run 2FA setup again from Security → 2FA and issue new backup codes |
| Customer cannot sign in to the portal | Portal credentials issued by the garage are wrong | Reset the customer's portal login from their customer record; the portal has no self-service reset |

## Related administrator tasks

These often come up in the same conversation as a password reset.

| Task | Where | Notes |
|---|---|---|
| Reactivate a suspended user | User management under System & Settings | Do this before resetting; a suspended account rejects every password |
| Change a user's role | Roles & Permissions (`/role-management`) | Toggle individual permissions or a whole group such as Finance; System Administrator carries every permission by design |
| Grant a temporary permission | Security → permission overrides | Per-user grant or deny with an optional expiry; every change is audit-logged |
| Enable or reset 2FA | Security → 2FA | Scan the QR code with an authenticator app and store the backup codes |
| Review sign-in activity | Security → Audit Logs | Filterable trail of security-relevant actions |
| Reset a customer's portal login | The customer's record | Customers cannot self-serve a reset; the garage issues portal credentials |

## Administrator checklist for a reset

- [ ] Identity of the requester confirmed in person or by a known channel
- [ ] Account confirmed active before reset
- [ ] Temporary password issued through a trusted channel, never by campaign tools
- [ ] User confirmed they changed the temporary password on the Profile page
- [ ] 2FA status checked for administrator accounts
- [ ] Audit log entry visible for the reset
- [ ] Nothing recorded in a ticket or note that contains the password itself

## Security notes

- Do not share your own administrator password to "help" a colleague sign in. Reset theirs.
- On shared shop-floor computers, remind users to use the orange **Log out** button when they finish.
- Repeated lockouts on one account are worth a look in **Security → Audit Logs**; report anything unusual to support@salisauto.app.

## Open items

- Confirm the exact page and button labels for the reset action in the current release, and whether system-generated temporary passwords are offered `[to confirm]`.
- Confirm the platform's password strength rules for temporary passwords `[to confirm]`.
