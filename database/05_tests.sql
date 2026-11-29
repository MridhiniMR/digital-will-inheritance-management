USE digital_will_db;

SELECT 'USER' AS table_name,COUNT(*) AS row_count FROM `USER`
UNION ALL SELECT 'USER_EMAIL',COUNT(*) FROM USER_EMAIL
UNION ALL SELECT 'USER_PHONE',COUNT(*) FROM USER_PHONE
UNION ALL SELECT 'FAMILY_MEMBERS',COUNT(*) FROM FAMILY_MEMBERS
UNION ALL SELECT 'FAMILY_MEMBER_EMAIL',COUNT(*) FROM FAMILY_MEMBER_EMAIL
UNION ALL SELECT 'FAMILY_MEMBER_PHONE',COUNT(*) FROM FAMILY_MEMBER_PHONE
UNION ALL SELECT 'WILL',COUNT(*) FROM WILL
UNION ALL SELECT 'WILL_VERSION',COUNT(*) FROM WILL_VERSION
UNION ALL SELECT 'WILL_EXECUTOR',COUNT(*) FROM WILL_EXECUTOR
UNION ALL SELECT 'EXECUTOR_EMAIL',COUNT(*) FROM EXECUTOR_EMAIL
UNION ALL SELECT 'EXECUTOR_PHONE',COUNT(*) FROM EXECUTOR_PHONE
UNION ALL SELECT 'BENEFICIARY',COUNT(*) FROM BENEFICIARY
UNION ALL SELECT 'BENEFICIARY_EMAIL',COUNT(*) FROM BENEFICIARY_EMAIL
UNION ALL SELECT 'BENEFICIARY_PHONE',COUNT(*) FROM BENEFICIARY_PHONE
UNION ALL SELECT 'ASSET',COUNT(*) FROM ASSET
UNION ALL SELECT 'ASSET_DOCUMENT',COUNT(*) FROM ASSET_DOCUMENT
UNION ALL SELECT 'ASSET_OWNERSHIP',COUNT(*) FROM ASSET_OWNERSHIP
UNION ALL SELECT 'BEQUEST_SETTLEMENT',COUNT(*) FROM BEQUEST_SETTLEMENT
UNION ALL SELECT 'INHERITANCE_CLAIM',COUNT(*) FROM INHERITANCE_CLAIM;

-- Expected: no rows. A current version must belong to its will.
SELECT w.will_id,w.current_version_id,v.will_id AS version_owner
FROM WILL w JOIN WILL_VERSION v ON v.version_id=w.current_version_id
WHERE w.will_id<>v.will_id;

-- Expected: no rows. Claim beneficiary must match settlement beneficiary.
SELECT ic.claim_id,ic.beneficiary_id,bs.beneficiary_id AS settlement_beneficiary
FROM INHERITANCE_CLAIM ic
JOIN BEQUEST_SETTLEMENT bs ON bs.settlement_id=ic.settlement_id
WHERE ic.beneficiary_id<>bs.beneficiary_id;

-- Negative test, execute separately and confirm it fails:
-- INSERT INTO ASSET_OWNERSHIP(asset_id,user_id,ownership_percentage,ownership_type)
-- VALUES(1,1,150,'SOLE');


-- Manual negative tests: run each independently after seed data is loaded.
-- A) Ownership total >100 must fail:
-- INSERT INTO ASSET_OWNERSHIP(asset_id,user_id,ownership_percentage,ownership_type)
-- VALUES(1,2,1,'TEST_OVERALLOCATE'); -- asset 1 already has 100% owned by user 1
--
-- B) Settlement whose beneficiary belongs to a different will must fail:
-- INSERT INTO BEQUEST_SETTLEMENT(version_id,beneficiary_id,asset_id,share_percentage,estimated_amount)
-- VALUES(1,3,1,10,850000); -- version 1 is will 1; beneficiary 3 is will 2
--
-- C) Settlement for asset not owned by the will owner must fail:
-- Create an asset without an ASSET_OWNERSHIP row for user 1, then attempt to allocate it
-- to beneficiary 1 under version 1.
--
-- D) Transaction rollback: temporarily add a test-only CHECK constraint that rejects
-- the initial version insert, call POST /api/wills, then verify no new WILL row exists.
-- Remove the temporary constraint immediately after the test.


-- Executable negative-test harness (MySQL 8). Each case should print EXPECTED_REJECTION.

-- Executable negative-test harness (MySQL 8).
-- The exception handlers are scoped only to the invalid INSERT statements.
-- Each test checks the specific trigger error, not just any SQL exception.

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_test_reject_overallocation$$

CREATE PROCEDURE sp_test_reject_overallocation()
BEGIN
  DECLARE v_error_message TEXT DEFAULT NULL;
  DECLARE v_inserted BOOLEAN DEFAULT FALSE;

  BEGIN
    DECLARE CONTINUE HANDLER FOR SQLEXCEPTION
    BEGIN
      GET DIAGNOSTICS CONDITION 1
        v_error_message = MESSAGE_TEXT;
    END;

    INSERT INTO ASSET_OWNERSHIP
      (asset_id, user_id, ownership_percentage, ownership_type)
    VALUES
      (1, 2, 1, 'TEST_OVERALLOCATE');

    IF v_error_message IS NULL THEN
  SET v_inserted = TRUE;
END IF;
  END;

  IF v_error_message =
     'Combined asset ownership cannot exceed 100 percent' THEN

    SELECT 'EXPECTED_REJECTION: ownership total > 100%'
      AS test_result;

  ELSE
    IF v_inserted THEN
      DELETE FROM ASSET_OWNERSHIP
      WHERE asset_id = 1
        AND user_id = 2
        AND ownership_type = 'TEST_OVERALLOCATE';
    END IF;

    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT =
        'TEST FAILED: expected ownership-limit trigger rejection was not received';
  END IF;
END$$


DROP PROCEDURE IF EXISTS sp_test_reject_cross_will_settlement$$

CREATE PROCEDURE sp_test_reject_cross_will_settlement()
BEGIN
  DECLARE v_error_message TEXT DEFAULT NULL;
  DECLARE v_inserted BOOLEAN DEFAULT FALSE;

  BEGIN
    DECLARE CONTINUE HANDLER FOR SQLEXCEPTION
    BEGIN
      GET DIAGNOSTICS CONDITION 1
        v_error_message = MESSAGE_TEXT;
    END;

    INSERT INTO BEQUEST_SETTLEMENT
      (version_id, beneficiary_id, asset_id,
       share_percentage, estimated_amount)
    VALUES
      (1, 3, 1, 1, 85000);

    IF v_error_message IS NULL THEN
  SET v_inserted = TRUE;
END IF;
  END;

  IF v_error_message =
     'Settlement version and beneficiary must belong to the same will' THEN

    SELECT 'EXPECTED_REJECTION: cross-will settlement'
      AS test_result;

  ELSE
    IF v_inserted THEN
      DELETE FROM BEQUEST_SETTLEMENT
      WHERE version_id = 1
        AND beneficiary_id = 3
        AND asset_id = 1;
    END IF;

    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT =
        'TEST FAILED: expected cross-will trigger rejection was not received';
  END IF;
END$$

DELIMITER ;

-- Run these after 01_schema.sql, 02_sample_data.sql, and 04_advanced_objects.sql:
-- CALL sp_test_reject_overallocation();
-- CALL sp_test_reject_cross_will_settlement();


-- Acceptance check 1: expected large dataset threshold after script 06.
SELECT COUNT(*) AS family_member_count,
       COUNT(*) >= 4000 AS meets_4000_row_requirement
FROM FAMILY_MEMBERS;

-- Per-table synthetic batch counts (additional rows, not total rows).
SELECT
 (SELECT COUNT(*) FROM USER_EMAIL WHERE email LIKE 'synthetic.v3.user.%@example.test') AS synthetic_users,
 (SELECT COUNT(*) FROM FAMILY_MEMBERS fm JOIN USER_EMAIL ue ON ue.user_id=fm.user_id
   WHERE ue.email LIKE 'synthetic.v3.user.%@example.test') AS synthetic_family_members,
 (SELECT COUNT(*) FROM WILL w JOIN USER_EMAIL ue ON ue.user_id=w.user_id
   WHERE ue.email LIKE 'synthetic.v3.user.%@example.test') AS synthetic_wills,
 (SELECT COUNT(*) FROM WILL_VERSION v JOIN WILL w ON w.will_id=v.will_id
   JOIN USER_EMAIL ue ON ue.user_id=w.user_id WHERE ue.email LIKE 'synthetic.v3.user.%@example.test') AS synthetic_versions,
 (SELECT COUNT(*) FROM WILL_EXECUTOR e JOIN WILL w ON w.will_id=e.will_id
   JOIN USER_EMAIL ue ON ue.user_id=w.user_id WHERE ue.email LIKE 'synthetic.v3.user.%@example.test') AS synthetic_executors,
 (SELECT COUNT(*) FROM BENEFICIARY b JOIN WILL w ON w.will_id=b.will_id
   JOIN USER_EMAIL ue ON ue.user_id=w.user_id WHERE ue.email LIKE 'synthetic.v3.user.%@example.test') AS synthetic_beneficiaries,
 (SELECT COUNT(*) FROM ASSET_OWNERSHIP ao JOIN USER_EMAIL ue ON ue.user_id=ao.user_id
   WHERE ue.email LIKE 'synthetic.v3.user.%@example.test') AS synthetic_ownerships,
 (SELECT COUNT(*) FROM BEQUEST_SETTLEMENT bs JOIN WILL_VERSION v ON v.version_id=bs.version_id
   JOIN WILL w ON w.will_id=v.will_id JOIN USER_EMAIL ue ON ue.user_id=w.user_id
   WHERE ue.email LIKE 'synthetic.v3.user.%@example.test') AS synthetic_settlements,
 (SELECT COUNT(*) FROM INHERITANCE_CLAIM ic JOIN BEQUEST_SETTLEMENT bs ON bs.settlement_id=ic.settlement_id
   JOIN WILL_VERSION v ON v.version_id=bs.version_id JOIN WILL w ON w.will_id=v.will_id
   JOIN USER_EMAIL ue ON ue.user_id=w.user_id WHERE ue.email LIKE 'synthetic.v3.user.%@example.test') AS synthetic_claims;

-- Acceptance check 2: column type must be LONGTEXT.
SHOW COLUMNS FROM WILL_VERSION LIKE 'content_summary';

-- Acceptance check 3: referential-integrity inspection; each query should return zero rows.
SELECT fm.family_member_id FROM FAMILY_MEMBERS fm
LEFT JOIN `USER` u ON u.user_id=fm.user_id WHERE u.user_id IS NULL;
SELECT b.beneficiary_id FROM BENEFICIARY b
LEFT JOIN WILL w ON w.will_id=b.will_id WHERE w.will_id IS NULL;
SELECT bs.settlement_id FROM BEQUEST_SETTLEMENT bs
LEFT JOIN WILL_VERSION v ON v.version_id=bs.version_id
LEFT JOIN BENEFICIARY b ON b.beneficiary_id=bs.beneficiary_id
WHERE v.version_id IS NULL OR b.beneficiary_id IS NULL;
SELECT ic.claim_id FROM INHERITANCE_CLAIM ic
LEFT JOIN BEQUEST_SETTLEMENT bs ON bs.settlement_id=ic.settlement_id
WHERE bs.settlement_id IS NULL;

-- Acceptance check 4: ownership totals must never exceed 100.
SELECT asset_id,SUM(ownership_percentage) AS ownership_total
FROM ASSET_OWNERSHIP GROUP BY asset_id
HAVING SUM(ownership_percentage)>100;

-- Acceptance check 5: allocation totals must not exceed the will owner's recorded share.
SELECT v.version_id,bs.asset_id,w.user_id,
       SUM(bs.share_percentage) AS allocated_percentage,
       MAX(ao.ownership_percentage) AS owner_percentage
FROM BEQUEST_SETTLEMENT bs
JOIN WILL_VERSION v ON v.version_id=bs.version_id
JOIN WILL w ON w.will_id=v.will_id
JOIN ASSET_OWNERSHIP ao ON ao.asset_id=bs.asset_id AND ao.user_id=w.user_id
GROUP BY v.version_id,bs.asset_id,w.user_id
HAVING SUM(bs.share_percentage)>MAX(ao.ownership_percentage);

-- Acceptance check 6: long-text round-trip check in a transaction.
-- This checks exact character length and prefix/suffix, then rolls back test row.
START TRANSACTION;
SET @clob_test = REPEAT('CLOB-EQUIVALENT-ROUNDTRIP-', 40000);
SET @clob_expected_len = CHAR_LENGTH(@clob_test);
INSERT INTO WILL_VERSION(will_id,version_number,version_status,content_summary,change_notes)
SELECT w.will_id,
       (SELECT COALESCE(MAX(v2.version_number),0)+1 FROM WILL_VERSION v2 WHERE v2.will_id=w.will_id),
       'DRAFT',@clob_test,'Automated LONGTEXT acceptance test'
FROM WILL w WHERE w.will_id=(SELECT MIN(will_id) FROM WILL)
LIMIT 1;
SET @clob_test_version_id=LAST_INSERT_ID();
SELECT @clob_expected_len AS expected_characters,
       CHAR_LENGTH(content_summary) AS retrieved_characters,
       CHAR_LENGTH(content_summary)=@clob_expected_len AS length_matches,
       LEFT(content_summary,26)='CLOB-EQUIVALENT-ROUNDTRIP-' AS prefix_matches,
       RIGHT(content_summary,26)='CLOB-EQUIVALENT-ROUNDTRIP-' AS suffix_matches
FROM WILL_VERSION WHERE version_id=@clob_test_version_id;
ROLLBACK;

-- Acceptance check 7: repeatability guard.
-- Run database/06_generate_synthetic_data.sql a second time; expected result is a
-- clear SIGNAL error: "Synthetic V3 batch already exists; refusing to duplicate it."


-- Safety/status notes:
-- The LONGTEXT acceptance test above uses START TRANSACTION and ROLLBACK.
-- The recursive CTE demonstration in 03_queries.sql also rolls back its temporary versions.
-- Negative trigger procedures are expected-rejection demonstrations; execute them manually
-- and confirm their reported EXPECTED_REJECTION result. They have not been run by packaging.
-- Preserve the original sample data; use only transaction-scoped temporary test changes.
