# Follow-up source patch — audit issues addressed

## Changes made
1. Added BEFORE INSERT/UPDATE triggers to reject aggregate asset ownership above 100%, locking the parent asset row during validation.
2. Added BEFORE INSERT/UPDATE settlement triggers to ensure version and beneficiary belong to the same will.
3. Added settlement triggers requiring an ownership row for the will owner and allocated asset.
4. Added server-side maximum length validation for optional phone numbers.
5. Updated session lookup to re-read current role and account status from MySQL rather than trust the JWT role claim.
6. Updated will creation rollback handling to log rollback failures separately and still release the connection.
7. Added commented negative-test recipes to SQL test file and documented limitations.

## Not yet verified
- No live MySQL integration test has been run here.
- No Next.js install/build has been run here.
- Trigger concurrency behavior must be tested with two concurrent sessions. The ownership triggers lock the parent asset row, but verify behavior on your exact MySQL version and transaction isolation.
- The vector service requires a shared bearer token on all endpoints. This is service-level authentication only: it does not establish caller identity or authorize access to an individual `will_id`. Keep it bound to `127.0.0.1` and use fictional data only.
- Ownership rule currently requires the will owner to have at least one ownership record for the asset. If fractional ownership is allowed, business rules should also cap the bequest amount at the owner's share value.


## Additional patch (v3)
- Settlement insert/update triggers now cap total allocations for a given `(version_id, asset_id)` at the will owner's `ASSET_OWNERSHIP.ownership_percentage`.
- Settlement triggers lock the parent asset row before checking allocation totals to reduce concurrent over-allocation risk. Validate this behavior with two sessions on the target MySQL version.
- `database/05_tests.sql` now includes stored-procedure harnesses for two negative cases: aggregate ownership >100% and cross-will settlement. Run the calls manually and confirm `EXPECTED_REJECTION` is returned.
- The tests are executable after the schema, sample data, and advanced-object scripts are installed, but have not been run in this environment.


## Configuration, demonstration safety, and status

- `app/.env.example` and `vector_service/.env.example` contain placeholders only. Copy them to local environment files and replace placeholders locally; never commit `.env`, `.env.local`, real credentials, JWT secrets, or vector tokens.
- `.gitignore` excludes environment files and local runtime/build artifacts while retaining `.env.example` templates.
- `JWT_SECRET` and `VECTOR_API_TOKEN` are mandatory and rejected at startup when missing or shorter than 32 characters; there is no hard-coded runtime fallback.
- The recursive CTE demo in `database/03_queries.sql` inserts temporary versions inside a transaction, selects the chain, and rolls back. Run it on the intended demo database and inspect the result set.
- Negative trigger demonstrations are expected-rejection tests, not proof of passing behavior until executed. Keep the provided sample rows; do not replace or delete the original seed data to demonstrate failures.
- Status as packaged: source/documentation updates are present; live MySQL execution, `npm run build`, HTTP endpoint tests, and MySQL grant-denial tests have **not** been verified in this environment.
