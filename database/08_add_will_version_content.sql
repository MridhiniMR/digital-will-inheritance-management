
-- One-time schema migration for storing will content.
-- Apply only if WILL_VERSION.content does not already exist.
-- This migration has already been executed on the current development database.
-- Do not execute it again on that database.

USE digital_will_db;

ALTER TABLE WILL_VERSION
ADD COLUMN content LONGTEXT NULL
AFTER content_summary;