# Inbox — open questions (WhatsApp, SMS, templates)

Screen: `app/src/screens/call-center/Inbox.tsx` (route `/inbox`, screen `Inbox`, module `callcenter`), design `Inbox.dc.html`.

## What the Inbox shows today

| Channel | Store | Read | Write | Gate |
|---|---|---|---|---|
| Chat | `chat_threads`, `chat_messages` | `GET /support/chat/threads`, `GET /support/chat/threads/:id` | `POST /support/chat/threads/:id/messages`, `POST /support/chat/threads/:id/status` | `callcenter` (`v` read, `c` reply, `e` close/reopen) |
| Portal | `portal_messages` | `GET /crm/portal-messages?customerId=` | `POST /crm/portal-messages`, `POST /inbox/portal/:customerId/{read,close,reopen}` | `crm` (`v` read, `c` reply, `e` close/reopen) |
| Call | `call_logs` | `GET /call-logs/:id`, `GET /call-center/follow-ups?on=` | none from the Inbox; calls are logged on the Agent Console (`/call-center`) | `callcenter` |

`GET /inbox/conversations?filter=open|mine|closed` returns the three as one list, of the kinds the role may read. Who holds a conversation and whether a portal one is closed are in `inbox_conversations`, each reader's own mark is in `inbox_reads`, and the workshop's quick replies are in `inbox_quick_replies` (migration 0231). An inbound WhatsApp or SMS store would add its channel to that list.

The Inbox shows no WhatsApp or SMS conversation, because the platform does not store any inbound message on either channel. It says this on screen and does not offer a chip for them.

## Why WhatsApp and SMS are missing

- `server/src/integrations/messaging.ts` (`MessagingTransport`, `SmsSender`, the Unifonic adapter) only **sends**: campaign dispatches, single messages (automation runs, appointment reminders, service-move notifications) and one-time codes.
- `POST /webhooks/messaging/unifonic` (`server/src/routes/messaging.ts`) accepts **delivery reports** only. Each one moves a `message_deliveries` row the API created itself, matched by the provider's message id. A customer's reply is not a delivery report, and the route ignores anything it cannot match.
- `message_deliveries` keeps a SHA-256 of the number and a masked form, never the number or the body. It cannot be joined to a customer, so it cannot be a conversation.
- `GET /crm/campaigns/:id/deliveries` returns counts by state for one campaign. There is no read of outbound messages per customer. The Inbox therefore shows no outbound campaign messages either. The Campaigns screen shows the counts.

## Open questions

1. **Inbound WhatsApp.** Does the WhatsApp Business account (through Unifonic or directly through Meta) deliver inbound customer messages to us by webhook? If so, which URL, how are requests signed, and what does the payload look like? Nothing here may be guessed. The current webhook verifies `x-unifonic-signature` for delivery reports only.
2. **Inbound SMS.** Does the SMS sender ID or long number accept replies at all? An alphanumeric sender ID usually cannot. If it can, how does Unifonic deliver a reply (webhook, polling) and with what fields?
3. **Store for inbound messages.** If either channel can receive, where do the messages go? The options are:
   - a new tenant table under RLS, in the `chat_messages` shape with a `channel` column;
   - extending `chat_threads` with a channel.

   Either way, how is an inbound number matched to a customer when two customers share a number? The Agent Console already treats a phone match as a suggestion the agent confirms. Does the same rule apply here?
4. **Number storage.** `message_deliveries` deliberately does not store numbers. An inbound store needs the sender's number to reply. Does PDPL counsel accept storing it in clear, sealed at rest (as `reference_number` is, OC-02), or only as a hash plus the customer link? See also `docs/gov-access/marketing-consent-pdpl.md`.
5. **WhatsApp 24-hour window and templates.** Outside the customer-service window, WhatsApp only allows approved templates. Today the only template is the campaign template (one variable, `server/src/integrations/templates.ts`). Is a per-tenant **template table** needed, and who owns it? It would hold the name, language, category, the provider's approval state and variables. The Inbox reply composer would need to switch to "send a template" once the window has closed. Nothing in the platform tracks that window today.
6. **Template approval state.** Who records whether Meta has approved a template, and is that read from the provider or entered by hand? It must not be shown as "approved" without a provider answer.
7. **Opt-out on reply.** If a customer replies STOP or its Arabic equivalent, should that update the notification preferences (`server/src/notify/customer-preferences.ts`, MM-08) automatically, or only flag the conversation?
8. **Push.** Chat threads are polled every 15 seconds (`realtime: false` on `GET /support/chat/threads`). Is a push channel (SSE or WebSocket) wanted before inbound WhatsApp exists, given that inbound volume would be higher?
9. **Customer chat replies.** The customer role holds no `callcenter` create grant, so every chat message is written by staff (`customerCanPost: false`). Customers write through the portal thread instead. Should the two be merged into one thread per customer?

## Reuse

These would reuse the Inbox once answered:

- the Agent Console (`call-center/CallCenter.tsx`): caller match;
- appointment reminders (`routes/appointment-reminders.ts`): replies to a reminder;
- the estimate approval link (`routes/approval-links.ts`): a customer answering the link's SMS;
- the service-move notifications (CC-08): replies to "ready for delivery".
