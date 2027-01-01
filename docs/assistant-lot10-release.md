# Smart Assistant V3.1 — RC1

Candidate branch: work/v3.1-assistant-rc1. Source dc5997f; main baseline 6028a4d; preview Pages bb11b3a. 82 language tests and Chromium/WebKit previously passed. No Gemma inference, no production deployment.

## Release gates
- [x] RC integrity and language tests
- [x] Chromium and WebKit isolated tests
- [x] Disposable Supabase fixture/catalog and restore
- [x] Lighthouse comparison against current main; inspect regressions
- [x] Inspect assistant screenshots and run disposable connected checks
- [ ] Verify current production heads and create encrypted financial backup with authorized operator; verify restore on disposable stack
- [ ] Explicit approval before merge or deployment

## Rollback
Code reference backup/v3.1-assistant-lot10-main (6028a4d4b3131c02751b53dcb22f31d9904e4994). Pages reference backup/v3.1-assistant-lot10-pages (bb11b3ac3cc34fce12194e9b4b869e55d0e43ff4). These are code snapshots, not financial backups. After approval, restore only affected release paths from saved tree via a new commit, preserve unrelated previews and later changes; revert source release commit without force push. No schema migration in candidate diff. Never overwrite financial data to roll back UI. If data recovery is necessary, stop writes and validate encrypted backup in disposable stack first. No production action authorized by this document.

## Qualification closure — 2027-01-02
Qualified runtime commit 152440c7829d3b90b5ecf2db3ff3995fc6142d72. Integrity run 53215981413: 166/166 tests. Browser run 53215981354: Chromium and WebKit success; four assistant-open screenshots per browser (1440 and 390 px, light/dark); WebKit artifact 18432570960 inspected, no obvious overflow in these views. Connected run 53215981479: fixture/catalog success, 10 tables restored with exact rows in separate disposable database. Lighthouse run 53215981373: median score 98 both, LCP 2254.68 vs 2254.16 ms, CLS 0, TBT 0. No Gemma inference. Lot 10 technical qualification closed; production approval and encrypted real financial backup remain mandatory. No production changes. Physical device and live production permissions are not certified by these tests.
