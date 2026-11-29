-- MySQL 8 database-level RBAC demonstration.
-- Run as a DBA/admin on a fresh database. Replace passwords before use.
-- This is separate from application-level USER/ADMIN roles.
USE digital_will_db;

CREATE ROLE IF NOT EXISTS 'will_readonly_role';
CREATE ROLE IF NOT EXISTS 'will_operator_role';
CREATE ROLE IF NOT EXISTS 'will_admin_role';

-- Read-only role: reports and rubric demonstration queries.
GRANT SELECT, SHOW VIEW ON digital_will_db.* TO 'will_readonly_role';

-- Operator role: ordinary app CRUD, but no schema changes or grant authority.
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON digital_will_db.* TO 'will_operator_role';

-- Admin role: full privileges only inside this project database.
GRANT ALL PRIVILEGES ON digital_will_db.* TO 'will_admin_role';

-- Demo account mapping:
-- will_reporter: SELECT/SHOW VIEW only; expected INSERT and CREATE TABLE denials.
-- will_operator: SELECT/INSERT/UPDATE/DELETE/EXECUTE; expected CREATE TABLE denial.
-- will_dba_demo: all privileges scoped to digital_will_db.
-- Replace every example password with a unique local value before execution.
-- These are MySQL identities for a grants demo, not the web app USER/ADMIN roles.
-- Create separate demo DB users. If rerunning, choose passwords deliberately.
CREATE USER IF NOT EXISTS 'will_reporter'@'localhost' IDENTIFIED BY 'Replace-Reporter-Password-123!';
CREATE USER IF NOT EXISTS 'will_operator'@'localhost' IDENTIFIED BY 'Replace-Operator-Password-123!';
CREATE USER IF NOT EXISTS 'will_dba_demo'@'localhost' IDENTIFIED BY 'Replace-Admin-Password-123!';

GRANT 'will_readonly_role' TO 'will_reporter'@'localhost';
GRANT 'will_operator_role' TO 'will_operator'@'localhost';
GRANT 'will_admin_role' TO 'will_dba_demo'@'localhost';

SET DEFAULT ROLE 'will_readonly_role' TO 'will_reporter'@'localhost';
SET DEFAULT ROLE 'will_operator_role' TO 'will_operator'@'localhost';
SET DEFAULT ROLE 'will_admin_role' TO 'will_dba_demo'@'localhost';

-- Verification: inspect effective grants for each identity.
-- Additional manual tests (connect as each account separately):
-- As will_reporter: SELECT COUNT(*) FROM WILL; should succeed.
-- As will_reporter: INSERT INTO WILL(...) ...; should be denied (use valid values only
-- if testing against a disposable transaction/test table).
-- As will_operator: CREATE TABLE rbac_should_fail(id INT); should be denied.
-- Capture actual outputs; these comments describe expected results, not tested results.
SHOW GRANTS FOR 'will_reporter'@'localhost';
SHOW GRANTS FOR 'will_operator'@'localhost';
SHOW GRANTS FOR 'will_dba_demo'@'localhost';

