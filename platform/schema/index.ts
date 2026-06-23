/**
 * Barrel export for the platform rail schemas.
 *
 * Import only what you need from the rail submodules — `import { walletAccounts } from
 * "platform/schema/wallet"`. The barrel exists for Drizzle Kit migration generation,
 * which expects a single entrypoint.
 */

export * from "./identity";
export * from "./wallet";
// future:
// export * from "./notifications";
// export * from "./orders";
// export * from "./catalog";
// export * from "./dispatch";
