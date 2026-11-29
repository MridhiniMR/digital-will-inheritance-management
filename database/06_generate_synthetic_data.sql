-- Digital Will DBMS mini-project: deterministic synthetic data batch.
-- Requires MySQL 8.0.16+ and successful execution of 01_schema.sql,
-- 02_sample_data.sql, and 04_advanced_objects.sql.
-- This script inserts ADDITIONAL rows; it does not delete or alter the original demo rows.
-- It refuses a second run if any generated-batch marker email already exists.
USE digital_will_db;
SET SESSION cte_max_recursion_depth = 6000;

DELIMITER $$
DROP PROCEDURE IF EXISTS sp_generate_synthetic_batch$$
CREATE PROCEDURE sp_generate_synthetic_batch()
BEGIN
  DECLARE v_counter BIGINT UNSIGNED DEFAULT 0;
  DECLARE b_user BIGINT UNSIGNED;
  DECLARE b_family BIGINT UNSIGNED;
  DECLARE b_will BIGINT UNSIGNED;
  DECLARE b_version BIGINT UNSIGNED;
  DECLARE b_executor BIGINT UNSIGNED;
  DECLARE b_beneficiary BIGINT UNSIGNED;
  DECLARE b_asset BIGINT UNSIGNED;
  DECLARE b_ownership BIGINT UNSIGNED;
  DECLARE b_settlement BIGINT UNSIGNED;
  DECLARE b_claim BIGINT UNSIGNED;
    -- Roll back the entire batch and remove temporary mapping tables on failure.
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;

    DROP TEMPORARY TABLE IF EXISTS tmp_settlement_map;
    DROP TEMPORARY TABLE IF EXISTS tmp_beneficiary_map;
    DROP TEMPORARY TABLE IF EXISTS tmp_will_map;
    DROP TEMPORARY TABLE IF EXISTS tmp_family_map;
    DROP TEMPORARY TABLE IF EXISTS tmp_user_map;
    DROP TEMPORARY TABLE IF EXISTS tmp_n;

    RESIGNAL;
  END;
  -- Guard against duplicate execution of this batch.
  IF EXISTS (SELECT 1 FROM USER_EMAIL WHERE email LIKE 'synthetic.v3.user.%@example.test') THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT='Synthetic V3 batch already exists; refusing to duplicate it.';
  END IF;

  -- Explicit ID ranges are derived from the current data, then captured in mapping tables.
  -- The +1000 gap is intentional and does not assume IDs start at 1.
  SELECT COALESCE(MAX(user_id),0)+1000 INTO b_user FROM `USER`;
  SELECT COALESCE(MAX(family_member_id),0)+1000 INTO b_family FROM FAMILY_MEMBERS;
  SELECT COALESCE(MAX(will_id),0)+1000 INTO b_will FROM WILL;
  SELECT COALESCE(MAX(version_id),0)+1000 INTO b_version FROM WILL_VERSION;
  SELECT COALESCE(MAX(executor_id),0)+1000 INTO b_executor FROM WILL_EXECUTOR;
  SELECT COALESCE(MAX(beneficiary_id),0)+1000 INTO b_beneficiary FROM BENEFICIARY;
  SELECT COALESCE(MAX(asset_id),0)+1000 INTO b_asset FROM ASSET;
  SELECT COALESCE(MAX(ownership_id),0)+1000 INTO b_ownership FROM ASSET_OWNERSHIP;
  SELECT COALESCE(MAX(settlement_id),0)+1000 INTO b_settlement FROM BEQUEST_SETTLEMENT;
  SELECT COALESCE(MAX(claim_id),0)+1000 INTO b_claim FROM INHERITANCE_CLAIM;

  CREATE TEMPORARY TABLE tmp_n (n INT UNSIGNED PRIMARY KEY);
  INSERT INTO tmp_n(n)
  SELECT d0.d + 10*d1.d + 100*d2.d + 1000*d3.d + 1
  FROM
    (SELECT 0 d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
     UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) d0
  CROSS JOIN
    (SELECT 0 d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
     UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) d1
  CROSS JOIN
    (SELECT 0 d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
     UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) d2
  CROSS JOIN
    (SELECT 0 d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
     UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) d3
  WHERE d0.d + 10*d1.d + 100*d2.d + 1000*d3.d < 4000;

  CREATE TEMPORARY TABLE tmp_user_map (
    n INT UNSIGNED PRIMARY KEY, user_id BIGINT UNSIGNED UNIQUE
  );
  INSERT INTO tmp_user_map SELECT n, b_user+n-1 FROM tmp_n WHERE n<=500;

  CREATE TEMPORARY TABLE tmp_family_map (
    n INT UNSIGNED PRIMARY KEY, user_n INT UNSIGNED, slot_n INT UNSIGNED,
    family_member_id BIGINT UNSIGNED UNIQUE
  );
  INSERT INTO tmp_family_map
  SELECT n, FLOOR((n-1)/8)+1, MOD(n-1,8)+1, b_family+n-1 FROM tmp_n;

  CREATE TEMPORARY TABLE tmp_will_map (
    n INT UNSIGNED PRIMARY KEY, user_id BIGINT UNSIGNED, will_id BIGINT UNSIGNED UNIQUE,
    version_id BIGINT UNSIGNED UNIQUE, executor_id BIGINT UNSIGNED UNIQUE,
    asset_id BIGINT UNSIGNED UNIQUE, ownership_id BIGINT UNSIGNED UNIQUE
  );
  INSERT INTO tmp_will_map
  SELECT n, b_user+n-1, b_will+n-1, b_version+n-1, b_executor+n-1,
         b_asset+n-1, b_ownership+n-1
  FROM tmp_n WHERE n<=500;

  CREATE TEMPORARY TABLE tmp_beneficiary_map (
    n INT UNSIGNED PRIMARY KEY, will_n INT UNSIGNED, slot_n INT UNSIGNED,
    beneficiary_id BIGINT UNSIGNED UNIQUE
  );
  INSERT INTO tmp_beneficiary_map
  SELECT n, FLOOR((n-1)/2)+1, MOD(n-1,2)+1, b_beneficiary+n-1
  FROM tmp_n WHERE n<=1000;

  CREATE TEMPORARY TABLE tmp_settlement_map (
    n INT UNSIGNED PRIMARY KEY, will_n INT UNSIGNED, slot_n INT UNSIGNED,
    settlement_id BIGINT UNSIGNED UNIQUE, beneficiary_id BIGINT UNSIGNED,
    version_id BIGINT UNSIGNED, asset_id BIGINT UNSIGNED
  );
  INSERT INTO tmp_settlement_map
  SELECT n, FLOOR((n-1)/2)+1, MOD(n-1,2)+1,
         b_settlement+n-1,
         b_beneficiary+n-1,
         b_version+FLOOR((n-1)/2),
         b_asset+FLOOR((n-1)/2)
  FROM tmp_n WHERE n<=1000;
  START TRANSACTION;
  -- 500 synthetic users plus all required related records.
  INSERT INTO `USER`(user_id,first_name,last_name,password_hash,date_of_birth,street,city,state,postal_code)
  SELECT user_id,CONCAT('Synthetic',LPAD(n,4,'0')),CONCAT('Owner',LPAD(n,4,'0')),
         '$2b$12$synthetic_not_for_login',DATE_ADD('1970-01-01',INTERVAL MOD(n,15000) DAY),
         CONCAT('Test Street ',n),'Example City','Example State',LPAD(MOD(n,999999),6,'0')
  FROM tmp_user_map;

  INSERT INTO USER_EMAIL(user_id,email)
  SELECT user_id,CONCAT('synthetic.v3.user.',LPAD(n,4,'0'),'@example.test') FROM tmp_user_map;
  INSERT INTO USER_PHONE(user_id,phone)
  SELECT user_id,CONCAT('+999',LPAD(n,10,'0')) FROM tmp_user_map;
  INSERT INTO APP_USER_ROLE(user_id,role,account_status)
  SELECT user_id,'USER','ACTIVE' FROM tmp_user_map;

  INSERT INTO FAMILY_MEMBERS(family_member_id,user_id,first_name,last_name,relationship,date_of_birth)
  SELECT fm.family_member_id,um.user_id,
         CONCAT('Family',LPAD(fm.n,5,'0')),CONCAT('Member',LPAD(fm.n,5,'0')),
         CASE fm.slot_n WHEN 1 THEN 'Spouse' WHEN 2 THEN 'Child' WHEN 3 THEN 'Parent'
           WHEN 4 THEN 'Sibling' WHEN 5 THEN 'Child' WHEN 6 THEN 'Relative'
           WHEN 7 THEN 'Relative' ELSE 'Relative' END,
         DATE_ADD('1950-01-01',INTERVAL MOD(fm.n,20000) DAY)
  FROM tmp_family_map fm JOIN tmp_user_map um ON um.n=fm.user_n;

  INSERT INTO FAMILY_MEMBER_EMAIL(family_member_id,email)
  SELECT family_member_id,CONCAT('synthetic.v3.family.',LPAD(n,5,'0'),'@example.test') FROM tmp_family_map;
  INSERT INTO FAMILY_MEMBER_PHONE(family_member_id,phone)
  SELECT family_member_id,CONCAT('+998',LPAD(n,10,'0')) FROM tmp_family_map;

  INSERT INTO WILL(will_id,user_id,will_title,status)
  SELECT will_id,user_id,CONCAT('Synthetic Will ',LPAD(n,4,'0')),'DRAFT' FROM tmp_will_map;

  INSERT INTO WILL_VERSION(version_id,will_id,version_number,version_status,content_summary,change_notes)
  SELECT version_id,will_id,1,'DRAFT',
         CONCAT('Synthetic will document for owner ',LPAD(n,4,'0'),
                '. This is fictional test content. Asset allocation and beneficiary details are for DBMS testing only.'),
         'Generated by database/06_generate_synthetic_data.sql'
  FROM tmp_will_map;
  UPDATE WILL w JOIN tmp_will_map m ON m.will_id=w.will_id
  SET w.current_version_id=m.version_id;

  INSERT INTO WILL_EXECUTOR(executor_id,will_id,executor_name,executor_role,status,family_member_id)
  SELECT m.executor_id,m.will_id,CONCAT('Executor ',LPAD(m.n,4,'0')),'Synthetic Executor','PROPOSED',
         fm.family_member_id
  FROM tmp_will_map m JOIN tmp_family_map fm ON fm.user_n=m.n AND fm.slot_n=3;
  INSERT INTO EXECUTOR_EMAIL(executor_id,email)
  SELECT executor_id,CONCAT('synthetic.v3.executor.',LPAD(n,4,'0'),'@example.test') FROM tmp_will_map;
  INSERT INTO EXECUTOR_PHONE(executor_id,phone)
  SELECT executor_id,CONCAT('+997',LPAD(n,10,'0')) FROM tmp_will_map;

  INSERT INTO BENEFICIARY(beneficiary_id,will_id,first_name,last_name,relationship,user_id,family_member_id)
  SELECT bm.beneficiary_id,wm.will_id,
         CONCAT('Beneficiary',LPAD(bm.n,4,'0')),CONCAT('Synthetic',LPAD(bm.n,4,'0')),
         IF(bm.slot_n=1,'Spouse','Child'),NULL,fm.family_member_id
  FROM tmp_beneficiary_map bm
  JOIN tmp_will_map wm ON wm.n=bm.will_n
  JOIN tmp_family_map fm ON fm.user_n=bm.will_n AND fm.slot_n=bm.slot_n;

  INSERT INTO BENEFICIARY_EMAIL(beneficiary_id,email)
  SELECT beneficiary_id,CONCAT('synthetic.v3.beneficiary.',LPAD(n,4,'0'),'@example.test')
  FROM tmp_beneficiary_map;
  INSERT INTO BENEFICIARY_PHONE(beneficiary_id,phone)
  SELECT beneficiary_id,CONCAT('+996',LPAD(n,10,'0')) FROM tmp_beneficiary_map;

  INSERT INTO ASSET(asset_id,asset_name,asset_type,description,estimated_value,location,acquisition_date)
  SELECT asset_id,CONCAT('Synthetic Asset ',LPAD(n,4,'0')),
         CASE MOD(n,4) WHEN 0 THEN 'PROPERTY' WHEN 1 THEN 'INVESTMENT'
           WHEN 2 THEN 'VEHICLE' ELSE 'OTHER' END,
         'Fictional asset for DBMS test data only',100000 + n*100,
         'Example Location',NULL
  FROM tmp_will_map;
  INSERT INTO ASSET_DOCUMENT(asset_id,document_reference)
  SELECT asset_id,CONCAT('SYNTH-V3-DOC-',LPAD(n,4,'0')) FROM tmp_will_map;

  INSERT INTO ASSET_OWNERSHIP(ownership_id,asset_id,user_id,ownership_percentage,ownership_type)
  SELECT ownership_id,asset_id,user_id,100.00,'SOLE' FROM tmp_will_map;

  -- Each version allocates its own asset 60/40 to its two beneficiaries.
  -- Existing triggers validate same-will membership, ownership and total owner share.
  INSERT INTO BEQUEST_SETTLEMENT(settlement_id,version_id,beneficiary_id,asset_id,share_percentage,estimated_amount,settlement_status,notes)
  SELECT sm.settlement_id,sm.version_id,sm.beneficiary_id,sm.asset_id,
         IF(sm.slot_n=1,60.00,40.00),0,'PLANNED','Synthetic allocation; fictional data'
  FROM tmp_settlement_map sm;

  INSERT INTO INHERITANCE_CLAIM(claim_id,settlement_id,beneficiary_id,claimed_amount,claim_status,remarks)
  SELECT b_claim+sm.n-1,sm.settlement_id,sm.beneficiary_id,1000,'SUBMITTED',
         'Synthetic claim for database testing only'
  FROM tmp_settlement_map sm;
  COMMIT;
  DROP TEMPORARY TABLE tmp_settlement_map;
  DROP TEMPORARY TABLE tmp_beneficiary_map;
  DROP TEMPORARY TABLE tmp_will_map;
  DROP TEMPORARY TABLE tmp_family_map;
  DROP TEMPORARY TABLE tmp_user_map;
  DROP TEMPORARY TABLE tmp_n;

  SELECT 'Synthetic batch created' AS result,
         500 AS users_added,4000 AS family_members_added,500 AS wills_added,
         500 AS versions_added,500 AS executors_added,1000 AS beneficiaries_added,
         500 AS assets_added,1000 AS settlements_added,1000 AS claims_added;
END$$
DELIMITER ;

CALL sp_generate_synthetic_batch();
DROP PROCEDURE sp_generate_synthetic_batch;
