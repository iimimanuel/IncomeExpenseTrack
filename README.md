# Pocket Sense in React Native

An open-source Android-first recreation of [software-ace/PocketSense](https://github.com/software-ace/PocketSense), based on commit `3e8f626a0bcd6868ddec199cfabd9f97c248e4e4` (upstream version 2.7.0+511). The code is GPL-3.0-or-later; see [LICENSE](LICENSE). The bundled upstream demo backup is a test fixture.

**Status:** substantial implementation, not full feature parity or a tested Android release. TypeScript checks, 31 unit tests, Android JavaScript bundling, Android native-project generation, and web bundling passed. APK compilation and device tests have not run here because an Android SDK is unavailable. The web build is only a session-only preview.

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

| Area                     | Implemented in source                                                                                                                                   | Remaining or unverified                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Home                     | Month totals; accounts, loans, circles, categories, merchants, trends, daily spending, comparison and weekday charts; card order and visibility         | Visual fidelity and chart behavior need device review                            |
| Activity                 | Search, type/category/date filtering, entry edit and delete                                                                                             | Swipe and desktop table layouts are absent                                       |
| Accounts                 | Opening balances, transfers, default account, close/reopen and delete with history migration                                                            | Device interaction tests                                                         |
| Categories and merchants | CRUD, subcategory parent selection, merchant rename propagation                                                                                         | Bulk actions and full upstream polish                                            |
| Budgets                  | Weekly/monthly limits, progress and over-budget state                                                                                                   | Device interaction tests                                                         |
| Recurring                | Schedule math, create/edit/pause/post, reminders                                                                                                        | Calendar view and missed reminder behavior                                       |
| Loans                    | Create, repayments, balances, settle via full repayment, linked entries and delete                                                                      | Device interaction tests                                                         |
| Savings circles          | Schedule, partial payments, payout, position and linked entries                                                                                         | Device interaction tests                                                         |
| CSV                      | Import preview, duplicate/rejected rows, export for transactions/categories/merchants                                                                   | File picker and share behavior on Android not tested                             |
| Backup                   | v1–v5 JSON validation, encrypted AES-256-GCM envelope, import/export, daily folder backup                                                               | Automatic backup and SAF retention need device testing                           |
| Privacy                  | SQLCipher configuration, keystore-held random database key, PIN and retry delay, biometrics, screen capture block, amount hiding                        | Native security and lifecycle behavior require device audit                      |
| Android quick add        | Widget, app shortcuts, native speech recognizer, review form                                                                                            | Native compilation and quick-add flow untested                                   |
| Language                 | English/Arabic setting, upstream Arabic catalog for matching text, RN-specific labels, RTL layout in shared controls; Arabic digits accepted in amounts | Some interpolated text and system dialogs are still English; needs device review |
| Sync                     | None                                                                                                                                                    | Wi-Fi discovery, pairing, encrypted transport and merge are missing              |
| Desktop                  | Responsive wide navigation and browser preview                                                                                                          | Linux/Windows native parity is missing                                           |

No sync or complete Arabic UI parity is claimed. The app cannot be considered fully recreated until sync is implemented and Android security, import/export, language, and backup flows pass on-device testing.

## Verification performed here

```text
npm run typecheck         passed
npm test                  31 passed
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
