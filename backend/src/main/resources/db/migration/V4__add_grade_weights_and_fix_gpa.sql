-- =============================================================================
-- Migration V4: Add Integer Grade Weights (ti_le_qt, ti_le_thi) & Fix GPA Calculation
-- =============================================================================

ALTER TABLE hoc_phan ADD COLUMN IF NOT EXISTS ti_le_qt INT DEFAULT 40;
ALTER TABLE hoc_phan ADD COLUMN IF NOT EXISTS ti_le_thi INT DEFAULT 60;
ALTER TABLE hoc_phan ALTER COLUMN ti_le_qt TYPE INT USING ROUND(ti_le_qt::numeric)::INT;
ALTER TABLE hoc_phan ALTER COLUMN ti_le_qt SET DEFAULT 40;
ALTER TABLE hoc_phan ALTER COLUMN ti_le_thi TYPE INT USING ROUND(ti_le_thi::numeric)::INT;
ALTER TABLE hoc_phan ALTER COLUMN ti_le_thi SET DEFAULT 60;
UPDATE hoc_phan SET ti_le_qt = 40 WHERE ti_le_qt IS NULL;
UPDATE hoc_phan SET ti_le_thi = 60 WHERE ti_le_thi IS NULL;

ALTER TABLE diem_so ADD COLUMN IF NOT EXISTS ti_le_qt INT DEFAULT 40;
ALTER TABLE diem_so ADD COLUMN IF NOT EXISTS ti_le_thi INT DEFAULT 60;
ALTER TABLE diem_so ALTER COLUMN ti_le_qt TYPE INT USING ROUND(ti_le_qt::numeric)::INT;
ALTER TABLE diem_so ALTER COLUMN ti_le_qt SET DEFAULT 40;
ALTER TABLE diem_so ALTER COLUMN ti_le_thi TYPE INT USING ROUND(ti_le_thi::numeric)::INT;
ALTER TABLE diem_so ALTER COLUMN ti_le_thi SET DEFAULT 60;
UPDATE diem_so SET ti_le_qt = 40 WHERE ti_le_qt IS NULL;
UPDATE diem_so SET ti_le_thi = 60 WHERE ti_le_thi IS NULL;

-- Update sp_calculate_student_gpa to only count SAVED grades and avoid NaN / false zeros / trend overwrite
CREATE OR REPLACE PROCEDURE sp_calculate_student_gpa(p_student_id VARCHAR)
LANGUAGE plpgsql
AS $$
DECLARE
    v_new_gpa NUMERIC(4, 2);
    v_old_gpa NUMERIC(4, 2);
    v_total_credits INT;
    v_weighted_sum NUMERIC(8, 2);
BEGIN
    SELECT gpa INTO v_old_gpa FROM sinh_vien WHERE ma_sinh_vien = p_student_id;

    SELECT
        COALESCE(SUM(
            ROUND((COALESCE(eg.diem_tong_ket, 0) / 10.0) * 4.0, 2) * COALESCE(hp.so_tin_chi, 3)
        ), 0),
        COALESCE(SUM(COALESCE(hp.so_tin_chi, 3)), 0)
    INTO v_weighted_sum, v_total_credits
    FROM diem_so eg
    JOIN hoc_phan hp ON eg.ma_hoc_phan = hp.ma_hoc_phan
    WHERE eg.ma_sinh_vien = p_student_id
      AND eg.diem_tong_ket IS NOT NULL
      AND eg.trang_thai = 'SAVED';

    IF v_total_credits > 0 THEN
        v_new_gpa := ROUND(v_weighted_sum / v_total_credits, 2);
    ELSE
        v_new_gpa := NULL;
    END IF;

    UPDATE sinh_vien
    SET gpa = v_new_gpa,
        xu_huong_gpa = CASE
            WHEN v_new_gpa IS NULL THEN 0.00
            WHEN v_old_gpa IS NULL THEN 0.00
            WHEN v_new_gpa <> v_old_gpa THEN ROUND(v_new_gpa - v_old_gpa, 2)
            ELSE COALESCE(xu_huong_gpa, 0.00)
        END,
        ngay_cap_nhat = CURRENT_TIMESTAMP
    WHERE ma_sinh_vien = p_student_id;
END;
$$;
