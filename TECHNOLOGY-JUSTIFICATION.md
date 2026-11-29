# Technology Justification

## MySQL (relational database)
The system contains structured records with explicit relationships: users own wills, wills have versions, wills appoint executors and name beneficiaries, assets have ownership records, and beneficiaries submit claims against bequest settlements. These relationships benefit from primary keys, foreign keys, unique constraints, check constraints, transactions, and SQL joins. MySQL is therefore used as the system of record for authoritative structured data and integrity enforcement.

## ChromaDB (vector database)
Will text, asset notes, and explanatory notes may be searched by meaning rather than exact keyword. ChromaDB stores document text with embeddings and supports similarity search, which complements rather than replaces relational SQL. For example, a query such as “money left for my child” may be semantically related to a note mentioning “education fund allocation” even when the exact words differ.

## Why use both
The relational database answers exact questions such as “which beneficiaries are linked to this will?” and enforces relationships. The vector index supports semantic discovery over text. Vector results are not authoritative records and should point back to MySQL IDs; permissions must be checked against MySQL before returning private documents.

## Next.js
Next.js provides the browser-facing registration, login and dashboard pages and server-side API routes. The API layer validates requests and performs database operations using parameterized SQL. UI functionality is intentionally a mini-project workflow, not a complete legal document service.

## Security and scope
The project uses fictional data and is an academic prototype. It is not a legally valid will preparation system. Production use would require stronger identity controls, audit logging, rate limiting, CSRF protection, encryption/key management, authorization on every resource, backup/recovery procedures, and legal/compliance review.
