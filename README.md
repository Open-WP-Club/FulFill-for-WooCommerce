<p align="center">
  <img src="assets/logo.svg" width="128" height="128" alt="FulFill logo" />
</p>

<h1 align="center">FulFill for WooCommerce</h1>

<p align="center">
  React Native mobile app for warehouse order fulfillment with WooCommerce.<br/>
  Allows warehouse staff to browse orders, scan barcodes to verify products, manage pick & pack workflows, and work offline with automatic sync.
</p>

## Features

### Orders

- **Orders Management** — Browse, filter, and search WooCommerce orders. Pull-to-refresh and auto-polling for new orders.
- **Batch Status Update** — Long-press to select multiple orders, then change their status in one action. Select All supported.
- **Swipe Actions** — Swipe right on an order card to mark it completed, swipe left to view details.
- **Shake to Undo** — Shake your device to undo the last status change (single or batch). Each order is restored to its own previous status; unsuccessful restorations are queued for their original store.
- **Status-specific Feedback** — Different vibration patterns and sounds for each order status (completed, processing, on-hold, cancelled, failed).
- **Order Notes** — Add private or customer-facing notes with a visibility switch. New notes default to private; customer-facing notes may trigger WooCommerce emails. Failed saves preserve the draft.
- **Status Updates** — Change order status directly from the app with confirmation dialogs.
- **Load Errors & Retry** — The order list and detail screen show load errors with a retry button, while keeping cached orders visible.
- **Clear Search** — Clear the order search with one tap.
- **Customer Contact** — Tap a customer's phone number or email address to open the phone or email app.

### Barcode Scanning

- **Barcode Scanning** — Scan EAN, UPC, Code 128/39/93, and QR codes with VisionCamera 5 and its ML Kit barcode output on Android and iOS. The Scanner screen looks up products by SKU; it does not search arbitrary product barcode metadata.
- **Flashlight Toggle** — Turn on the camera torch for scanning in low-light environments.
- **Scan History** — Persisted list of the last 50 scans with product name, SKU, match status, and timestamp. Long-press to copy barcode.
- **Export Scan History** — Share scan history as CSV via the system share sheet.
- **Camera Permissions** — Automatic runtime permission request with fallback UI and link to device settings.
- **Manual Lookup** — Enter a SKU/barcode and search without the camera. Concurrent lookups are blocked.
- **Lookup Errors & Retry** — Failed lookups show an error and retry action instead of being recorded as missing products.
- **Safe History Clearing** — Confirmation is required before deleting scan history.
- **Product Photos** — Found products show their first image; tap it for a larger preview. The camera pauses while the preview is open.
- **Refresh Stock** — Reload the found product by ID to get current stock without adding a scan-history entry. Failed refreshes keep the previous stock visible with an error message.

### Pick & Pack

- **Pick & Pack** — Per-order picking workflow with inline scanner. Matches SKU first, then `_barcode`, `_ean`, `_gtin`, or `_upc` values present in the order line items' metadata. Track picked/missing/damaged items with a progress bar.
- **Wave Picking** — Consolidates loaded orders into a checklist grouped by SKU, with product ID as a fallback. Mark each group picked manually; the wave screen does not use the camera.
- **Priority Queue** — Automatic order scoring based on age, shipping method, value, and customer notes. Toggle priority sort to surface urgent orders first; the preference is saved between app launches.
- **Auto-Advance** — After completing an order, the app offers to open the next pending/processing order automatically.
- **Volume Button Scanner** — Press any volume button to activate/reset the barcode scanner during picking (hands-free scanning).

### Notifications

- **Daily Reminder** — A repeating local notification at 8:00 AM prompts the user to open their orders. Toggle in Settings. Scheduled reminders do not fetch or display live order counts.
- **New Order Alerts** — Local notifications when polling detects order IDs that have not been seen in the current app session. Requires the app to be running; there is no server push service.

### Other

- **Offline Support** — MMKV-backed order cache with a persisted mutation queue for order-detail/picking status changes and notes. List batch/swipe actions and wave completion require a connection and do not enqueue failed requests.
- **Manual Sync** — Sync now from Settings, with a pending-change count. The button is disabled when offline, busy, or there is nothing to send.
- **Auto Sync Control** — Turning off Auto sync prevents automatic queue processing; manual sync remains available.
- **Failed Changes** — Automatic retries stop after five failures. The change and its error stay in Settings until explicitly retried or discarded. Later changes wait behind it to preserve queue order.
- **Store Isolation** — Orders, offline changes, tote assignments, scan history, and picking analytics are stored separately by store URL. Disconnecting clears the active view and picking session; reconnecting to the same URL restores that store's saved data. Device preferences remain shared.
- **Dark/Light/System Theme** — Full theme support with system preference detection.
- **Clipboard** — Long-press to copy order numbers, SKUs, and barcodes.

## Getting Started

### Prerequisites

- Node.js 22.13+ (22.x), 24.3+ (24.x), or >= 26
- pnpm 11.5.2
- React Native CLI
- Xcode with an iOS deployment target of 15.5 or newer / Android Studio (Android)
- Android SDK 37 and the NDK version declared in `android/build.gradle`
- CI uses Node.js 26 LTS, JDK 25 LTS, and the committed Gradle 9.4.1 wrapper

### Installation

```bash
pnpm install --frozen-lockfile

# iOS
cd ios && pod install && cd ..

# Run
pnpm exec react-native run-ios
pnpm exec react-native run-android
```

### Connecting to WooCommerce

1. In your WooCommerce store, go to **Settings > Advanced > REST API**
2. Create API keys with Read/Write permissions
3. Open the app and enter your store URL, consumer key, and consumer secret

## Key Design Decisions

- **MMKV** — Synchronous local storage for persisted stores
- **Normalized store** — `Record<number, WcOrder>` for O(1) lookups, efficient single-order updates
- **Optimistic updates** — UI updates immediately, rolls back on network error
- **Mutation queue** — Processes entries in order, saves each successful result immediately, waits five seconds between automatic retries, and pauses after five failures without deleting the change. Settings offers retry and confirmed discard actions.
- **Barcode matching** — Product lookup uses the WooCommerce SKU filter; picking checks SKU and barcode metadata already returned in the order line items.
- **Pick sessions not persisted** — Fresh start on app restart for accuracy (v1)
- **Status-specific haptics** — Different vibration patterns per order status for tactile awareness
- **Auto-advance picking** — Reduces manual navigation between orders during high-volume fulfillment
- **Wave picking** — Greedy SKU-overlap grouping algorithm; picker visits each bin once for multiple orders
- **Priority scoring** — Weighted formula: age (0-40) + shipping method (0-30) + value (0-15) + note (0-10) + status (0-5)

## Maintenance update — December 2026

- Updated dependencies and the lockfile, including React Native 0.88.2 and React 19.3.1; aligned Android and Babel configuration.
- Migrated VisionCamera to 5.2.5 with its matching barcode scanner and Nitro Image dependencies. Removed the unused Worklets Core dependency and raised the minimum iOS target from 15.1 to 15.5 for ML Kit.
- Replaced the legacy React Native lint preset with an explicit flat `eslint.config.js`, ESLint 9.39.5, and current compatible React, Hooks, React Native, TypeScript, and Jest plugins. JavaScript, TypeScript, and Jest globals and native-import checks are configured separately from formatting.
- Fixed Android CI to install with pnpm and the committed lockfile.
- Fixed CSV quoting for barcodes and cleaned up scanner cooldown timers on unmount.
- Implemented the order, scanner, contact, and sync improvements listed above.
- Added note visibility controls, persisted priority sorting, scanner product photos and stock refresh, and order-detail load errors with retry. These changes use the existing stores, API functions, and image-preview component without new dependencies.
- Fixed per-order batch Undo, retained exhausted sync changes with manual retry, and separated store data. Late failed note/status requests are archived for the store that started them; stale responses cannot populate another store's order cache or scan history.
- Added regression coverage. Builds, tests, Docker, and on-device validation were not run for this update.

### Existing data and switching stores

- Unscoped data from older versions has no reliable store owner. It remains archived in its original local storage keys and is not automatically loaded into a newly connected store. New caches start empty and refill from WooCommerce.
- To recover an old offline queue, connect to its original store, open Settings, and choose **Import older offline changes**. Confirm that the displayed URL is correct, review the imported entries, then choose **Retry failed changes**. Invalid saved data is kept intact if import fails.
- A change already being sent when the store is disconnected or switched is paused for review. The request may still reach WooCommerce; check its result there before retrying, particularly for notes which could otherwise be duplicated.

### Tooling compatibility limits

- Babel stays on 7.29.17: React Native 0.88.2's Babel preset and Worklets 0.14.1 depend on Babel 7 transforms. A Babel 8 migration is deferred until those integrations support it.
- ESLint stays on 9.39.5: the React and React Native plugins do not yet declare ESLint 10 support. ESLint 9 is also out of upstream support, so removing that limit depends on compatible plugin updates.
- TypeScript stays on 6.0.3: typescript-eslint 8.75.0 declares support for TypeScript versions below 6.1. TypeScript 7 is deferred until the parser supports it.
