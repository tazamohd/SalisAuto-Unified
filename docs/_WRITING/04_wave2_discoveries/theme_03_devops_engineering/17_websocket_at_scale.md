# WebSockets at Scale — Socket.IO, Redis Adapter, Sticky Sessions, and Connection Management at SalisAuto

**Document type:** Engineering practice deep dive
**Audience:** Real-time engineers, platform engineers, SRE, senior backend engineers, tech leads
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/04_platform_architecture.md`, `_TOPIC_FULL/20_real_time_subsystem.md`

---

## Executive Summary

WebSocket connections power the real-time surfaces of SLIS-GMS — workshop floor dashboards updating as job cards move, technician mobile apps receiving dispatch notifications, customer portals showing live service progress, and the admin tooling reflecting platform-state changes as they happen. Running WebSockets at scale is materially different from running HTTP at scale: connections are long-lived (hours, not milliseconds), they consume memory continuously, they require sticky-session affinity or a distributed message bus, they fail in modes (network blips, mobile-network transitions, NAT timeouts) that demand robust client-side reconnection, and they create operational hazards (event loops blocked by chatty clients, memory leaks from un-cleaned-up listeners) that ambush teams that have only run HTTP. This document specifies the SalisAuto Socket.IO architecture, the Redis-adapter scale-out pattern, sticky-session enforcement, reconnection discipline, memory profile management, and the operational practices that keep the WebSocket tier reliable at platform scale.

---

## Table of Contents

1. The SalisAuto WebSocket Architecture
2. Socket.IO as the Real-Time Foundation
3. The Redis Adapter and Horizontal Scale
4. Sticky Sessions and Load-Balancer Configuration
5. Client Reconnection and Resilience Patterns
6. Memory Profile and Connection-per-Instance Economics
7. Operational Discipline and Anti-Patterns
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. The SalisAuto WebSocket Architecture

The real-time tier runs as a separate service from the main HTTP API. The separation has several benefits: WebSocket workload characteristics (long-lived connections, memory-heavy, event-loop-sensitive) are different from HTTP characteristics, and mixing them creates resource-contention hazards. Independent scaling lets the team scale connections without scaling HTTP capacity that doesn't need it.

The tier runs Node.js with Socket.IO 4.x, behind AWS Application Load Balancer with WebSocket support enabled and sticky-session affinity configured. Horizontal scale is achieved through the Redis adapter, which propagates Socket.IO events across server instances via Redis Pub/Sub. Persistent state (subscription rooms, presence) lives in Redis where it is accessible across the cluster.

The architecture supports approximately 12,000 concurrent connections per Node.js instance with the current configuration. The cluster scales linearly up to roughly 8 instances before Redis becomes the bottleneck for high-broadcast scenarios. Beyond that point, the team's pattern is to shard connections by tenant — each tenant cohort lives on its own dedicated cluster.

```
+--------------------------------------------------------------+
|             SalisAuto Real-Time Tier Architecture            |
+--------------------------------------------------------------+
|                                                              |
|  Client (Browser / Mobile App)                               |
|       |                                                      |
|       v (WebSocket with sticky-session cookie)               |
|  AWS Application Load Balancer                               |
|       |                                                      |
|       v (sticky routing per cookie)                          |
|  Node.js Socket.IO Instance (12K conns max)                  |
|       |                                                      |
|       v (Redis Pub/Sub)                                      |
|  Redis Adapter (handles inter-instance event propagation)    |
|       |                                                      |
|       v                                                      |
|  Other Socket.IO Instances (peers in the cluster)            |
|                                                              |
|  Backend services emit events via Redis publisher            |
|  Socket.IO instances consume, filter by room/tenant, push    |
|  to subscribed clients                                       |
|                                                              |
+--------------------------------------------------------------+
```

## 2. Socket.IO as the Real-Time Foundation

The team chose Socket.IO over raw WebSocket for the operational features it provides: transport fallback (long-polling for environments where WebSocket is blocked), automatic reconnection with backoff, room and namespace abstractions for subscription management, acknowledgement callbacks for delivery confirmation, and the binary-protocol support that reduces bandwidth for chatty applications.

The trade-off is operational complexity. Socket.IO is not a plain WebSocket — it has its own framing protocol, its own handshake, its own connection-lifecycle events. Debugging requires Socket.IO-aware tools. The team accepted this trade-off because the operational features paid for themselves in reliability.

Namespace and room discipline:

- One Socket.IO namespace per major application domain (workshop floor, customer portal, admin tooling).
- Rooms scoped by tenant_id at minimum; many rooms further scoped by entity (e.g., `tenant:42:job-card:9876`).
- Subscription model: clients join rooms based on what they currently view; clients leave rooms when navigating away.
- Server-side authorisation on every room join — the server validates the client's tenant and role against the room's scope before accepting the join.

The protocol-level discipline prevents the noisy-room pattern where unauthorised clients silently subscribe to events they shouldn't see, and prevents the memory-leak pattern where clients stay subscribed to rooms after their UI has navigated away.

## 3. The Redis Adapter and Horizontal Scale

The Socket.IO Redis adapter (`@socket.io/redis-adapter`) propagates broadcasts across server instances via Redis Pub/Sub. When server A emits to room `tenant:42:job-card:9876`, the adapter publishes to Redis; every server in the cluster receives the event and delivers it to its locally-connected clients in that room.

The architectural implication: a broadcast to a room with N subscribers spread across M servers fans out into M Redis Pub/Sub messages, each delivered to its respective server, each then fanning out to its local subscribers. Redis throughput is the system-level scale ceiling for broadcast traffic.

Redis configuration for the adapter:

- Redis cluster mode is not currently used (the team uses Redis Sentinel for high availability with replication).
- Memory provisioned for adapter overhead — Pub/Sub uses transient memory but spikes during fan-out.
- Network bandwidth is the hidden capacity constraint — high-rate broadcast traffic saturates network before CPU or memory.
- Monitoring on Redis CPU, memory, network, and Pub/Sub command rate.

The team's broadcast-budget discipline: every broadcast pattern is reviewed for fan-out cost before deployment. A broadcast to all clients in a tenant is acceptable for low-frequency events; a broadcast to all clients in a tenant on every job-card update is a system-killing pattern that the discipline catches.

| Broadcast Pattern | Frequency | Cluster Impact | Approval Required |
|---|---|---|---|
| Per-job-card events to subscribed clients only | High | Low (room-scoped) | Standard review |
| Per-tenant events to all tenant clients | Low (admin notifications) | Medium | Standard review |
| Cross-tenant events (platform-wide announcement) | Very rare | High | Architectural approval |
| Per-second telemetry to all clients | Forbidden | System-killing | Rejected at design |

## 4. Sticky Sessions and Load-Balancer Configuration

WebSocket connections are stateful — once a connection is established to server instance A, all subsequent messages on that connection go to A. The load balancer must respect this. AWS ALB supports sticky sessions via the `AWSALB` cookie; the team enables sticky sessions on the WebSocket target group with the appropriate session duration.

Sticky sessions interact with deployment. When a Socket.IO instance is replaced (during a deployment), its connected clients are forcibly disconnected. Clients' reconnection logic re-establishes connections — to different server instances. The deployment pattern is therefore rolling with controlled connection-drain windows: each instance drains connections gracefully (server stops accepting new connections, emits a disconnect notice to existing connections allowing graceful client-side closure, waits for connections to close or hits a timeout, then terminates).

The drain window is 60 seconds by default with a 120-second timeout. The window is long enough to let clients receive the disconnect notice and reconnect during the controlled window; short enough that deployment time stays manageable. The deployment automation orchestrates the drain window per instance to avoid the all-at-once disconnect pattern that would create a reconnection storm.

Sticky session interaction with autoscaling: scale-up adds new instances which start accepting new connections immediately. Scale-down triggers the drain pattern on instances marked for termination. The team's autoscaling configuration has conservative scale-down thresholds and longer cool-down periods than the HTTP tier — connection churn from over-eager scaling is more disruptive than over-provisioned capacity.

## 5. Client Reconnection and Resilience Patterns

WebSocket connections fail. Mobile clients change networks (Wi-Fi to 5G transition), corporate proxies kill long-lived connections at NAT timeouts, server deployments trigger orderly disconnects, intermittent network issues drop connections. The client must reconnect reliably.

Socket.IO's built-in reconnection covers basic cases. The team configures it explicitly: initial reconnection delay 1 second, max reconnection delay 30 seconds, randomisation factor 0.5 (to avoid thundering-herd reconnection after server restart), unlimited reconnection attempts (the client keeps trying until it succeeds or the application closes).

Beyond Socket.IO's default reconnection, the team's client-side practice:

- On reconnection, re-subscribe to all rooms the client had before the disconnect.
- On reconnection, request any missed events for the period of disconnection (server-side event journal supports this for critical event types).
- On reconnection, validate session authentication — if the session expired during disconnect, prompt re-auth.
- Detect "soft disconnect" (TCP connection still up but server unresponsive) via heartbeat ping with timeout.

The server-side support:

- Session reattachment via stable session IDs — when a client reconnects, the server matches the session to the prior connection's state.
- Bounded event journal per session for the missed-events case (server holds last N events per session for replay).
- Reconnection rate limiting per source IP to prevent reconnection storms from misbehaving clients.

## 6. Memory Profile and Connection-per-Instance Economics

Each Socket.IO connection consumes memory in several places: the WebSocket frame buffer, the Socket.IO protocol state, the application-tier session state, and any event-listener closures the application has registered. The team measured the per-connection memory at approximately 80-120 KB depending on the client's room-membership and message buffer.

Per-instance capacity is bounded by the smaller of: memory available (per-connection memory × max connections), CPU (event-loop saturation under load), and network (bandwidth for inbound + outbound). The team's instances are sized for memory as the binding constraint at typical workloads.

Memory leak vigilance is critical. Common leak patterns the team has seen:

- Event listeners attached to long-lived objects without corresponding removal on disconnect.
- Per-connection cache entries (subscription lists, ACL lookups) not cleared on disconnect.
- Closure references capturing large objects that should have been garbage-collected.
- Room-membership records persisting after rooms emptied.

The team runs memory profiling in pre-production with realistic connection workloads, comparing baseline memory at the start of a 24-hour test to memory at the end. A growing memory profile under steady-state load indicates a leak. Leaks identified in pre-production block deployment.

| Per-Connection Cost | Typical Value | Notes |
|---|---|---|
| WebSocket frame buffer | 16-32 KB | Per Node.js WebSocket library defaults |
| Socket.IO protocol state | 8-12 KB | Connection metadata, room membership |
| Application session state | 24-48 KB | User identity, tenant, role, current views |
| Event listener closures | 12-24 KB | Per-handler closure size |
| **Total per connection** | **80-120 KB** | Typical |

## 7. Operational Discipline and Anti-Patterns

The team's operational discipline:

- Connection counts visible per instance, per cluster, per tenant.
- Broadcast volume tracked per room pattern.
- Disconnect rates monitored — sudden spikes indicate server-side issue or upstream network event.
- Reconnect storm detection — sudden surge in connection establishments triggers alert.
- Event-loop lag monitoring — sustained lag indicates the instance is saturated.

Anti-patterns the team forbids:

- **Synchronous database calls on the WebSocket message handler.** Blocks event loop, degrades all connections on that instance.
- **Unbounded room broadcasts.** A broadcast to "everyone in tenant X" without subscription discipline can fan out to thousands of clients.
- **Storing per-connection caches that grow unboundedly.** Subscription lists, recent-event history must have explicit size bounds.
- **Trusting client-supplied tenant or authorisation context.** Server validates every message against the connection's authenticated identity.
- **Long-running CPU work on the WebSocket thread.** Heavy computation goes to a worker thread or a different service.

## 8. Use Cases

**Use Case 1 — Workshop Floor Live Dashboard.** Workshop floor displays show job cards moving through stages in real time. Each display subscribes to its workshop's room; backend job-card transitions emit room-scoped events; the display updates instantly. With 60 workshops live across the platform and average 4 displays per workshop, the room-scoped broadcast pattern delivers updates with sub-100ms latency without overwhelming the cluster.

**Use Case 2 — Mobile Technician Dispatch.** Mobile technician apps maintain Socket.IO connections to receive dispatch notifications. The connection is per-technician; the room is `tenant:X:technician:Y`. When a dispatch is created, the backend emits to the room; the technician's app receives the notification within seconds even when the technician is on mobile data with intermittent connectivity. Reconnection on network transitions is transparent — the app re-subscribes and requests any missed dispatches.

**Use Case 3 — Cluster Scale-Out for Peak-Tenant Growth.** A large new tenant onboarded with 4,200 expected concurrent connections at peak. The team scaled the WebSocket cluster from 6 to 8 instances ahead of cutover, validated the broadcast capacity against the projected event rate, and ran a load test simulating the projected steady-state. The cutover proceeded with no real-time degradation; subsequent observation showed the cluster operating at 68% capacity at peak, leaving headroom for growth.

## 9. Related Topics

- Redis operations and Sentinel high availability
- AWS ALB WebSocket configuration
- Node.js performance and event-loop discipline
- Load testing and capacity planning (04_load_testing_capacity_planning.md)
- Blue-green and canary deployments (05_blue_green_canary_deployments.md)
- Monitoring and observability for real-time tiers

## 10. Sources

- Socket.IO official documentation
- AWS ALB WebSocket documentation
- Node.js performance best practices
- Redis Pub/Sub documentation
- WebSocket protocol RFC 6455
- SalisAuto internal real-time engineering practice documents

## 11. Audiences

- Real-time tier engineers
- Platform engineers operating the WebSocket cluster
- Mobile and web engineers building Socket.IO clients
- SRE on-call for real-time incidents
- Tech leads making real-time architecture decisions
- Engineering managers planning real-time capacity
