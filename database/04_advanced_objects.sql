
USE digital_will_db;
DELIMITER $$

-- =========================================================
-- 1. CLAIM REVIEW TIMESTAMP
-- =========================================================

DROP TRIGGER IF EXISTS trg_claim_review_timestamp$$
CREATE TRIGGER trg_claim_review_timestamp
BEFORE UPDATE ON INHERITANCE_CLAIM
FOR EACH ROW
BEGIN
  IF NEW.claim_status IN ('APPROVED','REJECTED','PAID')
     AND OLD.claim_status <> NEW.claim_status THEN
    SET NEW.reviewed_at = CURRENT_TIMESTAMP;
  END IF;

  IF NEW.claimed_amount < 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Claimed amount cannot be negative';
  END IF;
END$$


-- =========================================================
-- 2. SETTLEMENT AMOUNT CALCULATION
-- =========================================================

DROP TRIGGER IF EXISTS trg_settlement_amount_insert$$
CREATE TRIGGER trg_settlement_amount_insert
BEFORE INSERT ON BEQUEST_SETTLEMENT
FOR EACH ROW
BEGIN
  DECLARE asset_value DECIMAL(15,2);

  SELECT estimated_value INTO asset_value
  FROM ASSET
  WHERE asset_id = NEW.asset_id;

  IF NEW.share_percentage <= 0 OR NEW.share_percentage > 100 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Share percentage must be > 0 and <= 100';
  END IF;

  SET NEW.estimated_amount =
    ROUND(COALESCE(asset_value,0) * NEW.share_percentage / 100,2);
END$$


DROP TRIGGER IF EXISTS trg_settlement_amount_update$$
CREATE TRIGGER trg_settlement_amount_update
BEFORE UPDATE ON BEQUEST_SETTLEMENT
FOR EACH ROW
BEGIN
  DECLARE asset_value DECIMAL(15,2);

  SELECT estimated_value INTO asset_value
  FROM ASSET
  WHERE asset_id = NEW.asset_id;

  IF NEW.share_percentage <= 0 OR NEW.share_percentage > 100 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Share percentage must be > 0 and <= 100';
  END IF;

  SET NEW.estimated_amount =
    ROUND(COALESCE(asset_value,0) * NEW.share_percentage / 100,2);
END$$


-- =========================================================
-- 3. AGGREGATE ASSET OWNERSHIP PROTECTION
-- =========================================================

DROP TRIGGER IF EXISTS trg_ownership_total_insert$$
CREATE TRIGGER trg_ownership_total_insert
BEFORE INSERT ON ASSET_OWNERSHIP
FOR EACH ROW
BEGIN
  DECLARE v_total DECIMAL(7,2) DEFAULT 0;
  DECLARE v_asset BIGINT UNSIGNED DEFAULT NULL;

  SELECT asset_id INTO v_asset
  FROM ASSET
  WHERE asset_id = NEW.asset_id
  FOR UPDATE;

  SELECT COALESCE(SUM(ownership_percentage),0) INTO v_total
  FROM ASSET_OWNERSHIP
  WHERE asset_id = NEW.asset_id;

  IF v_total + NEW.ownership_percentage > 100 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Combined asset ownership cannot exceed 100 percent';
  END IF;
END$$


DROP TRIGGER IF EXISTS trg_ownership_total_update$$
CREATE TRIGGER trg_ownership_total_update
BEFORE UPDATE ON ASSET_OWNERSHIP
FOR EACH ROW
BEGIN
  DECLARE v_total DECIMAL(7,2) DEFAULT 0;
  DECLARE v_asset BIGINT UNSIGNED DEFAULT NULL;

  SELECT asset_id INTO v_asset
  FROM ASSET
  WHERE asset_id = NEW.asset_id
  FOR UPDATE;

  SELECT COALESCE(SUM(ownership_percentage),0) INTO v_total
  FROM ASSET_OWNERSHIP
  WHERE asset_id = NEW.asset_id
    AND ownership_id <> OLD.ownership_id;

  IF v_total + NEW.ownership_percentage > 100 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Combined asset ownership cannot exceed 100 percent';
  END IF;
END$$


-- =========================================================
-- 4. FINALIZED WILL VERSION IMMUTABILITY
-- =========================================================
-- FINALIZED versions cannot have their content modified.
-- FINALIZED -> SUPERSEDED is allowed for the finalization
-- procedure when a newer version is finalized.
-- SUPERSEDED versions cannot be modified.
-- FINALIZED and SUPERSEDED versions cannot be deleted.

DROP TRIGGER IF EXISTS trg_finalized_version_immutable_update$$
CREATE TRIGGER trg_finalized_version_immutable_update
BEFORE UPDATE ON WILL_VERSION
FOR EACH ROW
BEGIN
  IF OLD.version_status IN ('FINALIZED','SUPERSEDED') THEN

    IF NOT (NEW.will_id <=> OLD.will_id)
       OR NOT (NEW.version_number <=> OLD.version_number)
       OR NOT (NEW.created_at <=> OLD.created_at)
       OR NOT (NEW.content_summary <=> OLD.content_summary)
       OR NOT (NEW.finalized_at <=> OLD.finalized_at)
       OR NOT (NEW.change_notes <=> OLD.change_notes)
       OR NOT (
         NEW.version_status = OLD.version_status
         OR (
           OLD.version_status = 'FINALIZED'
           AND NEW.version_status = 'SUPERSEDED'
         )
       ) THEN

      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT =
          'Finalized or superseded will versions cannot be modified';

    END IF;
  END IF;
END$$


DROP TRIGGER IF EXISTS trg_finalized_version_immutable_delete$$
CREATE TRIGGER trg_finalized_version_immutable_delete
BEFORE DELETE ON WILL_VERSION
FOR EACH ROW
BEGIN
  IF OLD.version_status IN ('FINALIZED','SUPERSEDED') THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT =
        'Finalized or superseded will versions cannot be deleted';
  END IF;
END$$


-- =========================================================
-- 5. SETTLEMENT INTEGRITY ON INSERT
-- =========================================================
-- Ensures that the beneficiary and version belong to the
-- same will and that allocations do not exceed ownership.

DROP TRIGGER IF EXISTS trg_settlement_integrity_insert$$
CREATE TRIGGER trg_settlement_integrity_insert
BEFORE INSERT ON BEQUEST_SETTLEMENT
FOR EACH ROW
BEGIN
  DECLARE v_will_id BIGINT UNSIGNED DEFAULT NULL;
  DECLARE b_will_id BIGINT UNSIGNED DEFAULT NULL;
  DECLARE v_user_id BIGINT UNSIGNED DEFAULT NULL;
  DECLARE v_owner_pct DECIMAL(5,2) DEFAULT NULL;
  DECLARE v_allocated_pct DECIMAL(7,2) DEFAULT 0;
  DECLARE v_locked_asset BIGINT UNSIGNED DEFAULT NULL;

  SELECT will_id INTO v_will_id
  FROM WILL_VERSION
  WHERE version_id = NEW.version_id;

  SELECT will_id INTO b_will_id
  FROM BENEFICIARY
  WHERE beneficiary_id = NEW.beneficiary_id;

  IF v_will_id IS NULL OR b_will_id IS NULL
     OR v_will_id <> b_will_id THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT =
        'Settlement version and beneficiary must belong to the same will';
  END IF;

  SELECT user_id INTO v_user_id
  FROM WILL
  WHERE will_id = v_will_id;

  SELECT asset_id INTO v_locked_asset
  FROM ASSET
  WHERE asset_id = NEW.asset_id
  FOR UPDATE;

  SELECT MAX(ownership_percentage) INTO v_owner_pct
  FROM ASSET_OWNERSHIP
  WHERE asset_id = NEW.asset_id
    AND user_id = v_user_id;

  IF v_owner_pct IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT =
        'Will owner must have an ownership record for the allocated asset';
  END IF;

  SELECT COALESCE(SUM(share_percentage),0) INTO v_allocated_pct
  FROM BEQUEST_SETTLEMENT
  WHERE version_id = NEW.version_id
    AND asset_id = NEW.asset_id;

  IF v_allocated_pct + NEW.share_percentage > v_owner_pct THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT =
        'Total bequest allocation cannot exceed the will owner ownership percentage';
  END IF;
END$$


-- =========================================================
-- 6. SETTLEMENT INTEGRITY ON UPDATE
-- =========================================================

DROP TRIGGER IF EXISTS trg_settlement_integrity_update$$
CREATE TRIGGER trg_settlement_integrity_update
BEFORE UPDATE ON BEQUEST_SETTLEMENT
FOR EACH ROW
BEGIN
  DECLARE v_will_id BIGINT UNSIGNED DEFAULT NULL;
  DECLARE b_will_id BIGINT UNSIGNED DEFAULT NULL;
  DECLARE v_user_id BIGINT UNSIGNED DEFAULT NULL;
  DECLARE v_owner_pct DECIMAL(5,2) DEFAULT NULL;
  DECLARE v_allocated_pct DECIMAL(7,2) DEFAULT 0;
  DECLARE v_locked_asset BIGINT UNSIGNED DEFAULT NULL;

  SELECT will_id INTO v_will_id
  FROM WILL_VERSION
  WHERE version_id = NEW.version_id;

  SELECT will_id INTO b_will_id
  FROM BENEFICIARY
  WHERE beneficiary_id = NEW.beneficiary_id;

  IF v_will_id IS NULL OR b_will_id IS NULL
     OR v_will_id <> b_will_id THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT =
        'Settlement version and beneficiary must belong to the same will';
  END IF;

  SELECT user_id INTO v_user_id
  FROM WILL
  WHERE will_id = v_will_id;

  SELECT asset_id INTO v_locked_asset
  FROM ASSET
  WHERE asset_id = NEW.asset_id
  FOR UPDATE;

  SELECT MAX(ownership_percentage) INTO v_owner_pct
  FROM ASSET_OWNERSHIP
  WHERE asset_id = NEW.asset_id
    AND user_id = v_user_id;

  IF v_owner_pct IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT =
        'Will owner must have an ownership record for the allocated asset';
  END IF;

  SELECT COALESCE(SUM(share_percentage),0) INTO v_allocated_pct
  FROM BEQUEST_SETTLEMENT
  WHERE version_id = NEW.version_id
    AND asset_id = NEW.asset_id
    AND settlement_id <> OLD.settlement_id;

  IF v_allocated_pct + NEW.share_percentage > v_owner_pct THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT =
        'Total bequest allocation cannot exceed the will owner ownership percentage';
  END IF;
END$$


-- =========================================================
-- 7. ESTIMATED SHARE FUNCTION
-- =========================================================

DROP FUNCTION IF EXISTS fn_estimated_share$$
CREATE FUNCTION fn_estimated_share(
  p_asset_id BIGINT UNSIGNED,
  p_share DECIMAL(5,2)
)
RETURNS DECIMAL(15,2)
NOT DETERMINISTIC
READS SQL DATA
BEGIN
  DECLARE v_value DECIMAL(15,2) DEFAULT 0;

  SELECT COALESCE(MAX(estimated_value),0) INTO v_value
  FROM ASSET
  WHERE asset_id = p_asset_id;

  RETURN ROUND(v_value * p_share / 100,2);
END$$


-- =========================================================
-- 8. FINALIZE WILL PROCEDURE
-- =========================================================

DROP PROCEDURE IF EXISTS sp_finalize_will$$
CREATE PROCEDURE sp_finalize_will(
  IN p_will_id BIGINT UNSIGNED,
  IN p_user_id BIGINT UNSIGNED
)
BEGIN
  DECLARE v_version_id BIGINT UNSIGNED DEFAULT NULL;
  DECLARE v_owner BIGINT UNSIGNED DEFAULT NULL;
  DECLARE v_will_status VARCHAR(30) DEFAULT NULL;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  -- Lock the will and retrieve its current details
  SELECT user_id, current_version_id, status
  INTO v_owner, v_version_id, v_will_status
  FROM WILL
  WHERE will_id = p_will_id
  FOR UPDATE;

  -- Verify ownership
  IF v_owner IS NULL OR v_owner <> p_user_id THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Will not found or not owned by this user';
  END IF;

  -- Only draft wills can be finalized
  IF v_will_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Only draft wills can be finalized';
  END IF;

  -- Verify that a current version exists
  IF v_version_id IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Create a version before finalizing';
  END IF;

  -- Finalize only if the current version is still a draft
  UPDATE WILL_VERSION
  SET version_status = 'FINALIZED',
      finalized_at = CURRENT_TIMESTAMP
  WHERE version_id = v_version_id
    AND will_id = p_will_id
    AND version_status = 'DRAFT';

  IF ROW_COUNT() = 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Current version is not in draft status';
  END IF;

  -- Mark any older finalized versions as superseded
  UPDATE WILL_VERSION
  SET version_status = 'SUPERSEDED'
  WHERE will_id = p_will_id
    AND version_status = 'FINALIZED'
    AND version_id <> v_version_id;

  -- Update the will status
  UPDATE WILL
  SET status = 'FINALIZED'
  WHERE will_id = p_will_id;

  COMMIT;
END$$

DELIMITER ;

-- =========================================================
-- 9. FUNCTION DEMONSTRATION
-- =========================================================

SELECT fn_estimated_share(1,25.00) AS quarter_share_value;

-- Demo only:
-- CALL sp_finalize_will(1,1);

-- Demo only:
-- UPDATE INHERITANCE_CLAIM
-- SET claim_status = 'APPROVED'
-- WHERE claim_id = 1;
