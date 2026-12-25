# Digital Will and Inheritance Management System
Starter implementation aligned to the supplied ER diagram and `Final_Relational_Schema_Matched_to_ERD.pdf`.

## Data model
The ER diagram has 10 core entities. The relational schema has 19 relations because the multivalued attributes are represented separately:
- `USER_EMAIL`, `USER_PHONE`
- `FAMILY_MEMBER_EMAIL`, `FAMILY_MEMBER_PHONE`
- `EXECUTOR_EMAIL`, `EXECUTOR_PHONE`
- `BENEFICIARY_EMAIL`, `BENEFICIARY_PHONE`
- `ASSET_DOCUMENT`

The core entities and names are preserved. The implementation includes an additional `APP_USER_ROLE` relation for application authorization; it is not one of the original ER entities.

## Prerequisites
MySQL 8.0.16+, Node.js 20+, Python 3.10/3.11, Git.

## 1. Run SQL
Open MySQL Workbench and execute in order:
1. `database/01_schema.sql`
2. `database/02_sample_data.sql`
3. `database/04_advanced_objects.sql`
4. `database/06_generate_synthetic_data.sql` (adds 500 users, 4,000 family members, 500 wills, 500 versions, 500 executors, 1,000 beneficiaries, 500 assets, 500 ownerships, 1,000 settlements and 1,000 claims)
5. `database/03_queries.sql`
6. `database/05_tests.sql`
7. `database/07_mysql_rbac.sql` (optional rubric demonstration; run as MySQL admin and replace demo passwords)

Run schema and seed only on a fresh database. The sample login hashes are placeholders; register a real local demo account through the web app.

Create a restricted local app user (replace password):
```sql
CREATE USER IF NOT EXISTS 'will_app'@'localhost' IDENTIFIED BY 'Replace-With-Strong-Password-123!';
GRANT SELECT,INSERT,UPDATE,DELETE,EXECUTE ON digital_will_db.* TO 'will_app'@'localhost';
FLUSH PRIVILEGES;
```
This is the web application's single database identity. Application `USER`/`ADMIN` roles are checked by the API and are distinct from MySQL account privileges. The optional `07_mysql_rbac.sql` demo creates three separate database identities only for demonstrating MySQL grants; the Next.js app does not switch identities based on the logged-in app role.

## 2. Run Next.js
```powershell
cd app
Copy-Item .env.example .env.local
notepad .env.local
```
Set DB credentials, `JWT_SECRET` (at least 32 characters), `VECTOR_SERVICE_URL=http://127.0.0.1:8000`, and `VECTOR_API_TOKEN` (at least 32 characters, matching `vector_service/.env`). Then:
```powershell
npm install
npm run dev
```
Open http://localhost:3000. Register, log in and create a draft. The will creation API inserts the will, first version, and current-version pointer in one transaction.

## 3. Run vector service (ChromaDB)
```powershell
cd vector_service
Copy-Item .env.example .env
# Set VECTOR_API_TOKEN to match app/.env.local
.\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8000
```
Every endpoint requires a shared bearer token (service-level authentication). The service uses ChromaDB's built-in ONNX `all-MiniLM-L6-v2` embeddings and persists vectors in `vector_service/chroma_data`. The Next.js `/api/vector/search` route enforces MySQL authorization (will owner, linked beneficiary, appointed executor, or `ADMIN`) before returning any vector results.

### Quick Start (Windows)
You can also launch both the Vector Service and Next.js dev server together using:
```powershell
.\start.ps1
```

## Technology choice
See `TECHNOLOGY-JUSTIFICATION.md` for the rationale: MySQL is the authoritative store for structured records and referential integrity; ChromaDB supports semantic retrieval over text; Next.js provides the web UI and API layer. Vector results must not replace MySQL authorization checks.

## Database-level RBAC
`database/07_mysql_rbac.sql` demonstrates three MySQL roles (read-only, operator, project-database admin) and distinct local database accounts. Replace all example passwords before execution. This is separate from the web app's USER/ADMIN roles. The current web app uses a single configured MySQL identity; it does not automatically switch database users based on the logged-in web role.

## MySQL RBAC demonstration guide

Run `database/07_mysql_rbac.sql` as a MySQL administrator **after** replacing all three sample passwords with unique local demo passwords. The script is intended for a local academic database and creates these identities:

| Account | Granted role | Intended demonstration |
|---|---|---|
| `will_reporter`@`localhost` | `will_readonly_role` | `SELECT` and `SHOW VIEW`; report queries only |
| `will_operator`@`localhost` | `will_operator_role` | `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `EXECUTE`; no schema changes or grant authority |
| `will_dba_demo`@`localhost` | `will_admin_role` | Full privileges scoped to `digital_will_db` for project administration |

Verification steps:
1. Inspect the three `SHOW GRANTS` result sets printed by `07_mysql_rbac.sql`.
2. Connect as `will_reporter` and run `SELECT COUNT(*) FROM WILL;` (expected to be allowed), then attempt an `INSERT` into a disposable test table or use a controlled test statement (expected permission denial).
3. Connect as `will_operator` and run a normal DML statement against a disposable row (expected to be allowed), then attempt `CREATE TABLE rbac_should_fail(id INT);` (expected permission denial).
4. Connect as `will_dba_demo` and inspect `SHOW GRANTS`; do not use this account as the routine web-app identity.
5. Capture the actual SQL client outputs. The expected outcomes above are not test results until run locally.

The database accounts demonstrate **database-level privileges**. They do not replace the app's `USER`/`ADMIN` roles, and they do not cause the Next.js server to change MySQL accounts per browser session. The app continues to use the single identity configured in `app/.env.local`.

## Large text and synthetic data
- `WILL_VERSION.content_summary` uses MySQL `LONGTEXT`, the CLOB-equivalent large-text type.
- `database/06_generate_synthetic_data.sql` adds deterministic fictional data linked through captured ID maps and refuses to run if its synthetic marker emails already exist.
- The generator adds 4,000 `FAMILY_MEMBERS` rows alone. Existing demo records are retained.
- `database/05_tests.sql` checks row counts, orphan references, ownership/allocation limits and a large-text round trip. Run the script in MySQL Workbench and inspect the returned result sets.
- Synthetic email domains use `example.test`; generated password hashes are placeholders and cannot be used to log in.

## SQL demonstration coverage
- DML: INSERT/UPDATE/DELETE
- INNER JOIN, LEFT JOIN, multi-table joins
- Nested and correlated subqueries
- Recursive CTE, window function, aggregate/HAVING
- View, stored procedure, function, triggers, transaction
- Integrity checks for current version and claim beneficiary
- Vector service CRUD and semantic search

## Known limitations to disclose
- Academic prototype only; not legally valid will preparation software.
- Full CRUD UI for every entity is not implemented.
- SQL triggers now reject ownership totals above 100%, cross-will bequests, bequests for assets without an ownership row for the will owner, and total bequest allocations above that owner's ownership percentage for each `(version_id, asset_id)`. These triggers require MySQL 8 and must be tested on a fresh database.
- Session reads now check current account role/status in MySQL, so role revocation takes effect without waiting for JWT expiry.
- Optional registration phone is validated to a maximum of 25 characters.
- Vector service requires a shared bearer token but does not implement per-will authorization; keep local.
- Rate limiting, CSRF hardening, audit log and full automated test suite remain to be added.
- Build/runtime tests must be run locally; do not claim success until verified.

## Seven-day plan
Day 1: schema and seed scripts; Day 2: SQL queries and constraints; Day 3: procedure/function/triggers; Day 4: auth and will UI; Day 5: vector service; Day 6: testing/screenshots/README; Day 7: rehearse demo and fix issues.

## Demo order
1. Show the supplied ER diagram and the relational schema PDF.
2. Show the 10 core entities and the 9 relations for multivalued attributes.
3. Run joins, nested query, recursive CTE, window function.
4. Run procedure/function/trigger examples.
5. Register/login and create a will draft.
6. Demonstrate vector CRUD and semantic search.
7. Show actual test outputs and Git history.


## Final submission artifacts
Include the approved ER diagram image and approved relational schema PDF as separate submission artifacts. They are not embedded in this implementation ZIP. Do not claim they are included unless you add the actual approved files.
