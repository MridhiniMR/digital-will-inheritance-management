CREATE DATABASE IF NOT EXISTS digital_will_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE digital_will_db;

-- Core entity 1: USER. email and phone are multivalued and mapped to child relations.
CREATE TABLE `USER` (
  user_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  first_name VARCHAR(80) NOT NULL,
  last_name VARCHAR(80) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  date_of_birth DATE NULL,
  street VARCHAR(150) NULL,
  city VARCHAR(100) NULL,
  state VARCHAR(100) NULL,
  postal_code VARCHAR(15) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE USER_EMAIL (
  user_id BIGINT UNSIGNED NOT NULL,
  email VARCHAR(254) NOT NULL,
  PRIMARY KEY (user_id,email),
  UNIQUE KEY uq_user_email_login (email),
  CONSTRAINT fk_user_email_user FOREIGN KEY (user_id) REFERENCES `USER`(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE USER_PHONE (
  user_id BIGINT UNSIGNED NOT NULL,
  phone VARCHAR(25) NOT NULL,
  PRIMARY KEY (user_id,phone),
  CONSTRAINT fk_user_phone_user FOREIGN KEY (user_id) REFERENCES `USER`(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Application roles are stored separately from the supplied ERD attributes.
CREATE TABLE APP_USER_ROLE (
  user_id BIGINT UNSIGNED PRIMARY KEY,
  role ENUM('USER','ADMIN') NOT NULL DEFAULT 'USER',
  account_status ENUM('ACTIVE','DISABLED') NOT NULL DEFAULT 'ACTIVE',
  CONSTRAINT fk_app_role_user FOREIGN KEY (user_id) REFERENCES `USER`(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Core entity 2: FAMILY_MEMBERS. Contact details are multivalued child relations.
CREATE TABLE FAMILY_MEMBERS (
  family_member_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  first_name VARCHAR(80) NOT NULL,
  last_name VARCHAR(80) NOT NULL,
  relationship VARCHAR(60) NOT NULL,
  date_of_birth DATE NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_family_user FOREIGN KEY (user_id) REFERENCES `USER`(user_id) ON DELETE CASCADE,
  INDEX idx_family_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE FAMILY_MEMBER_EMAIL (
  family_member_id BIGINT UNSIGNED NOT NULL,
  email VARCHAR(254) NOT NULL,
  PRIMARY KEY (family_member_id,email),
  CONSTRAINT fk_family_email_family FOREIGN KEY (family_member_id) REFERENCES FAMILY_MEMBERS(family_member_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE FAMILY_MEMBER_PHONE (
  family_member_id BIGINT UNSIGNED NOT NULL,
  phone VARCHAR(25) NOT NULL,
  PRIMARY KEY (family_member_id,phone),
  CONSTRAINT fk_family_phone_family FOREIGN KEY (family_member_id) REFERENCES FAMILY_MEMBERS(family_member_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Core entity 3: WILL. Add current-version composite FK after WILL_VERSION exists.
CREATE TABLE WILL (
  will_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  will_title VARCHAR(150) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  current_version_id BIGINT UNSIGNED NULL,
  status ENUM('DRAFT','PENDING_REVIEW','FINALIZED','REVOKED') NOT NULL DEFAULT 'DRAFT',
  CONSTRAINT fk_will_user FOREIGN KEY (user_id) REFERENCES `USER`(user_id) ON DELETE CASCADE,
  INDEX idx_will_user_status (user_id,status)
) ENGINE=InnoDB;

-- Core entity 4: WILL_VERSION
CREATE TABLE WILL_VERSION (
  version_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  will_id BIGINT UNSIGNED NOT NULL,
  version_number INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  version_status ENUM('DRAFT','FINALIZED','SUPERSEDED') NOT NULL DEFAULT 'DRAFT',
  content_summary LONGTEXT NULL,
  finalized_at DATETIME NULL,
  change_notes VARCHAR(500) NULL,
  CONSTRAINT fk_version_will FOREIGN KEY (will_id) REFERENCES WILL(will_id) ON DELETE CASCADE,
  CONSTRAINT uq_will_version_number UNIQUE (will_id,version_number),
  CONSTRAINT uq_version_will_pair UNIQUE (will_id,version_id),
  CONSTRAINT chk_version_number CHECK (version_number > 0),
  INDEX idx_version_will (will_id,version_number)
) ENGINE=InnoDB;

ALTER TABLE WILL
  ADD CONSTRAINT fk_will_current_version_same_will
  FOREIGN KEY (will_id,current_version_id)
  REFERENCES WILL_VERSION(will_id,version_id)
  ON DELETE RESTRICT;

-- Core entity 5: WILL_EXECUTOR. Email/phone multivalued child relations.
CREATE TABLE WILL_EXECUTOR (
  executor_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  will_id BIGINT UNSIGNED NOT NULL,
  executor_name VARCHAR(170) NOT NULL,
  executor_role VARCHAR(80) NOT NULL DEFAULT 'Executor',
  appointment_date DATE NULL,
  status ENUM('PROPOSED','ACCEPTED','DECLINED','REMOVED') NOT NULL DEFAULT 'PROPOSED',
  family_member_id BIGINT UNSIGNED NULL,
  CONSTRAINT fk_executor_will FOREIGN KEY (will_id) REFERENCES WILL(will_id) ON DELETE CASCADE,
  CONSTRAINT fk_executor_family FOREIGN KEY (family_member_id) REFERENCES FAMILY_MEMBERS(family_member_id) ON DELETE SET NULL,
  INDEX idx_executor_will (will_id)
) ENGINE=InnoDB;

CREATE TABLE EXECUTOR_EMAIL (
  executor_id BIGINT UNSIGNED NOT NULL,
  email VARCHAR(254) NOT NULL,
  PRIMARY KEY (executor_id,email),
  CONSTRAINT fk_executor_email_executor FOREIGN KEY (executor_id) REFERENCES WILL_EXECUTOR(executor_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE EXECUTOR_PHONE (
  executor_id BIGINT UNSIGNED NOT NULL,
  phone VARCHAR(25) NOT NULL,
  PRIMARY KEY (executor_id,phone),
  CONSTRAINT fk_executor_phone_executor FOREIGN KEY (executor_id) REFERENCES WILL_EXECUTOR(executor_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Core entity 6: BENEFICIARY. Email/phone multivalued child relations.
CREATE TABLE BENEFICIARY (
  beneficiary_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  will_id BIGINT UNSIGNED NOT NULL,
  first_name VARCHAR(80) NOT NULL,
  last_name VARCHAR(80) NOT NULL,
  relationship VARCHAR(60) NOT NULL,
  user_id BIGINT UNSIGNED NULL,
  family_member_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_beneficiary_will FOREIGN KEY (will_id) REFERENCES WILL(will_id) ON DELETE CASCADE,
  CONSTRAINT fk_beneficiary_user FOREIGN KEY (user_id) REFERENCES `USER`(user_id) ON DELETE SET NULL,
  CONSTRAINT fk_beneficiary_family FOREIGN KEY (family_member_id) REFERENCES FAMILY_MEMBERS(family_member_id) ON DELETE SET NULL,
  CONSTRAINT uq_beneficiary_will_pair UNIQUE (will_id,beneficiary_id),
  INDEX idx_beneficiary_will (will_id)
) ENGINE=InnoDB;

CREATE TABLE BENEFICIARY_EMAIL (
  beneficiary_id BIGINT UNSIGNED NOT NULL,
  email VARCHAR(254) NOT NULL,
  PRIMARY KEY (beneficiary_id,email),
  CONSTRAINT fk_beneficiary_email_beneficiary FOREIGN KEY (beneficiary_id) REFERENCES BENEFICIARY(beneficiary_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE BENEFICIARY_PHONE (
  beneficiary_id BIGINT UNSIGNED NOT NULL,
  phone VARCHAR(25) NOT NULL,
  PRIMARY KEY (beneficiary_id,phone),
  CONSTRAINT fk_beneficiary_phone_beneficiary FOREIGN KEY (beneficiary_id) REFERENCES BENEFICIARY(beneficiary_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Core entity 7: ASSET. document_reference is multivalued.
CREATE TABLE ASSET (
  asset_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  asset_name VARCHAR(150) NOT NULL,
  asset_type ENUM('PROPERTY','BANK_ACCOUNT','INVESTMENT','VEHICLE','JEWELLERY','OTHER') NOT NULL DEFAULT 'OTHER',
  description TEXT NULL,
  estimated_value DECIMAL(15,2) NULL,
  location VARCHAR(255) NULL,
  acquisition_date DATE NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_asset_value CHECK (estimated_value IS NULL OR estimated_value >= 0),
  INDEX idx_asset_type (asset_type)
) ENGINE=InnoDB;

CREATE TABLE ASSET_DOCUMENT (
  asset_id BIGINT UNSIGNED NOT NULL,
  document_reference VARCHAR(255) NOT NULL,
  PRIMARY KEY (asset_id,document_reference),
  CONSTRAINT fk_asset_document_asset FOREIGN KEY (asset_id) REFERENCES ASSET(asset_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Core entity 8: ASSET_OWNERSHIP
CREATE TABLE ASSET_OWNERSHIP (
  ownership_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  asset_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  ownership_percentage DECIMAL(5,2) NOT NULL,
  ownership_type VARCHAR(50) NOT NULL DEFAULT 'SOLE',
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ownership_asset FOREIGN KEY (asset_id) REFERENCES ASSET(asset_id) ON DELETE CASCADE,
  CONSTRAINT fk_ownership_user FOREIGN KEY (user_id) REFERENCES `USER`(user_id) ON DELETE CASCADE,
  CONSTRAINT chk_ownership_percentage CHECK (ownership_percentage > 0 AND ownership_percentage <= 100),
  CONSTRAINT uq_asset_owner UNIQUE (asset_id,user_id),
  INDEX idx_ownership_user (user_id)
) ENGINE=InnoDB;

-- Core entity 9: BEQUEST_SETTLEMENT. Relationships follow the submitted relational schema.
CREATE TABLE BEQUEST_SETTLEMENT (
  settlement_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  version_id BIGINT UNSIGNED NOT NULL,
  beneficiary_id BIGINT UNSIGNED NOT NULL,
  asset_id BIGINT UNSIGNED NOT NULL,
  share_percentage DECIMAL(5,2) NOT NULL,
  estimated_amount DECIMAL(15,2) NULL DEFAULT 0,
  settlement_status ENUM('PLANNED','IN_PROGRESS','COMPLETED','DISPUTED') NOT NULL DEFAULT 'PLANNED',
  settlement_date DATE NULL,
  notes VARCHAR(500) NULL,
  CONSTRAINT fk_settlement_version FOREIGN KEY (version_id) REFERENCES WILL_VERSION(version_id) ON DELETE CASCADE,
  CONSTRAINT fk_settlement_beneficiary FOREIGN KEY (beneficiary_id) REFERENCES BENEFICIARY(beneficiary_id) ON DELETE CASCADE,
  CONSTRAINT fk_settlement_asset FOREIGN KEY (asset_id) REFERENCES ASSET(asset_id) ON DELETE RESTRICT,
  CONSTRAINT uq_settlement_beneficiary_pair UNIQUE (settlement_id,beneficiary_id),
  CONSTRAINT chk_settlement_share CHECK (share_percentage > 0 AND share_percentage <= 100),
  CONSTRAINT chk_settlement_amount CHECK (estimated_amount IS NULL OR estimated_amount >= 0),
  INDEX idx_settlement_version (version_id),
  INDEX idx_settlement_beneficiary (beneficiary_id)
) ENGINE=InnoDB;

-- Core entity 10: INHERITANCE_CLAIM.
CREATE TABLE INHERITANCE_CLAIM (
  claim_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  settlement_id BIGINT UNSIGNED NOT NULL,
  beneficiary_id BIGINT UNSIGNED NOT NULL,
  claim_date DATE NOT NULL DEFAULT (CURRENT_DATE),
  claimed_amount DECIMAL(15,2) NULL,
  claim_status ENUM('SUBMITTED','UNDER_REVIEW','APPROVED','REJECTED','PAID') NOT NULL DEFAULT 'SUBMITTED',
  remarks VARCHAR(500) NULL,
  reviewed_at DATETIME NULL,
  CONSTRAINT fk_claim_settlement FOREIGN KEY (settlement_id) REFERENCES BEQUEST_SETTLEMENT(settlement_id) ON DELETE CASCADE,
  CONSTRAINT fk_claim_beneficiary FOREIGN KEY (beneficiary_id) REFERENCES BENEFICIARY(beneficiary_id) ON DELETE CASCADE,
  CONSTRAINT fk_claim_settlement_beneficiary FOREIGN KEY (settlement_id,beneficiary_id)
    REFERENCES BEQUEST_SETTLEMENT(settlement_id,beneficiary_id) ON DELETE CASCADE,
  CONSTRAINT chk_claimed_amount CHECK (claimed_amount IS NULL OR claimed_amount >= 0),
  INDEX idx_claim_status (claim_status),
  INDEX idx_claim_beneficiary (beneficiary_id)
) ENGINE=InnoDB;
