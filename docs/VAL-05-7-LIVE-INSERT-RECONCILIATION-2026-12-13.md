# VAL-05.7 – Productive persistence acceptance, 13 December 2026

Status: IN REVIEW (P0 reconciliation). No external validation release.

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
