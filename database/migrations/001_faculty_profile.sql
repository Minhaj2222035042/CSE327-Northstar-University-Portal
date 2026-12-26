USE northstar_portal_db;

ALTER TABLE faculty
    ADD COLUMN IF NOT EXISTS emergency_contact VARCHAR(30),
    ADD COLUMN IF NOT EXISTS date_of_birth DATE,
    ADD COLUMN IF NOT EXISTS educational_qualification VARCHAR(255),
    ADD COLUMN IF NOT EXISTS profile_picture MEDIUMBLOB,
    ADD COLUMN IF NOT EXISTS profile_picture_mime VARCHAR(50);