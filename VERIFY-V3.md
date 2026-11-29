# Verification checklist — V3 plus CLOB and synthetic dataset

Run only on a fresh database. Do not rerun schema/seed scripts over an existing database.

## Setup order
1. `database/01_schema.sql`
2. `database/02_sample_data.sql`
3. `database/04_advanced_objects.sql`
4. `database/06_generate_synthetic_data.sql`
5. `database/03_queries.sql`
6. `database/05_tests.sql`

## Acceptance checks
1. `SELECT COUNT(*) FROM FAMILY_MEMBERS;` returns at least 4,000 (the generator adds 4,000; original sample rows remain).
2. `SHOW COLUMNS FROM WILL_VERSION LIKE 'content_summary';` reports `longtext`.
3. `database/05_tests.sql` large-text check returns `length_matches=1`, `prefix_matches=1`, `suffix_matches=1`. It rolls back its test row.
4. Synthetic count query reports 500 users, 4,000 family members, 500 wills, 500 versions, 500 executors, 1,000 beneficiaries, 500 ownerships, 1,000 settlements and 1,000 claims.
5. Orphan-reference queries return zero rows.
6. Ownership and allocation violation queries return zero rows.
7. The second run of `06_generate_synthetic_data.sql` is rejected by its duplicate-batch guard.
8. Existing rubric queries in `03_queries.sql` execute and return meaningful results.
9. In `app`, run `npm install` and `npm run build`; then test register/login, create will, logout and user-scoped listing.
10. Record actual results and screenshots. These checks are planned until executed; do not mark them passed in advance.

## Note
The generator uses explicit IDs based on current maximum IDs plus a gap and temporary mapping tables; it does not assume generated IDs begin at 1. The generator inserts only fictional values and retains the original demo records.


## Additional rubric evidence
11. Read `TECHNOLOGY-JUSTIFICATION.md` and be prepared to explain MySQL vs ChromaDB vs Next.js.
12. For MySQL RBAC, execute `database/07_mysql_rbac.sql` as a DBA after replacing passwords. Capture `SHOW GRANTS` output for all three roles/users. Test that the reporter cannot INSERT and that the operator cannot CREATE TABLE.
13. Vector API requires `Authorization: Bearer <VECTOR_API_TOKEN>`. Start it bound to `127.0.0.1`; verify missing/wrong tokens return HTTP 401 and a correct token permits CRUD/search.
14. The vector token is shared-token authentication only. Per-will authorization remains unimplemented and must be disclosed.
15. These are instructions only; do not mark them passed until the commands have been executed and results captured.
