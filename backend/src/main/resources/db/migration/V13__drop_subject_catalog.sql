-- Drop subject catalog versioning; courses live only in hoc_phan.
ALTER TABLE hoc_phan DROP COLUMN IF EXISTS subject_version_id;
DROP TABLE IF EXISTS phien_ban_mon_hoc;
DROP TABLE IF EXISTS mon_hoc;
