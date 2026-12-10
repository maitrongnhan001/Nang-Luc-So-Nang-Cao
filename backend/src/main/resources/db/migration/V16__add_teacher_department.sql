-- =============================================================================
-- Migration V16: Link teachers (giang_vien) to a department (khoa)
-- =============================================================================

ALTER TABLE giang_vien ADD COLUMN IF NOT EXISTS id_khoa INT;

-- Best-effort backfill: department of a course the teacher currently teaches
UPDATE giang_vien gv
SET id_khoa = sub.id_khoa
FROM (
    SELECT TRIM(ten_giang_vien) AS ho_ten, MIN(id_khoa) AS id_khoa
    FROM hoc_phan
    WHERE ten_giang_vien IS NOT NULL AND id_khoa IS NOT NULL
    GROUP BY TRIM(ten_giang_vien)
) sub
WHERE gv.id_khoa IS NULL AND gv.ho_ten = sub.ho_ten;
