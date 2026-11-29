# 14-Criterion Rubric Evidence Checklist (50 marks)

| # | Criterion | Artifact to show | Evidence to capture |
|---|---|---|---|
| 1 | ER diagram (2) | Approved ER image, submitted separately | Image/PDF in final submission |
| 2 | Relational schema (3) | Approved schema PDF + `database/01_schema.sql` | PK/FK/constraints visible |
| 3 | SQL DDL and constraints (4) | `database/01_schema.sql` | Successful schema execution; `SHOW TABLES`; constraints |
| 4 | NoSQL/vector DB creation (4) | `vector_service/app.py` | Chroma persistent collection and `/health` with valid token |
| 5 | Technology justification (1) | `TECHNOLOGY-JUSTIFICATION.md` | Explain SQL vs vector search and Next.js |
| 6 | DML (4) | `database/03_queries.sql` | INSERT/UPDATE/DELETE outputs |
| 7 | Nested/correlated/recursive/JOIN queries (4) | `database/03_queries.sql` | Query outputs; add multiple versions before recursive CTE demo |
| 8 | Procedure/function/trigger/CTE (6) | `database/04_advanced_objects.sql`, `03_queries.sql` | `CALL`, function output, trigger behavior, CTE output |
| 9 | Vector CRUD (7) | `vector_service/app.py` | Authenticated create/read/update/delete/search HTTP responses |
| 10 | Next.js UI (3) | `app/app/*` | Screenshots of registration, login, dashboard |
| 11 | Backend/API integration (2) | `app/app/api/*` | API requests and corresponding MySQL rows |
| 12 | Authentication, roles, DB RBAC (4) | `app/lib/auth.ts`, `database/07_mysql_rbac.sql` | User/admin app behavior plus `SHOW GRANTS` and denied operations |
| 13 | Documentation and Git (2) | README, docs, Git repository | Setup docs, meaningful commits, repository URL |
| 14 | Originality/contribution/viva (4) | Your own explanation and change history | Explain schema, trigger logic, transaction, vector retrieval and a live modification |

**Status rule:** code presence is not execution evidence. Capture actual output for each applicable row. Do not invent or pre-fill a pass result.


## Final pre-submission corrections
- Add the actual approved ER diagram image and relational schema PDF to your submission; this ZIP does not include them.
- README and vector-service docs state consistently that all endpoints require a shared bearer token (service-level authentication) but do not implement per-user/per-will authorization.
- `database/03_queries.sql` now contains a transaction-scoped recursive CTE demonstration with additional versions, rolled back after display.
- These source changes are not runtime evidence. Run scripts, save screenshots/results, and update the checklist only after observing actual outcomes.


## Security/configuration evidence
- `.gitignore` excludes `.env`, `.env.local`, nested environment files, secrets, and local runtime data while preserving `.env.example` templates.
- Both `.env.example` files contain placeholder values only. `JWT_SECRET` and `VECTOR_API_TOKEN` have mandatory startup validation; neither falls back to a hard-coded secret.
- The vector API is for localhost-only fictional-data demonstration. A shared token does not authorize access to a specific will.
- RBAC account mapping and the expected allowed/denied operations are documented in `README.md`. Capture real `SHOW GRANTS` and denied-operation outputs during the demo.
- Do not label any check as passed unless the SQL/API/build command was actually run and its output captured.
