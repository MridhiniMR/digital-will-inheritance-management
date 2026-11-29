USE digital_will_db;

-- DML demonstration in a transaction
START TRANSACTION;
INSERT INTO ASSET(asset_name,asset_type,description,estimated_value,location)
VALUES ('Temporary DML Demo','OTHER','Delete after DML demonstration',25000,'Bengaluru');
SET @demo_asset = LAST_INSERT_ID();
UPDATE ASSET SET estimated_value=27500 WHERE asset_id=@demo_asset;
DELETE FROM ASSET WHERE asset_id=@demo_asset;
COMMIT;

-- INNER JOIN
SELECT w.will_id,w.will_title,u.first_name,u.last_name,w.status
FROM WILL w JOIN `USER` u ON u.user_id=w.user_id;

-- LEFT JOIN: users can have zero or more email addresses
SELECT u.user_id,u.first_name,u.last_name,ue.email
FROM `USER` u LEFT JOIN USER_EMAIL ue ON ue.user_id=u.user_id
ORDER BY u.user_id,ue.email;

-- Multi-table bequest details
SELECT bs.settlement_id,w.will_title,v.version_number,
       CONCAT(b.first_name,' ',b.last_name) AS beneficiary,
       a.asset_name,bs.share_percentage,bs.estimated_amount
FROM BEQUEST_SETTLEMENT bs
JOIN WILL_VERSION v ON v.version_id=bs.version_id
JOIN WILL w ON w.will_id=v.will_id
JOIN BENEFICIARY b ON b.beneficiary_id=bs.beneficiary_id
JOIN ASSET a ON a.asset_id=bs.asset_id;

-- Nested subquery
SELECT asset_id,asset_name,estimated_value FROM ASSET
WHERE estimated_value > (SELECT AVG(estimated_value) FROM ASSET);

-- Correlated EXISTS
SELECT b.beneficiary_id,b.first_name,b.last_name
FROM BENEFICIARY b
WHERE EXISTS (SELECT 1 FROM INHERITANCE_CLAIM ic WHERE ic.beneficiary_id=b.beneficiary_id);

-- GROUP BY and HAVING
SELECT w.will_id,w.will_title,COUNT(b.beneficiary_id) AS beneficiary_count
FROM WILL w JOIN BENEFICIARY b ON b.will_id=w.will_id
GROUP BY w.will_id,w.will_title HAVING COUNT(b.beneficiary_id)>=2;

-- Recursive CTE over version numbers
WITH RECURSIVE version_chain AS (
  SELECT version_id,will_id,version_number,version_status
  FROM WILL_VERSION WHERE will_id=1 AND version_number=1
  UNION ALL
  SELECT v.version_id,v.will_id,v.version_number,v.version_status
  FROM WILL_VERSION v JOIN version_chain vc
    ON v.will_id=vc.will_id AND v.version_number=vc.version_number+1
)
SELECT * FROM version_chain ORDER BY version_number;

-- Window function
SELECT asset_name,estimated_value,
       DENSE_RANK() OVER(ORDER BY estimated_value DESC) AS value_rank
FROM ASSET;

-- View
CREATE OR REPLACE VIEW V_CLAIM_OVERVIEW AS
SELECT ic.claim_id,ic.claim_date,ic.claim_status,ic.claimed_amount,
       CONCAT(b.first_name,' ',b.last_name) AS beneficiary,
       bs.settlement_id,a.asset_name
FROM INHERITANCE_CLAIM ic
JOIN BENEFICIARY b ON b.beneficiary_id=ic.beneficiary_id
JOIN BEQUEST_SETTLEMENT bs ON bs.settlement_id=ic.settlement_id
JOIN ASSET a ON a.asset_id=bs.asset_id;
SELECT * FROM V_CLAIM_OVERVIEW;

-- Allocation totals must be assessed per version and asset.
SELECT version_id,asset_id,SUM(share_percentage) AS allocated_percentage
FROM BEQUEST_SETTLEMENT
GROUP BY version_id,asset_id
ORDER BY version_id,asset_id;

-- Ownership total query; expected to be <= 100 for each asset.
SELECT asset_id,SUM(ownership_percentage) AS ownership_total
FROM ASSET_OWNERSHIP GROUP BY asset_id;


-- Large-dataset demonstration queries
SELECT COUNT(*) AS family_member_rows FROM FAMILY_MEMBERS;
SELECT w.status,COUNT(*) AS wills_by_status FROM WILL w GROUP BY w.status;
SELECT a.asset_type,COUNT(*) AS asset_count,AVG(a.estimated_value) AS average_value
FROM ASSET a GROUP BY a.asset_type ORDER BY asset_count DESC;
SELECT w.will_id,w.will_title,COUNT(DISTINCT b.beneficiary_id) AS beneficiaries,
       COUNT(DISTINCT bs.settlement_id) AS allocations
FROM WILL w LEFT JOIN WILL_VERSION v ON v.will_id=w.will_id
LEFT JOIN BENEFICIARY b ON b.will_id=w.will_id
LEFT JOIN BEQUEST_SETTLEMENT bs ON bs.version_id=v.version_id
GROUP BY w.will_id,w.will_title ORDER BY allocations DESC LIMIT 20;

-- Large-text/CLOB-equivalent demonstration. Run once on the populated database.
-- It inserts a generated test document, checks its length, then deletes it.
START TRANSACTION;
SET @long_text = REPEAT('SYNTHETIC-WILL-DOCUMENT-0123456789-', 50000);
INSERT INTO WILL_VERSION(will_id,version_number,version_status,content_summary,change_notes)
SELECT will_id, COALESCE(MAX(version_number),0)+1, 'DRAFT', @long_text, 'LONGTEXT round-trip test'
FROM WILL_VERSION WHERE will_id=(SELECT MIN(will_id) FROM WILL) GROUP BY will_id;
SET @long_text_version_id = LAST_INSERT_ID();
SELECT version_id,CHAR_LENGTH(content_summary) AS stored_characters,
       OCTET_LENGTH(content_summary) AS stored_bytes,
       LEFT(content_summary,35) AS document_prefix,
       RIGHT(content_summary,35) AS document_suffix
FROM WILL_VERSION WHERE version_id=@long_text_version_id;
ROLLBACK;


-- Recursive CTE demonstration: create two additional versions for will_id=1,
-- query the version chain, and roll back the demo rows.
START TRANSACTION;
INSERT INTO WILL_VERSION(will_id,version_number,version_status,content_summary,change_notes)
SELECT 1, COALESCE(MAX(version_number),0)+1,'DRAFT',
       'Synthetic recursion demonstration version 2','Temporary recursive CTE demo'
FROM WILL_VERSION WHERE will_id=1;
INSERT INTO WILL_VERSION(will_id,version_number,version_status,content_summary,change_notes)
SELECT 1, COALESCE(MAX(version_number),0)+1,'DRAFT',
       'Synthetic recursion demonstration version 3','Temporary recursive CTE demo'
FROM WILL_VERSION WHERE will_id=1;

WITH RECURSIVE version_chain AS (
  SELECT version_id,will_id,version_number,version_status
  FROM WILL_VERSION WHERE will_id=1 AND version_number=1
  UNION ALL
  SELECT v.version_id,v.will_id,v.version_number,v.version_status
  FROM WILL_VERSION v
  JOIN version_chain vc ON v.will_id=vc.will_id AND v.version_number=vc.version_number+1
)
SELECT * FROM version_chain ORDER BY version_number;
ROLLBACK;
