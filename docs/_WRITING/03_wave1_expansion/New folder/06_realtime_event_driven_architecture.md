# Realtime & Event-Driven Architecture — WebSockets, Fan-Out, Pub/Sub

**Document type:** Engineering practice deep dive
**Audience:** Backend engineers, frontend engineers, SRE, platform architects, mobile engineers
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/04_platform_architecture.md`

---

## Executive Summary

SalisAuto's user experience depends on real time. A service advisor watches a job-card board where cards move between columns as technicians transition state. A customer in the portal sees their vehicle status update from "Diagnosing" to "Awaiting Approval" without refreshing. A manager sees the workshop calendar update as a technician picks up a job. A cashier sees a payment confirmation arrive seconds after the customer taps Apple Pay. These experiences are powered by the realtime tier: a WebSocket layer for bidirectional client-server messages, a Redis-backed pub/sub fan-out for cross-instance event distribution, and an event taxonomy that consistently names every interesting moment in the system. This document is the deep reference: the WebSocket setup (Socket.IO with Redis adapter, room model, presence and heartbeat), the event taxonomy (job-card state changes, customer arrivals, payment events, inventory movements), the fan-out patterns, the reconnection logic with exponential backoff, and the fallback to long-polling when WebSockets cannot connect. It is written for an engineer who will extend or operate the realtime tier.

---

## Table of Contents

1. The Realtime Surface and Its SLAs
2. Why WebSocket-First With Polling Fallback
3. Socket.IO Setup and the Redis Adapter
4. The Room Model — Per-Garage, Per-User, Per-Entity
5. Presence and Heartbeat
6. Event Taxonomy
7. Fan-Out Patterns
8. Reconnection Logic and Resilience
9. Backpressure and Rate Limiting
10. Security on the Realtime Tier
11. Observability of the Realtime Tier
12. Use Cases
13. Related Topics
14. Sources
15. Audiences

---

## 1. The Realtime Surface and Its SLAs

### 1.1 What Real-Time Means Here

"Realtime" in SalisAuto means an end-to-end median latency of under 200 ms from event occurrence to user-visible UI update. Sub-100 ms is the goal; sub-500 ms is the failure threshold. This is not hard real-time (sub-millisecond), nor is it eventual-consistency real-time (seconds). It is the latency at which an interactive UI feels live.

### 1.2 The SLA Per Surface

| Surface | Median latency | p95 latency |
|---|---|---|
| Job-card state change (workshop board) | < 100 ms | < 300 ms |
| Customer-portal status update | < 200 ms | < 800 ms |
| Workshop calendar update | < 200 ms | < 500 ms |
| Inventory stock change | < 300 ms | < 1 s |
| Payment confirmation | < 500 ms | < 2 s |
| Chat message delivery | < 150 ms | < 500 ms |
| Notification delivery (in-app) | < 200 ms | < 1 s |

The payment-confirmation latency is allowed to be higher because the source-of-truth is the payment gateway webhook, which can have its own latency.

### 1.3 The Connection Volume

At peak, SalisAuto sustains:

- ~3,500 simultaneous WebSocket connections (one per active user across all garages).
- ~12,000 messages per second across all rooms.
- Burst of ~50,000 messages per second during the Sunday-morning workshop-board refresh.

These numbers shape the architectural choices.

## 2. Why WebSocket-First With Polling Fallback

### 2.1 The Comparison

| Approach | Pros | Cons |
|---|---|---|
| Long-polling | Works everywhere; simple | High overhead; latency floor; doesn't scale well |
| Server-Sent Events (SSE) | One-way push; HTTP-compatible | One-way only; no native browser reconnection in some browsers |
| WebSocket | Full duplex; low overhead; scales | Connection-state complexity; some proxy issues |
| WebTransport | Modern; multi-stream; UDP-based | Browser support still incomplete in 2026 |

SalisAuto chooses WebSocket-first because the bidirectional nature is required (the client sends events too — chat messages, presence updates, action acknowledgements) and the low overhead is essential at the connection-volume target.

Long-polling is retained as a fallback for environments where WebSocket cannot connect (corporate proxies that strip WebSocket headers, severely restricted mobile networks). The fallback is transparent — Socket.IO handles the protocol negotiation.

### 2.2 The HTTP/2 vs HTTP/1.1 Consideration

The WebSocket upgrade originates over HTTP. The team uses HTTP/2 at the load balancer (with HTTP/1.1 fallback). HTTP/2's connection multiplexing reduces the impact of the WebSocket upgrade on the underlying TCP connection.

## 3. Socket.IO Setup and the Redis Adapter

### 3.1 Why Socket.IO

SalisAuto considered raw `ws` (which the canonical architecture document mentions) versus Socket.IO. The team chose Socket.IO for the following reasons:

- **Automatic protocol negotiation** with polling fallback.
- **Built-in reconnection logic** with exponential backoff.
- **Room model** for fan-out (which would otherwise need to be implemented).
- **Native acknowledgements** (`emit-with-ack`) for request-response patterns.
- **Multi-instance scalability** via the Redis adapter.
- **Mature ecosystem** with battle-tested client libraries for browsers and React Native.

The trade-off is a heavier on-the-wire protocol and a heavier client library (40 KB gzipped, compared to ~5 KB for raw `ws`). The team considers this a worthwhile trade-off.

### 3.2 The Server Setup

```typescript
// server/realtime/socket-server.ts
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';

const pubClient = new Redis(process.env.REDIS_REALTIME_URL);
const subClient = pubClient.duplicate();

export function attachSocketIO(httpServer: import('http').Server) {
  const io = new Server(httpServer, {
    path: '/ws',
    cors: {
      origin: process.env.ALLOWED_ORIGINS?.split(',') ?? [],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingInterval: 25000,
    pingTimeout: 20000,
    connectTimeout: 30000,
    maxHttpBufferSize: 1e6,
  });

  io.adapter(createAdapter(pubClient, subClient));

  io.use(authenticateSocket);          // JWT verification
  io.use(joinTenantRoom);              // Auto-join the garage room
  io.use(loadUserContext);             // Attach user, role, branch

  io.on('connection', (socket) => {
    onConnect(socket);
    socket.on('disconnect', () => onDisconnect(socket));
    socket.on('error', (err) => onError(socket, err));

    // Domain event handlers
    socket.on('job-card:subscribe', (data, ack) => subscribeJobCard(socket, data, ack));
    socket.on('job-card:unsubscribe', (data, ack) => unsubscribeJobCard(socket, data, ack));
    socket.on('chat:send', (data, ack) => sendChat(socket, data, ack));
    socket.on('presence:set', (data, ack) => setPresence(socket, data, ack));
  });

  return io;
}
```

### 3.3 The Redis Adapter

The `@socket.io/redis-adapter` lets multiple Node instances share the same Socket.IO state. When one instance emits an event to a room, the adapter publishes to Redis; all other instances subscribe and re-emit to their connected clients in the room.

Without the adapter, each Node instance would have an isolated set of rooms — a job-card update emitted from instance A would not reach a client connected to instance B.

The team uses a dedicated Redis cluster for realtime (separate from the data cache and the queue) to isolate the workload — realtime traffic is bursty and high-volume; isolating it prevents collateral damage.

### 3.4 Sticky Sessions vs Round-Robin

WebSocket connections can be balanced round-robin (no sticky required) thanks to the Redis adapter — any instance can serve any client. The team configures the ALB for round-robin to spread load evenly.

If long-polling fallback is in use, sticky sessions are required (polling requires successive requests to land on the same instance). The team uses cookie-based stickiness as a fallback for polling-mode clients.

## 4. The Room Model — Per-Garage, Per-User, Per-Entity

### 4.1 Room Hierarchy

Every connection is auto-joined to a hierarchy of rooms:

```
garage:<garageId>                  # All users in this garage
garage:<garageId>:role:<role>      # All users in this garage with this role
garage:<garageId>:branch:<branchId># All users in this garage and branch
user:<userId>                       # This specific user (one room per user)
entity:job-card:<jobCardId>         # Subscribers of a specific job card
entity:vehicle:<vehicleId>          # Subscribers of a specific vehicle
entity:customer:<customerId>        # Subscribers of a specific customer
chat:<conversationId>               # Chat conversation participants
```

A service advisor connecting to garage `g_07b3` as user `u_456` with role `service-advisor` in branch `b_001` would join:

```
garage:g_07b3
garage:g_07b3:role:service-advisor
garage:g_07b3:branch:b_001
user:u_456
```

When they open a job-card detail page, the frontend emits `job-card:subscribe`, which adds the connection to `entity:job-card:jc_789`. When they navigate away, the frontend emits `job-card:unsubscribe`.

### 4.2 Fan-Out Strategy via Rooms

When a job card's state changes, the emission strategy is:

```typescript
io.to(`entity:job-card:${jobCardId}`)
  .to(`garage:${garageId}:branch:${branchId}`)
  .emit('job-card:state-changed', payload);
```

The emission reaches anyone subscribed to that specific job card plus anyone watching the workshop-board for that branch.

### 4.3 Room Membership Limits

Socket.IO rooms have no hard limit, but the team monitors. A room with 200+ members is unusual and warrants investigation (a junior user opening every job card? a leaked subscription on the frontend?).

### 4.4 Cross-Garage Rooms — Carefully

Some rooms span garages (a white-label tenant supervisor watching all of their sub-garages, an enterprise corporate-level user watching all branches). These rooms are explicitly opted-in and audited.

## 5. Presence and Heartbeat

### 5.1 The Presence Model

Each connected user has a presence state: `online`, `away`, `busy`, `offline`. Presence is computed from connection state plus user-initiated changes.

```typescript
type PresenceState = 'online' | 'away' | 'busy' | 'offline';

interface Presence {
  userId: string;
  state: PresenceState;
  lastSeenAt: number;
  branchId?: string;
  currentJobCardId?: string;
}
```

When a user connects, their presence is set to `online` (or whatever they had as their explicit override). When they disconnect, presence transitions to `offline` after a grace period. When they idle (no client activity for two minutes), presence transitions to `away`.

### 5.2 Heartbeat

Socket.IO's built-in ping/pong (configured: 25-second interval, 20-second timeout) handles low-level liveness. If three pings are missed, the connection is considered dead and disconnected.

The application layer adds a heartbeat metric: every minute, each connection emits its `currentJobCardId` and other context. This drives the workshop manager's "who's working on what" panel.

### 5.3 Presence Storage

Presence is stored in Redis with a TTL:

```
key: presence:user:<userId>
value: { state, lastSeenAt, branchId, currentJobCardId }
ttl: 5 minutes
```

The TTL acts as automatic cleanup — if a connection drops without a clean disconnect, the presence entry expires.

### 5.4 Presence Fan-Out

Presence changes are emitted to the garage room:

```typescript
async function onPresenceChange(socket: Socket, newState: PresenceState) {
  const presence = await updatePresence(socket.data.userId, newState);
  io.to(`garage:${socket.data.garageId}`).emit('presence:updated', presence);
}
```

For very large garages (200+ active users), the team segments presence updates to reduce noise — only branch peers see branch-level presence; everyone sees garage-level aggregate ("17 staff online").

## 6. Event Taxonomy

### 6.1 The Naming Convention

Every event follows the convention:

```
<domain>:<event-type>[:<modifier>]

Examples:
  job-card:created
  job-card:state-changed
  job-card:assigned
  job-card:deleted
  customer:arrived
  customer:left
  payment:initiated
  payment:succeeded
  payment:failed
  inventory:stock-changed
  inventory:reorder-required
  zatca:submitted
  zatca:acknowledged
  zatca:rejected
  chat:message-sent
  chat:message-read
  presence:updated
  notification:created
```

The domain-event-modifier triple is consistent everywhere — frontend, backend, mobile, integration partners.

### 6.2 The Canonical Event Catalogue

The team maintains an event catalogue (`shared/events/catalogue.ts`) that types every event:

```typescript
// shared/events/catalogue.ts

export interface JobCardCreatedEvent {
  domain: 'job-card';
  type: 'created';
  garage_id: string;
  job_card_id: string;
  customer_id: string;
  vehicle_id: string;
  created_by: string;
  created_at: string;  // ISO 8601
  trace_id?: string;
}

export interface JobCardStateChangedEvent {
  domain: 'job-card';
  type: 'state-changed';
  garage_id: string;
  job_card_id: string;
  from_state: JobCardState;
  to_state: JobCardState;
  changed_by: string;
  changed_at: string;
  notes?: string;
  trace_id?: string;
}

export interface PaymentSucceededEvent {
  domain: 'payment';
  type: 'succeeded';
  garage_id: string;
  payment_id: string;
  invoice_id: string;
  amount_minor_units: number;
  currency: 'SAR' | 'AED' | 'KWD' | 'USD';
  provider: 'stripe' | 'tabby' | 'tamara' | 'paypal' | 'cash';
  trace_id?: string;
}

// ... ~100 event types
```

The shared types ensure that frontend, backend, and tests agree on the event shape.

### 6.3 The Required Fields

Every event carries:

- `domain`, `type` — taxonomy.
- `garage_id` — tenant identifier.
- `trace_id` — OpenTelemetry trace ID for correlation.
- A timestamp (ISO 8601).
- The entity ID(s) the event concerns.

The `trace_id` propagation means an engineer can follow an event from the originating user action through to the resulting UI updates on every connected client.

### 6.4 Versioning Events

Events are versioned by addition, not modification. To change the shape of an event:

1. Add the new fields as optional. Deploy both producer and consumer to write/read the new fields.
2. Verify all consumers handle the new fields.
3. Make fields required if needed in a follow-up release.
4. To remove a field, deprecate over multiple releases.

Renaming a field is the same as adding a new field and deprecating the old.

## 7. Fan-Out Patterns

### 7.1 The Fan-Out Architecture

```
   ┌─────────────────────────────────────┐
   │  Event Source                        │
   │  (API endpoint, queue worker,        │
   │   webhook, scheduled job)            │
   └────────────────┬────────────────────┘
                    │
                    ▼
   ┌─────────────────────────────────────┐
   │  Event Bus                           │
   │  (Redis Streams)                     │
   └────────────────┬────────────────────┘
                    │
        ┌───────────┼───────────┐
        ▼           ▼           ▼
   ┌─────────┐ ┌─────────┐ ┌─────────┐
   │  WS     │ │ Worker  │ │ External │
   │  Fan-Out│ │ Consumer│ │ Webhook  │
   │  to     │ │ (queue) │ │ Dispatcher│
   │ clients │ │         │ │          │
   └─────────┘ └─────────┘ └─────────┘
```

The event bus (Redis Streams) is the canonical event log. Multiple consumers process events:

- **WS Fan-Out** — emits to connected Socket.IO clients in the relevant rooms.
- **Worker consumer** — runs side effects (sending an SMS, updating a search index, sending an email).
- **External webhook dispatcher** — delivers events to external integrators (a customer's ERP receiving job-card state changes via webhook).

### 7.2 Why Redis Streams Not Pub/Sub

Redis pub/sub is fire-and-forget — a subscriber that's not connected loses the message. Redis Streams (since Redis 5.0) is durable and supports consumer groups, exactly-once semantics, and replay. SalisAuto uses Streams for the canonical event bus and pub/sub only for the Socket.IO adapter's transient cross-instance messaging.

### 7.3 The Consumer Group Pattern

Each consumer (the WS fan-out, the worker pool, the webhook dispatcher) is a consumer group. Redis Streams guarantees that each event is delivered to one consumer in each group:

```typescript
import { Redis } from 'ioredis';
const redis = new Redis(process.env.REDIS_STREAMS_URL);

async function consumeEvents(groupName: string, consumerId: string) {
  while (true) {
    const events = await redis.xreadgroup(
      'GROUP', groupName, consumerId,
      'BLOCK', 5000,
      'COUNT', 100,
      'STREAMS', 'events', '>'
    );

    if (!events) continue;

    for (const [, entries] of events) {
      for (const [id, fields] of entries) {
        try {
          await handleEvent(deserialise(fields));
          await redis.xack('events', groupName, id);
        } catch (err) {
          logger.error({ err, id }, 'Event handler failed');
          // Leave unacked; will be re-delivered after pending timeout
        }
      }
    }
  }
}
```

### 7.4 The Fan-Out to WebSocket Clients

The WS fan-out consumer reads events and emits them to the relevant Socket.IO rooms:

```typescript
async function handleWebSocketFanOut(event: DomainEvent) {
  const rooms = computeRoomsForEvent(event);
  for (const room of rooms) {
    io.to(room).emit(`${event.domain}:${event.type}`, event);
  }
}

function computeRoomsForEvent(event: DomainEvent): string[] {
  const rooms: string[] = [];

  // Garage-wide events
  if (event.audience === 'garage') {
    rooms.push(`garage:${event.garage_id}`);
  }

  // Branch-scoped events
  if (event.branch_id) {
    rooms.push(`garage:${event.garage_id}:branch:${event.branch_id}`);
  }

  // Entity-specific events
  if (event.entity_id) {
    rooms.push(`entity:${event.entity_type}:${event.entity_id}`);
  }

  // Role-targeted events
  if (event.target_roles) {
    for (const role of event.target_roles) {
      rooms.push(`garage:${event.garage_id}:role:${role}`);
    }
  }

  // Specific user
  if (event.target_user_id) {
    rooms.push(`user:${event.target_user_id}`);
  }

  return rooms;
}
```

The deduplication is implicit: Socket.IO will not emit the same event twice to the same socket even if it's in multiple matching rooms.

### 7.5 The Webhook Dispatcher

External integrators (an enterprise customer's ERP, a partner's fleet-management platform) receive events via webhook. The webhook dispatcher consumer:

```typescript
async function handleWebhookDispatch(event: DomainEvent) {
  const subscriptions = await getWebhookSubscriptionsForGarage(event.garage_id);
  const matching = subscriptions.filter(s => matchesEvent(s.filter, event));

  for (const subscription of matching) {
    await webhookDeliveryQueue.add('deliver-webhook', {
      url: subscription.url,
      secret: subscription.secret,
      event,
      attempt: 1,
    }, {
      attempts: 5,
      backoff: { type: 'exponential', delay: 5000 },
    });
  }
}
```

The actual HTTP delivery happens via the BullMQ retry mechanism with exponential backoff (5 s, 25 s, 2 min, 10 min, 50 min). A failing webhook does not block other consumers.

### 7.6 Webhook Signature

Webhook deliveries are signed using HMAC-SHA256 over the payload, with the subscription's secret. The signature is sent in an `X-SalisAuto-Signature` header. The receiving system verifies before processing. This is the same pattern Stripe uses; it is familiar to enterprise integrators.

## 8. Reconnection Logic and Resilience

### 8.1 Client-Side Reconnection

Socket.IO's client handles reconnection automatically:

```typescript
const socket = io('wss://api.salisauto.com', {
  path: '/ws',
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 30000,
  randomizationFactor: 0.5,
  auth: {
    token: () => getJwtToken(),
  },
});
```

The exponential backoff means a brief outage produces a quick reconnect, while a longer outage spaces out attempts to avoid stampede.

### 8.2 The Reconnection Auth Refresh

If the JWT token expires while the connection is down, reconnection will fail with an auth error. The client's `auth: { token: () => getJwtToken() }` runs on every reconnection attempt, fetching a fresh token (refreshing if needed) before retrying.

### 8.3 The Missed-Events Problem

If a client disconnects for 30 seconds and reconnects, what happens to the events emitted during the gap? Two strategies:

**Strategy A — Replay from Streams.** The client remembers the last event ID it received and requests a replay on reconnect:

```typescript
socket.emit('replay', { since: lastEventId }, (events) => {
  for (const event of events) {
    dispatchEvent(event);
  }
});
```

The server reads from the Redis Stream starting at the requested ID and replays the events the client missed. Replay is bounded (max 500 events; longer gaps trigger a full state refresh).

**Strategy B — Full state refresh.** For state-driven UIs (the job-card board, the calendar), the client triggers a full refetch of the current state on reconnect. This is simpler than replay but more expensive.

SalisAuto uses Strategy A for chat (where missing messages would be bad) and Strategy B for boards (where the current state is more important than every transition).

### 8.4 Server-Side Resilience

The Socket.IO server is stateless beyond what's in Redis. A server instance can be terminated; clients will reconnect to a different instance and pick up where they left off.

Rolling restarts of the WS fleet are routine; the team enforces a 30-second grace period for in-flight messages to drain.

## 9. Backpressure and Rate Limiting

### 9.1 Server-to-Client Backpressure

A slow client (poor network, large screen with many subscriptions) can accumulate a queue of unsent messages on the server. Socket.IO has built-in queueing; the team caps the queue at 1,000 messages per socket. Beyond that, the server disconnects the slow client with a backpressure error, forcing reconnection.

### 9.2 Client-to-Server Rate Limiting

To prevent a malicious or buggy client from flooding the server, every client connection has a per-event rate limit:

```typescript
const eventLimiters = {
  'chat:send': new RateLimiter({ tokensPerInterval: 30, interval: 'minute' }),
  'presence:set': new RateLimiter({ tokensPerInterval: 6, interval: 'minute' }),
  'job-card:subscribe': new RateLimiter({ tokensPerInterval: 60, interval: 'minute' }),
};

function rateLimitMiddleware(eventType: string, socket: Socket): boolean {
  const limiter = eventLimiters[eventType];
  if (!limiter) return true;
  if (limiter.tryConsume(`${socket.data.userId}:${eventType}`)) return true;
  socket.emit('error', { type: 'rate-limit', event: eventType });
  return false;
}
```

### 9.3 Per-Tenant Connection Cap

Each garage has a connection cap based on tier:

- Standard tier: 50 simultaneous connections.
- Premium tier: 200 simultaneous connections.
- Enterprise tier: 1,000 simultaneous connections (negotiable).

Hitting the cap returns a connection error with a clear message; the cap is logged and surfaces to garage admins.

## 10. Security on the Realtime Tier

### 10.1 Authentication

Every WebSocket connection requires a valid JWT in the auth handshake. The JWT is verified on connect (via the same `verifyJwt` middleware as HTTP requests). An invalid or expired token rejects the connection.

### 10.2 Authorization

After authentication, the connection is constrained to the tenant rooms the user has access to. A user from garage A cannot subscribe to garage B's rooms even with a hand-crafted client — the room-join middleware enforces tenancy.

Role-based authorization applies to specific events: a junior service advisor cannot emit `job-card:approve` (which is reserved for senior service advisors and managers).

### 10.3 Per-Message Authorization

For high-sensitivity events (payment, ZATCA, payroll), each emission is re-authorized server-side. A malicious client cannot inject a `payment:succeeded` event into the stream — the server only emits these events, never accepts them.

### 10.4 PII in Realtime Events

The same redaction rules as logs apply. Customer phone numbers and emails are not included in event payloads unless the receiving client is authorized to see them. Payment-card data is never in event payloads (PCI-DSS).

### 10.5 DDoS Mitigation

The connection initiation is rate-limited by IP at the load balancer (50 connections per IP per minute). Behind this is the per-tenant cap above.

## 11. Observability of the Realtime Tier

### 11.1 Connection Metrics

- `ws_connections_active` — gauge, labelled by garage_tier.
- `ws_connections_opened_total` — counter.
- `ws_connections_closed_total` — counter, labelled by reason.
- `ws_messages_sent_total` — counter, labelled by event_type.
- `ws_messages_received_total` — counter, labelled by event_type.
- `ws_message_size_bytes` — histogram.
- `ws_room_size` — histogram (size of rooms when events emit).
- `ws_event_handler_duration_seconds` — histogram.

### 11.2 End-to-End Latency Tracking

A synthetic test runs continuously: a canary user emits a `ping` event, the server emits a `pong` back, and the round-trip is measured. The metric is the realtime tier's SLI.

For production traffic, events are timestamped at emission and at delivery (the client-side metric reports back to the server). The end-to-end latency from "DB write" to "browser receives event" is tracked.

### 11.3 Per-Tenant View

The observability dashboard supports drilling into a specific tenant: how many connections, what's the room topology, what's the event rate, what's the median round-trip. This is invaluable when investigating a customer-reported issue.

### 11.4 Stream Lag Monitoring

Redis Streams' consumer group has a `pending` count — events received but not yet acked. The team alerts when pending count for any consumer group exceeds 10,000 (suggests a stuck consumer).

## 12. Use Cases

### Use Case 1 — Job-Card Board With Five Concurrent Users

A workshop manager opens the job-card board. Four service advisors and three technicians have it open in parallel. A technician transitions a job card from "Diagnosing" to "Awaiting Approval." The DB write happens (15 ms). The event is published to the Redis Stream (3 ms). The WS fan-out consumer reads it (5 ms). The event is emitted to the branch room (`garage:g_07b3:branch:b_001`). All eight clients receive the event within 80 ms median; the card animates from one column to another. The service advisor begins the customer-approval call within seconds.

### Use Case 2 — Customer Portal Status Update

A customer drops off their vehicle for service. The service advisor creates the job card. As the technician begins work, the customer's portal session receives `job-card:state-changed` events with progress updates. The customer, sitting at a coffee shop, watches the status move from "Received" → "Diagnosing" → "Awaiting Approval" — and at that point, the customer sees a notification, taps it, sees the proposed estimate, and approves it. No phone call needed.

### Use Case 3 — Payment Confirmation Flow

A customer at the cashier pays via Tabby. The Tabby webhook fires to SalisAuto. The webhook handler verifies the signature, updates the invoice record, and publishes `payment:succeeded`. The cashier's screen, the customer's portal, and the manager's dashboard all see the confirmation within 500 ms. The cashier hands the keys back; the manager's daily revenue counter increments; the customer's portal shows the receipt.

### Use Case 4 — Reconnection After Tunnel

A technician is on Wi-Fi in the workshop, with the iPad showing the job-card board. They walk into the parts storage area, which has poor Wi-Fi. The connection drops. Socket.IO begins exponential backoff. Two minutes later, the technician walks back; Wi-Fi recovers. The client reconnects, requests a replay of missed events. The server delivers the seven events that happened in the gap. The board updates to current state. The technician didn't notice the disconnect.

### Use Case 5 — Enterprise Customer Webhook Integration

An enterprise customer (a multi-branch dealer-service group) has integrated SalisAuto into their internal data warehouse via webhooks. Every job-card creation, state change, and invoice generation fires a webhook to their ETL endpoint. The webhook dispatcher processes 2,400 webhooks per day for this customer; the average delivery latency is 1.2 seconds end-to-end; the failure rate is 0.04% (transient receiving-end errors, all retried successfully).

## 13. Related Topics

- `00_theme_overview.md` — Operational SLA context.
- `02_observability_architecture.md` — Realtime metrics integration.
- `04_caching_strategy.md` — Redis as the shared infrastructure.
- `07_api_versioning_strategy.md` — Event versioning.
- `08_infrastructure_as_code.md` — Redis cluster provisioning.
- `_TOPIC_FULL/04_platform_architecture.md` — Architecture context.

## 14. Sources

- Socket.IO documentation (2025).
- Redis Streams documentation (2025).
- *Designing Data-Intensive Applications.* Martin Kleppmann. O'Reilly, 2017.
- *Building Event-Driven Microservices.* Adam Bellemare. O'Reilly, 2020.
- RFC 6455 — The WebSocket Protocol.
- WebTransport and HTTP/3 draft specifications (2024–2025).
- Internal: `_TOPIC_FULL/04_platform_architecture.md`.

## 15. Audiences

- **Backend engineers** — primary owners of the realtime tier.
- **Frontend engineers** — client-side connection and event handling.
- **Mobile engineers** — React Native socket client and offline-replay.
- **SRE engineers** — operational interfaces.
- **Integration partners** — webhook patterns.
- **Enterprise prospects' technical reviewers** — realtime architecture evidence.
