# Lot 11 — Production readiness (2027-01-02)

No deployment authorized. Runtime candidate 152440c; documentation 06eeab2. Main 6028a4d4b3131c02751b53dcb22f31d9904e4994 and Pages bb11b3ac3cc34fce12194e9b4b869e55d0e43ff4 verified unchanged. Backup branches from lot 10 remain the reference (verify again immediately before release).

## Security read-only audit
Supabase budget-foyer healthy; migration v3_1_smart_assistant_atomic recorded as 20261223093720. Six RLS-enabled tables without direct policies have no SELECT/INSERT/UPDATE/DELETE grants to anon or authenticated. Three invitation/personal-household SECURITY DEFINER RPCs deny anon, require auth.uid(), use empty search_path, and enforce owner or valid invitation or own membership respectively. Static inspection only; no live writes or concurrency attack tests. Password leak protection disabled: residual warning, do not enable paid features. No new SQL migration planned.

## Mandatory encrypted backup gate
Existing main workflow .github/workflows/offsite-backup.yml streams pg_dump of public, smart_budget_backups, incident_backup_20261116 directly into age; no plaintext archive. Run manually on main from Actions only if included free quota is available. Connector cannot dispatch or list latest scheduled runs. Verify successful job, artifact timestamp, nonzero size, age header and SHA256; download encrypted archive locally and verify decryption using private key held by owner, then validate restore in disposable PostgreSQL (never production). Auth/storage are outside this dump scope. Do not send key or DB URL to chat. No fresh backup verified yet.

## Deployment after explicit authorization
1. Confirm backup gate, quota and heads unchanged; stop if drift. Review exact diff from main; exclude demo-only workflows and Gemma changes unless explicitly authorized, preserve C.1 runtime and existing production guards. Verify production-connected launcher and rules/query paths, not just sandbox. Qualify exact resulting release commit with regression and browser checks, no Gemma. Do not open a PR until auto-preview triggers are understood.
2. Merge only approved candidate; build production using existing release procedure, verify release manifest and asset cache revision. Update Pages atomically against expected head, preserving all preview paths. No SQL changes. Verify Pages build/deploy, public manifest and smoke tests; owner performs physical device and real account checks without creating unintended transactions.
3. On failure stop rollout, revert source release commit and restore affected production paths from saved Pages tree with a new commit; preserve previews and unrelated later changes. Verify deployment and manifest. Do not restore database for a frontend rollback. If data recovery is required, stop writes and seek separate authorization after disposable restore validation.

## Pending gates
- Fresh encrypted backup and owner-side decryption/restore verification.
- Exact production release diff and connected runtime qualification.
- Explicit publication authorization.
