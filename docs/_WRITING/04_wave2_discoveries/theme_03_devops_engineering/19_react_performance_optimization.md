# React Performance Optimisation — Rendering, Memoisation, Code Splitting, and Vite-Specific Patterns at SalisAuto

**Document type:** Engineering practice deep dive
**Audience:** Frontend engineers, full-stack engineers, performance engineers, tech leads
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/19_frontend_architecture.md`, `_TOPIC_FULL/04_platform_architecture.md`

---

## Executive Summary

React performance is not magic; it is the cumulative consequence of deliberate decisions about component design, state ownership, render boundaries, memoisation, and asset delivery. A SalisAuto user — a service advisor handling six concurrent customer conversations, a workshop manager running the floor dashboard on a tablet over a building's Wi-Fi, a technician on a mobile device with patchy 5G — feels every wasted render, every dropped frame on a list scroll, every multi-second wait for a route to load. This document specifies the React performance practices the SalisAuto frontend team uses to deliver a UI that stays fast across the spectrum of devices and networks: the rendering model and how to reason about it, the memoisation patterns that pay off and those that don't, the code-splitting strategy that bounds initial-bundle size, the list-virtualisation practice for data-heavy surfaces, the Vite-specific build patterns, and the measurement discipline that turns "feels slow" into a number a team can act on.

---

## Table of Contents

1. The React Rendering Model
2. Component Design for Performance
3. Memoisation Patterns
4. Code Splitting and Lazy Loading
5. List Virtualisation
6. Vite-Specific Build Patterns
7. Measurement and the Performance Budget
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. The React Rendering Model

React's rendering model is the foundation; misunderstanding it produces the most expensive performance pitfalls. Key facts:

- A component re-renders when its state changes, when its parent re-renders, or when its context value changes.
- Re-rendering means re-executing the component function, not necessarily updating the DOM.
- React reconciles the new virtual-DOM output against the prior one, applying only the actual DOM differences.
- Re-rendering is cheap individually; cumulative re-rendering at high frequency or over deep trees is expensive.

The performance hazards emerge from:

- **Cascading re-renders** — a high-frequency state change at the top of the tree forces re-rendering of every descendant.
- **Inline object/array allocation** — creating new object/array references on every render breaks downstream memoisation.
- **Context overuse** — a context with many consumers triggers all of them on every value change.
- **Unnecessary effects** — `useEffect` running on every render when it should run on dependency change.

The team's mental model: think about where state lives and what depends on it. State at the top of the tree affecting one child should not live there — it should live closer to the consumer. State affecting many children that changes frequently might benefit from a state-management approach that bypasses the React render path (e.g., Zustand, Jotai) for the high-frequency portion.

## 2. Component Design for Performance

Component design is the first line of defence. A well-designed component is performant by default; a poorly-designed one requires memoisation gymnastics to be fast.

Principles:

- **Lift state only as far as it needs to go.** State affecting one subtree lives at the subtree root, not at the page root.
- **Compose small components.** Smaller components have smaller re-render boundaries.
- **Separate "what to render" from "what data to show".** A presentational component takes props; a container fetches data and passes it down.
- **Stable references for callbacks and objects passed as props.** Re-creating these every render breaks downstream memoisation.
- **Pass primitives where possible.** A primitive prop is value-comparable; an object prop is reference-comparable.

The team's anti-patterns:

- **Massive App component with all state.** Forces global re-renders. State should be distributed.
- **`useEffect` for everything.** Many use cases are derived state, event handlers, or refs — not effects.
- **Inline lambdas in JSX without memoisation.** `onClick={() => doThing(x)}` recreates the function every render.
- **Context with frequently-changing values.** Every consumer re-renders on every change.
- **Spreading large props.** Each spread is an object allocation; downstream comparison breaks.

A representative refactor: a `<JobCardList>` component that took 480ms to update on filter change was decomposed into `<JobCardListHeader>`, `<JobCardListFilters>`, `<JobCardListItems>`, and `<JobCardListFooter>`. The header and footer no longer re-rendered on filter change; the items re-rendered with their narrower state. Total update time dropped to 95ms.

## 3. Memoisation Patterns

`React.memo`, `useMemo`, and `useCallback` are the memoisation primitives. They are not free — each adds a comparison cost — but they're effective when used at the right boundaries.

The team's rules:

- **Memoise expensive components.** A component with substantial render cost benefits from `React.memo` when it receives stable props.
- **Memoise expensive computations.** `useMemo` for derived values that take meaningful time to compute.
- **Memoise callbacks passed to memoised components.** `useCallback` to keep referential stability of callbacks.
- **Do not blindly memoise everything.** Comparison cost can exceed render cost for simple components.

The pattern in practice:

```typescript
// Memoised list item: stable props, real render work
const JobCardListItem = React.memo(({ jobCard, onSelect }) => {
  return (
    // ... render the item
  );
});

// Parent: stable callback to preserve memo
const JobCardListItems = ({ jobCards }) => {
  const handleSelect = useCallback((id: string) => {
    // handle selection
  }, [/* stable deps */]);

  return jobCards.map(jc => (
    <JobCardListItem
      key={jc.id}
      jobCard={jc}
      onSelect={handleSelect}
    />
  ));
};
```

The `useMemo` pattern for expensive computations:

```typescript
const sortedFilteredCards = useMemo(() => {
  return jobCards
    .filter(card => matchesFilter(card, filter))
    .sort((a, b) => compareCards(a, b, sortKey));
}, [jobCards, filter, sortKey]);
```

The discipline: every memoisation is reviewed in code review for whether it actually pays off. The team has seen PRs with dozens of `useCallback` wrappers that did nothing because the consuming component wasn't memoised.

## 4. Code Splitting and Lazy Loading

Initial bundle size determines time-to-interactive. The team's bundle budget for the main web app: 350 KB gzipped for the initial route's JS. Anything beyond that requires explicit approval and a documented mitigation.

Code splitting strategies:

- **Route-level splitting.** Each route loads its own bundle. React Router v6 + React.lazy + Suspense fall-back.
- **Component-level splitting for heavy components.** Charts, rich-text editors, PDF renderers — all behind dynamic import.
- **Vendor chunk separation.** Stable vendor libraries (React, React DOM, design system) in a separate chunk for long-term caching.
- **Optional-feature splitting.** Features used by a minority of users not in the initial bundle.

The Suspense fall-back pattern:

```typescript
const ServiceOrderEditor = React.lazy(
  () => import('./ServiceOrderEditor')
);

function App() {
  return (
    <Suspense fallback={<RouteSkeleton />}>
      <Routes>
        <Route path="/service-orders/:id" element={<ServiceOrderEditor />} />
      </Routes>
    </Suspense>
  );
}
```

The team's measurement: lazy-loaded routes show their skeleton within 50ms; the actual component renders within 600ms on mid-tier devices over 4G. This is the bound the team has committed to and measures against in CI.

Pre-loading discipline: routes the user is likely to navigate to next are pre-loaded after the current route is interactive. The pre-loading uses idle-callback timing so it doesn't compete with current-route interactions. The pattern improves perceived navigation speed substantially.

| Asset Category | Bundle Budget (Gzipped) | Loading Strategy |
|---|---|---|
| Initial JS bundle | 350 KB | Synchronous, cached aggressively |
| Vendor chunk | 180 KB | Synchronous, long-term cache |
| Per-route chunk | 80 KB avg | Lazy, on navigation |
| Heavy feature chunk (e.g. chart library) | 220 KB | Lazy, on feature use |
| Initial CSS | 65 KB | Synchronous, critical |

## 5. List Virtualisation

Long lists are the most common React performance failure mode. Rendering 1,000 list items consumes substantial memory and update cost; rendering 10,000 is catastrophic. The fix is virtualisation — rendering only the items currently in or near the viewport.

The team uses `react-virtuoso` for the platform's data-heavy lists. The library handles dynamic item heights (common in the team's use cases where job cards have variable content), supports header/footer rendering, and supports keyboard navigation. The library's API is straightforward enough that integration cost is low.

Virtualisation applied:

- Job card lists (often thousands of items).
- Parts catalogue lists (tens of thousands).
- Customer search results (hundreds to thousands).
- Audit log views (potentially millions of records — combined with pagination).

The pattern:

```typescript
<Virtuoso
  data={jobCards}
  itemContent={(index, jobCard) => (
    <JobCardListItem jobCard={jobCard} onSelect={handleSelect} />
  )}
  components={{ Header: ListHeader, Footer: ListFooter }}
/>
```

Virtualisation interacts with memoisation. The virtualisation library scrolls items in and out of the rendered set; memoised items remain memoised across the scroll. A non-memoised item is recreated on every scroll-render cycle — visible in dev tools as continuous garbage-collection pressure.

The team's measurement: a 5,000-item job-card list scrolls at a sustained 60 FPS on mid-tier tablets — confirmed via Chrome Performance profile recording during a synthetic scroll test in CI.

## 6. Vite-Specific Build Patterns

The web app uses Vite as the dev server and Rollup-based production build. The Vite-specific patterns:

- **Pre-bundling of dependencies.** Vite's `optimizeDeps` pre-bundles `node_modules` into single ESM modules for fast dev cold-start.
- **HMR (Hot Module Replacement).** Vite's HMR is exceptional; the team's dev workflow benefits from sub-100ms HMR for most changes.
- **Build-time CSS code splitting.** CSS for each route's components is split into separate chunks loaded with the route.
- **Image optimisation.** Vite plugin chain for image optimisation, format conversion (WebP, AVIF), and responsive sizing.
- **Modulepreload for critical chunks.** The build emits `modulepreload` link headers for chunks needed soon.

The dev experience: cold-start in under 4 seconds; HMR for component changes under 100ms; full page reload (when needed) under 1 second. The development feedback loop is fast enough that engineers iterate without friction.

The production build: bundle generation in under 90 seconds for the full app warm-cache; under 6 minutes cold-cache. Bundle output is tree-shaken aggressively; the team verifies in CI that unused exports are removed.

## 7. Measurement and the Performance Budget

Performance optimisation without measurement is gambling. The team measures continuously:

- **Lighthouse CI** runs on every PR for the main app, with hard thresholds on Performance score (>90 mid-tier), LCP (<2.5s), TTI (<3.5s).
- **Bundle size tracking** with PR comments showing the change in each chunk's size.
- **Real user monitoring (RUM)** with web-vitals collection at the production app, segmented by device class, network class, and tenant.
- **Synthetic performance tests** in CI that simulate critical user flows (login, navigate to job card, edit and save) with hard latency budgets.

The performance budget is not aspirational — exceeding it blocks merge. The discipline is what prevents the slow accumulation of bloat that turns a fast app into a slow one over time.

```
+--------------------------------------------------------------+
|              SalisAuto Web Performance Budget                |
+--------------------------------------------------------------+
|                                                              |
|  Metric                          Budget       Measured (P75) |
|  --------------------------    ----------    --------------- |
|  Largest Contentful Paint      < 2.5 sec      2.1 sec        |
|  Time to Interactive            < 3.5 sec      2.8 sec        |
|  First Input Delay              < 100 ms       45 ms          |
|  Cumulative Layout Shift        < 0.1          0.04           |
|  Initial JS bundle (gzip)       < 350 KB       312 KB         |
|  Vendor chunk (gzip)            < 180 KB       162 KB         |
|  Per-route chunk (gzip, avg)    < 100 KB       78 KB          |
|                                                              |
|  Threshold violations block PR merge.                        |
|  Persistent degradation triggers performance review.         |
|                                                              |
+--------------------------------------------------------------+
```

## 8. Use Cases

**Use Case 1 — Workshop Dashboard Frame-Rate Optimisation.** The workshop-floor dashboard refreshes job-card status in real-time via WebSocket. An early version dropped frames during high-update periods because every job-card update re-rendered the full list. The team applied memoisation at the item level, virtualised the list, and switched to a Zustand store for high-frequency state to bypass the React render path for the count-and-timer updates. Frame rate stabilised at sustained 60 FPS even during update bursts.

**Use Case 2 — Mobile Technician App Initial Load Reduction.** The mobile technician app's initial load over 4G was 4.8 seconds — beyond the team's 3.5-second budget. Analysis identified two heavy dependencies pulled in by a feature only 20% of technicians used. The team lazy-loaded the feature and its dependencies. Initial load dropped to 2.6 seconds, well under budget, with the lazy-feature loading in 800ms when used.

**Use Case 3 — Customer Portal Form Re-Render Storm.** The customer portal's appointment-booking form re-rendered the entire form on every keystroke in any field. The root cause was a parent state holding all field values that updated on every keystroke. The team refactored to local state per field with explicit propagation to parent on blur. Keystroke latency dropped from 80ms p95 to under 10ms p95.

## 9. Related Topics

- TypeScript monorepo management (18_typescript_monorepo_management.md)
- Frontend architecture and React patterns
- Web vitals and Core Web Vitals reporting
- Vite build optimisation
- React Server Components considerations
- Mobile React Native performance

## 10. Sources

- React official documentation
- Vite official documentation
- react-virtuoso documentation
- Lighthouse and Web Vitals documentation
- Chrome DevTools Performance profile guides
- SalisAuto internal frontend engineering practice documents

## 11. Audiences

- Frontend engineers writing React components
- Performance engineers profiling and optimising
- Mobile engineers (where React Native pattern overlaps)
- Tech leads making architecture decisions
- Engineering managers planning performance investment
- Designers collaborating on UI patterns with performance implications
