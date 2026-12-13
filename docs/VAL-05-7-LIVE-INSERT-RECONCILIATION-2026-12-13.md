# VAL-05.7 – Productive persistence acceptance, 13 December 2026

Status: DONE TECHNICALLY (production persistence and protected review). Empirical validation evidence and formal release separate.

## Verified evidence

- Render live commit `555d47dc07750e3c79a3125848fd75e68687285e`, deploy `dep-dcetrputlv9c73bn322g`, 13.12.2026 00:52:11 CET.
- Actual application pool and independent startup probes: Writer READY, Review READY, writer=PASS review=PASS, GeoPhoto READY.
- Release CI: [Protected Pilot QA](https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/49042398928), [PostgreSQL](https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/49042398946), [Navigation E2E](https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/49042398941), all PASS.
- [X/Y live API rerun](https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/48939005441), job 150853500930: 18/18 PASS, 13.12.2026 00:57 CET. Existing synthetic records reused; HTTP 200 and POSTGRESQL, conflict 409, unauthenticated review/export denied.
- [New synthetic insert smoke](https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/49045167156), job 150860675882: 5/5 PASS, 13.12.2026 01:22 CET. HTTP 201 insert and POSTGRESQL receipt, retry 200, conflict 409. Test UUID `0f5a7b13-1213-4c26-8057-000000000003`.

## Open discrepancy – release gate

Direct read-only queries through owner, writer and reviewer against the known Neon production branch and neondb did not find the new UUID after the successful API receipt. Five existing selftests remain present, unchanged according to the pre/post checksum; zero external participants, zero unclassified rows in this inspected database. Therefore new-record persistence in the intended database is not yet demonstrated. No classification update was attempted for the missing record. Do not retry fresh inserts blindly or change credentials before the target database is reconciled.

Next: verify actual writer/reviewer database identity, branch and endpoint against intended target without exposing secrets; find exact UUID; classify it as selftest only after verifying its synthetic origin; verify protected UI/read/export under the corrected roles. Preserve old records. No empirical KPI claim, DG-02 and external validation remain open.

Miro: https://miro.com/app/board/uXjVENfy-Hg=/?moveToWidget=3458764693210432201

## Root cause localized – database branch mismatch

Read-only cross-branch reconciliation found the exact synthetic UUID in `val05-original-restore` (`br-rapid-truth-bg6p2410`, endpoint `ep-old-mud-bg1uj6t9`), not in `production` (`br-polished-wind-bg8cxodq`, endpoint `ep-dark-hat-bgcyi0ac`). Restore branch: 6 rows, 5 selftests and 1 unclassified synthetic row (case X, RL-CGM-01, 3 tasks, 6000 ms); production: 5 selftests, no new row. The original five rows match the previous fingerprint in both branches. The live write went to the restore branch; the actual reviewer target is not yet independently proven. Role identity alone cannot distinguish cloned branches. The targeted classification update on the restore branch was rejected by the read-only connector (SQLSTATE 25006); no database mutation was confirmed. Keep the synthetic record out of empirical evaluation.

Correction: copy production-specific writer and reviewer connection strings directly from Neon Console to their respective Render environment fields. Do not reset passwords, change other settings or run another live insert before the target is verified. Render's connector exposes names only and the Neon connector is read-only, so the protected values require a manual console update. Next gate: verify runtime target identity, new insert/read in production and protected UI; then participant preflight. Existing production data remains unchanged.

## Final acceptance – 13 December 2026, 02:29 CET

Production connection corrected and deployment de49ea3 live. Live insert rerun 49045167156, job 150872188119: 5/5 PASS; exact synthetic UUID found in production. Protected dashboard screenshot confirms six selftests; XLSX and JSON snapshots at 02:29 CET contain six classified selftests and 18 correct missions, zero unclassified and zero confirmed external measurements. Direct production reviewer SQL agrees; original five records unchanged by checksum. VAL-05.7 technical DONE. Internal technical validation is complete. Project lead clarified on 13 December 2026 that external user tests have not yet been conducted; independent empirical outcomes remain pending. No external KPI claim or formal external release inferred.
