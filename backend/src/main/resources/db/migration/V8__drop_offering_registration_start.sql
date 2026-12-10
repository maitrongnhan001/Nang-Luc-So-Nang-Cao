-- Registration now opens on the semester start date (SemesterCalendar),
-- so per-offering ngay_bat_dau_dang_ky is no longer stored.

ALTER TABLE hoc_ky_hoc_phan
    DROP COLUMN IF EXISTS ngay_bat_dau_dang_ky;
