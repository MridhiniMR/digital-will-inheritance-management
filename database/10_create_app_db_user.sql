
-- Create the database account used by the Next.js application.
-- Replace the placeholder with a strong, unique local password.
-- Keep the actual password in app/.env.local, never in Git.

USE digital_will_db;

CREATE USER IF NOT EXISTS 'will_app'@'localhost'
IDENTIFIED BY 'REPLACE_WITH_A_STRONG_LOCAL_PASSWORD';

GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE
ON digital_will_db.*
TO 'will_app'@'localhost';

FLUSH PRIVILEGES;