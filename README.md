# Pocket Sense in React Native

## Desktop transaction console

### Time deposits (category-linked)

In the phone or PC transaction editor, select **Category treatment → Time deposit — principal excluded**. Record placement as **Expense (money out)** and returns as **Income (money in)**, using the exact same **Deposit reference** for one deposit. A **Time deposit** category is assigned automatically to both directions; principal movements still change account balances but are excluded from normal income, spending, charts, and budgets.

Partial returns remain active and recognize no interest. On the last return, select **Final return / close deposit → Yes**. The app recognizes **total money in minus total money out** as interest on that final return date. A negative final difference is a realized loss. For example: out 10,000,000; partial in 4,000,000; final in 6,500,000 → 500,000 interest. Use a new reference for each renewal or separate deposit. Activity's **Time deposits** filter shows all-time placed, returned, outstanding, and closed interest/loss per reference; all ledger movements remain editable.

Deposit metadata survives CSV, encrypted backups, and QR phone–PC editing. Backups containing deposits use **version 6** so older apps reject them instead of silently stripping the accounting fields; update both clients before restoring them. Backups without deposit metadata remain version 5. Existing deposits are not inferred from descriptions or renamed categories: explicitly mark their transactions and assign a reference.

Run `npm run desktop`, then open `http://127.0.0.1:5174/` on the PC. Build the standalone browser app with `npm run build:desktop` (output: `dist/desktop`).

The React admin console imports plaintext or encrypted Pocket Sense JSON backups. It supports transaction create/edit/copy, searchable sortable tables, account/category/type/date filters, bulk categorization and account moves, bulk deletion, 20-step undo, filtered CSV export, and compatible plaintext/encrypted backup export. Other backup tables are preserved. Encrypted exports require a password.

Workflow: export a backup on the phone, import it in the console, make changes, export a new backup, then restore that backup on the phone. **Phone restore replaces its records; it does not merge changes. Avoid adding phone records between export and restore.** Keep the original backup as a recovery copy.

This is a local browser app, not a Windows executable. Workspace data is held in memory; export before closing. Refresh/close warns about unexported changes but cannot recover a closed session. Loans/circles are not exposed as management screens; existing linked records are retained and their transaction edits validated.

### Pair a phone over Wi-Fi

1. Rebuild and install the Android app with `npm run android` after installing dependencies. The new camera module requires a native rebuild; refreshing the old APK is insufficient. Android Studio/SDK is required to build locally.
2. On the PC, run `npm run desktop` and open **http://127.0.0.1:5174/** (use this exact address). Click **Connect phone / Show QR**. Select the Wi-Fi/Ethernet address reachable from the phone if multiple adapters appear.
3. On the phone, open **Settings → Manage on PC → Scan PC pairing QR**, grant camera permission, scan the PC code, then tap **Connect and share data**. A manual pairing-code field is also available.
4. Edit transactions on the PC and click **Send changes to phone**. The phone displays counts of added/edited/deleted transactions. Tap **Approve and save on phone** to commit them. The PC only reports success after database confirmation.
5. Keep the phone on that settings screen in the foreground. Leaving it, locking/backgrounding the app, closing the PC page, disconnecting, or expiry ends the session. Sessions last at most one hour; unpaired QR codes expire after ten minutes.

The UI listens only on localhost port 5174; a ciphertext-only WebSocket relay listens on LAN port 5175. Allow Node.js on **private networks** in Windows Firewall if asked. No router port forwarding or cloud account is needed. Isolated guest Wi-Fi may block device-to-device access. Static `build:desktop` output alone does not run the relay; use `npm run desktop` for pairing.

Finance payloads use authenticated AES-256-GCM envelopes, random nonces, and per-direction sequence checks. QR codes contain the session secret: scan only your own PC and do not share active codes. Android permits cleartext transport for LAN `ws://` sockets; financial payloads are encrypted at the application layer, not by TLS. QR secrets/admin endpoints are restricted to the localhost desktop origin. Phone saves run through the normal queued database commit; a revision check rejects stale PC copies. Other tables/settings are preserved. If the phone changed, **Refresh from phone** discards PC edits and fetches the latest copy. If a connection drops during save, check the phone or re-pair before retrying.

Validation includes protocol and real local WebSocket round-trip tests, Android JS bundling, and native-project generation. An APK/device camera and actual Wi-Fi round trip still require device verification.

An open-source Android-first recreation of [software-ace/PocketSense](https://github.com/software-ace/PocketSense), based on commit `3e8f626a0bcd6868ddec199cfabd9f97c248e4e4` (upstream version 2.7.0+511). The code is GPL-3.0-or-later; see [LICENSE](LICENSE). The bundled upstream demo backup is a test fixture.

**Status:** substantial implementation, not full feature parity or a tested Android release. TypeScript checks, 29 unit tests, Android JavaScript bundling, Android native-project generation, and web bundling passed. APK compilation and device tests have not run here because an Android SDK is unavailable. The web build is only a session-only preview.

## Run and verify

Install Node.js 20+, Android Studio and an Android SDK. From this directory:

```sh
npm ci
npm run typecheck
npm test
npm run format:check
npm run prebuild:android
npm run android
```

The Android build requires the custom development build. Expo Go cannot open the encrypted SQLCipher database. `npm run web` is a temporary browser preview with session-only data, not a persistence or security test.

## Feature coverage

| Area                     | Implemented in source                                                                                                                           | Remaining or unverified                                             |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Home                     | Month totals; accounts, loans, circles, categories, merchants, trends, daily spending, comparison and weekday charts; card order and visibility | Visual fidelity and chart behavior need device review               |
| Activity                 | Search, type/category/date filtering, entry edit and delete                                                                                     | Swipe and desktop table layouts are absent                          |
| Accounts                 | Opening balances, transfers, default account, close/reopen and delete with history migration                                                    | Device interaction tests                                            |
| Categories and merchants | CRUD, subcategory parent selection, merchant rename propagation                                                                                 | Bulk actions and full upstream polish                               |
| Budgets                  | Weekly/monthly limits, progress and over-budget state                                                                                           | Device interaction tests                                            |
| Recurring                | Schedule math, create/edit/pause/post, reminders                                                                                                | Calendar view and missed reminder behavior                          |
| Loans                    | Create, repayments, balances, settle via full repayment, linked entries and delete                                                              | Device interaction tests                                            |
| Savings circles          | Schedule, partial payments, payout, position and linked entries                                                                                 | Device interaction tests                                            |
| CSV                      | Import preview, duplicate/rejected rows, export for transactions/categories/merchants                                                           | File picker and share behavior on Android not tested                |
| Backup                   | v1–v5 JSON validation, encrypted AES-256-GCM envelope, import/export, daily folder backup                                                       | Automatic backup and SAF retention need device testing              |
| Privacy                  | SQLCipher configuration, keystore-held random database key, PIN and retry delay, biometrics, screen capture block, amount hiding                | Native security and lifecycle behavior require device audit         |
| Android quick add        | Widget, app shortcuts, native speech recognizer, review form                                                                                    | Native compilation and quick-add flow untested                      |
| Language                 | English interface                                                                                                                               |                                                                     |
| Sync                     | None                                                                                                                                            | Wi-Fi discovery, pairing, encrypted transport and merge are missing |
| Desktop                  | Responsive wide navigation and browser preview                                                                                                  | Linux/Windows native parity is missing                              |

The app cannot be considered fully recreated until sync is implemented and Android security, import/export, and backup flows pass on-device testing.

## Verification performed here

```text
npm run typecheck         passed
npm test                  29 passed
npm run format:check      passed
npm run build:android-js  passed (Hermes bundle)
npm run prebuild:android  passed (native project generated)
npm run build:web         passed (session-only preview)
```

These checks do **not** compile Kotlin/Gradle or exercise the app on an Android phone. If you have an Android SDK, run `npm run android` and review the first-launch, backup restore, quick-entry shortcuts/widget, notifications, and privacy flows before using real finance data.

## Interchange and data rules

- Currency is a single label for all amounts; changing it never converts money. Values are stored as integer thousandths (`*_fils`).
- Transaction CSV uses `date,type,amount,description,category,merchant,account`. Import adds rows, skips entries already matching date/type/amount/description, and previews invalid rows. Transfers are excluded from CSV.
- Backup import validates all tables before replacing local data. Older versions without accounts acquire Cash. The encryption envelope matches upstream PBKDF2-HMAC-SHA256 (200,000 iterations) and AES-256-GCM. The test suite imports the upstream demo backup and checks crypto interoperability against Node's implementation.
- Local Android data is held in a SQLCipher database whose random key is kept in Android secure storage. The earlier unencrypted prototype is migrated after the encrypted database opens successfully. The Android build must confirm `PRAGMA cipher_version` before accessing data.

For the authoritative upstream file contract, see [Pocket Sense file formats](https://github.com/software-ace/PocketSense/blob/3e8f626a0bcd6868ddec199cfabd9f97c248e4e4/docs/formats.md).
