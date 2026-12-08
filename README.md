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
- **Shake to Undo** — Shake your device to undo the last status change (single or batch).
- **Status-specific Feedback** — Different vibration patterns and sounds for each order status (completed, processing, on-hold, cancelled, failed).
- **Order Notes** — View and add order notes (private or customer-facing).
- **Status Updates** — Change order status directly from the app with confirmation dialogs.
- **Load Errors & Retry** — Failed order requests show an error with a retry button, while keeping cached orders visible.
- **Clear Search** — Clear the order search with one tap.
- **Customer Contact** — Tap a customer's phone number or email address to open the phone or email app.

### Barcode Scanning

- **Barcode Scanning** — Scan product barcodes using the device camera. Matches by SKU, then by meta keys (`_barcode`, `_ean`, `_gtin`, `_upc`).
- **Flashlight Toggle** — Turn on the camera torch for scanning in low-light environments.
- **Scan History** — Persisted list of the last 50 scans with product name, SKU, match status, and timestamp. Long-press to copy barcode.
- **Export Scan History** — Share scan history as CSV via the system share sheet.
- **Camera Permissions** — Automatic runtime permission request with fallback UI and link to device settings.
- **Manual Lookup** — Enter a SKU/barcode and search without the camera. Concurrent lookups are blocked.
- **Lookup Errors & Retry** — Failed lookups show an error and retry action instead of being recorded as missing products.
- **Safe History Clearing** — Confirmation is required before deleting scan history.

### Pick & Pack

- **Pick & Pack** — Per-order picking workflow with inline scanner. Track picked/missing/damaged items with progress bar.
- **Wave Picking** — Consolidates multiple orders into a single pick list grouped by SKU. Reduces warehouse walks by picking each product once for all orders.
- **Priority Queue** — Automatic order scoring based on age, shipping method, value, and customer notes. Toggle priority sort to surface urgent orders first.
- **Auto-Advance** — After completing an order, the app offers to open the next pending/processing order automatically.
- **Volume Button Scanner** — Press any volume button to activate/reset the barcode scanner during picking (hands-free scanning).

### Notifications

- **Daily Summary** — Scheduled morning notification (8:00 AM) with pending/processing/on-hold order counts. Toggle in Settings.
- **New Order Alerts** — Push notification when a new order arrives.

### Other

- **Offline Support** — MMKV-backed local cache with mutation queue. Optimistic UI updates, auto-sync on reconnect with retry logic.
- **Manual Sync** — Sync now from Settings, with a pending-change count. The button is disabled when offline, busy, or there is nothing to send.
- **Auto Sync Control** — Turning off Auto sync prevents automatic queue processing; manual sync remains available.
- **Dark/Light/System Theme** — Full theme support with system preference detection.
- **Clipboard** — Long-press to copy order numbers, SKUs, and barcodes.

## Getting Started

### Prerequisites

- Node.js 22.13+ (22.x), 24.3+ (24.x), or >= 26
- pnpm 11.5.2
- React Native CLI
- Xcode (iOS) / Android Studio (Android)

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

- **MMKV** over AsyncStorage — ~30x faster, synchronous reads, no UI jank on hydration
- **Normalized store** — `Record<number, WcOrder>` for O(1) lookups, efficient single-order updates
- **Optimistic updates** — UI updates immediately, rolls back on network error
- **Mutation queue** — FIFO with max 5 retries per mutation, auto-flush on reconnect
- **Barcode matching** — SKU first (most reliable), then common meta keys (`_barcode`, `_ean`, `_gtin`, `_upc`)
- **Pick sessions not persisted** — Fresh start on app restart for accuracy (v1)
- **Status-specific haptics** — Different vibration patterns per order status for tactile awareness
- **Auto-advance picking** — Reduces manual navigation between orders during high-volume fulfillment
- **Wave picking** — Greedy SKU-overlap grouping algorithm; picker visits each bin once for multiple orders
- **Priority scoring** — Weighted formula: age (0-40) + shipping method (0-30) + value (0-15) + note (0-10) + status (0-5)

## Maintenance update — December 2026

- Updated dependencies and the lockfile, including React Native 0.88.2 and React 19.3.1; aligned Android and Babel configuration.
- Kept Vision Camera 4.x and Babel 7.x for the existing integration. Selected ESLint 8.57.1 and TypeScript 6.0.3 to satisfy the lint plugins' peer requirements; ESLint 8 is no longer supported upstream.
- Fixed Android CI to install with pnpm and the committed lockfile.
- Fixed CSV quoting for barcodes and cleaned up scanner cooldown timers on unmount.
- Implemented the order, scanner, contact, and sync improvements listed above.
- Added regression coverage. Builds, tests, Docker, and on-device validation were not run for this update.
