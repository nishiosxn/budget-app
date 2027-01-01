# Smart Assistant V3.1 — RC1

Candidate branch: work/v3.1-assistant-rc1. Source dc5997f; main baseline 6028a4d; preview Pages bb11b3a. 82 language tests and Chromium/WebKit previously passed. No Gemma inference, no production deployment.

## Release gates
- [ ] RC integrity and language tests
- [ ] Chromium and WebKit isolated tests
- [ ] Disposable Supabase fixture/catalog and restore
- [ ] Lighthouse comparison against current main; inspect regressions
- [ ] Inspect real screenshots and connected assistant permissions
- [ ] Verify current production heads and create encrypted financial backup with authorized operator; verify restore on disposable stack
- [ ] Explicit approval before merge or deployment

## Rollback
Code reference backup/v3.1-assistant-lot10-main (6028a4d4b3131c02751b53dcb22f31d9904e4994). Pages reference backup/v3.1-assistant-lot10-pages (bb11b3ac3cc34fce12194e9b4b869e55d0e43ff4). These are code snapshots, not financial backups. After approval, restore only affected release paths from saved tree via a new commit, preserve unrelated previews and later changes; revert source release commit without force push. No schema migration in candidate diff. Never overwrite financial data to roll back UI. If data recovery is necessary, stop writes and validate encrypted backup in disposable stack first. No production action authorized by this document.
