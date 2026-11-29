
-- Development verification queries for Digital Will Management System.
-- These queries are read-only and do not modify database records.
-- Set the test IDs below before running queries that use them.

USE digital_will_db;

-- =========================================================
-- 1. APPLICATION ROLE SUMMARY
-- =========================================================

SELECT
    role,
    account_status,
    COUNT(*) AS total
FROM APP_USER_ROLE
GROUP BY role, account_status;


-- =========================================================
-- 2. TABLE STRUCTURE VERIFICATION
-- =========================================================

DESCRIBE WILL;
DESCRIBE WILL_VERSION;
DESCRIBE BENEFICIARY;
DESCRIBE BENEFICIARY_EMAIL;
DESCRIBE BENEFICIARY_PHONE;


-- =========================================================
-- 3. WILL AND BENEFICIARY COLUMN METADATA
-- =========================================================

SELECT
    TABLE_NAME,
    COLUMN_NAME,
    COLUMN_TYPE,
    IS_NULLABLE,
    COLUMN_KEY,
    EXTRA
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = 'digital_will_db'
  AND (
      TABLE_NAME LIKE '%BENEF%'
      OR TABLE_NAME LIKE '%WILL%'
  )
ORDER BY TABLE_NAME, ORDINAL_POSITION;


-- =========================================================
-- 4. TABLE DEFINITIONS
-- =========================================================

SHOW CREATE TABLE BENEFICIARY;
SHOW CREATE TABLE BENEFICIARY_EMAIL;
SHOW CREATE TABLE BENEFICIARY_PHONE;


-- =========================================================
-- 5. STORED PROCEDURE AND TRIGGER VERIFICATION
-- =========================================================

SHOW CREATE PROCEDURE sp_finalize_will;

SHOW TRIGGERS
FROM digital_will_db
WHERE `Table` IN ('WILL', 'WILL_VERSION');


-- =========================================================
-- 6. TEST RECORD LOOKUP
-- Set the relevant ID before running these queries.
-- NULL means no test record has been selected.
-- =========================================================

-- Replace NULL with existing test IDs when performing record checks.
SET @test_will_id = NULL;
SET @test_user_id = NULL;
SET @test_version_id = NULL;
SET @test_asset_id = NULL;

-- Will and its current version
SELECT
    w.will_id,
    w.will_title,
    w.status AS will_status,
    v.version_number,
    v.version_status,
    v.finalized_at
FROM WILL w
LEFT JOIN WILL_VERSION v
    ON w.current_version_id = v.version_id
WHERE w.will_id = @test_will_id;

-- Will versions
SELECT
    version_id,
    will_id,
    version_number,
    version_status,
    change_notes
FROM WILL_VERSION
WHERE will_id = @test_will_id
ORDER BY version_number;

-- Beneficiary count for a selected will
SELECT
    will_id,
    COUNT(*) AS beneficiary_count
FROM BENEFICIARY
WHERE will_id = @test_will_id
GROUP BY will_id;

-- Asset ownership summary for a selected user
SELECT
    user_id,
    COUNT(*) AS asset_count
FROM ASSET_OWNERSHIP
WHERE user_id = @test_user_id
GROUP BY user_id;

-- Asset details
SELECT
    asset_id,
    asset_name,
    asset_type,
    location
FROM ASSET
WHERE asset_id = @test_asset_id;

-- Settlement count for a selected asset
SELECT
    COUNT(*) AS settlement_count
FROM BEQUEST_SETTLEMENT
WHERE asset_id = @test_asset_id;

-- Settlement details for a selected version
SELECT
    settlement_id,
    version_id,
    beneficiary_id,
    asset_id,
    share_percentage,
    estimated_amount,
    settlement_status
FROM BEQUEST_SETTLEMENT
WHERE version_id = @test_version_id;