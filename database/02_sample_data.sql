USE digital_will_db;

-- SQL demonstration accounts use placeholder hashes and cannot log in.
INSERT INTO `USER` (user_id,first_name,last_name,password_hash,date_of_birth,street,city,state,postal_code)
VALUES
(1,'Asha','Rao','$2b$12$demo_hash_not_for_login','1980-03-10','Demo Street','Bengaluru','Karnataka','560001'),
(2,'Rohan','Rao','$2b$12$demo_hash_not_for_login','2001-06-18','Demo Street','Bengaluru','Karnataka','560002'),
(3,'Admin','Demo','$2b$12$demo_hash_not_for_login','1990-01-01','Demo Street','Bengaluru','Karnataka','560003');

INSERT INTO USER_EMAIL(user_id,email) VALUES
(1,'asha.demo@example.com'),(2,'rohan.demo@example.com'),(3,'admin.demo@example.com');
INSERT INTO USER_PHONE(user_id,phone) VALUES
(1,'9000000001'),(2,'9000000002'),(3,'9000000003');
INSERT INTO APP_USER_ROLE(user_id,role,account_status) VALUES
(1,'USER','ACTIVE'),(2,'USER','ACTIVE'),(3,'ADMIN','ACTIVE');

INSERT INTO FAMILY_MEMBERS(family_member_id,user_id,first_name,last_name,relationship,date_of_birth)
VALUES (1,1,'Rohan','Rao','Son','2001-06-18'),(2,1,'Meera','Rao','Spouse','1982-11-20');
INSERT INTO FAMILY_MEMBER_EMAIL VALUES (1,'rohan.demo@example.com'),(2,'meera.demo@example.com');
INSERT INTO FAMILY_MEMBER_PHONE VALUES (1,'9000000002'),(2,'9000000004');

INSERT INTO WILL(will_id,user_id,will_title,status) VALUES
(1,1,'Asha Rao - Family Will','DRAFT'),(2,2,'Rohan Rao - Personal Will','DRAFT');
INSERT INTO WILL_VERSION(version_id,will_id,version_number,version_status,content_summary,change_notes)
VALUES (1,1,1,'DRAFT','Initial draft of asset distribution','Initial version'),
       (2,2,1,'DRAFT','Personal asset distribution draft','Initial version');
UPDATE WILL SET current_version_id=1 WHERE will_id=1;
UPDATE WILL SET current_version_id=2 WHERE will_id=2;

INSERT INTO WILL_EXECUTOR(executor_id,will_id,executor_name,executor_role,status,family_member_id)
VALUES (1,1,'Meera Rao','Primary Executor','PROPOSED',2);
INSERT INTO EXECUTOR_EMAIL VALUES (1,'meera.demo@example.com');
INSERT INTO EXECUTOR_PHONE VALUES (1,'9000000004');

INSERT INTO BENEFICIARY(beneficiary_id,will_id,first_name,last_name,relationship,user_id,family_member_id)
VALUES (1,1,'Rohan','Rao','Son',2,1),(2,1,'Meera','Rao','Spouse',NULL,2),(3,2,'Asha','Rao','Mother',1,NULL);
INSERT INTO BENEFICIARY_EMAIL VALUES
(1,'rohan.demo@example.com'),(2,'meera.demo@example.com'),(3,'asha.demo@example.com');
INSERT INTO BENEFICIARY_PHONE VALUES
(1,'9000000002'),(2,'9000000004'),(3,'9000000001');

INSERT INTO ASSET(asset_id,asset_name,asset_type,description,estimated_value,location,acquisition_date)
VALUES (1,'Family Apartment','PROPERTY','Fictional demo property',8500000,'Bengaluru','2015-04-01'),
       (2,'Savings Account','BANK_ACCOUNT','Fictional demo asset; no real account details',1200000,'Bengaluru',NULL),
       (3,'Family Car','VEHICLE','Fictional demo vehicle',900000,'Bengaluru','2020-02-15');
INSERT INTO ASSET_DOCUMENT VALUES (1,'DEMO-DOC-001'),(1,'DEMO-DOC-001-ALT'),(2,'DEMO-DOC-002'),(3,'DEMO-DOC-003');

INSERT INTO ASSET_OWNERSHIP(ownership_id,asset_id,user_id,ownership_percentage,ownership_type)
VALUES (1,1,1,100,'SOLE'),(2,2,1,100,'SOLE'),(3,3,1,50,'JOINT'),(4,3,2,50,'JOINT');

INSERT INTO BEQUEST_SETTLEMENT(settlement_id,version_id,beneficiary_id,asset_id,share_percentage,estimated_amount,settlement_status,notes)
VALUES (1,1,1,1,60,5100000,'PLANNED','Fictional demo allocation'),
       (2,1,2,1,40,3400000,'PLANNED','Fictional demo allocation'),
       (3,1,1,2,70,840000,'PLANNED','Fictional demo allocation'),
       (4,1,2,2,30,360000,'PLANNED','Fictional demo allocation');

INSERT INTO INHERITANCE_CLAIM(claim_id,settlement_id,beneficiary_id,claimed_amount,claim_status,remarks)
VALUES (1,1,1,100000,'SUBMITTED','Fictional classroom test claim');
