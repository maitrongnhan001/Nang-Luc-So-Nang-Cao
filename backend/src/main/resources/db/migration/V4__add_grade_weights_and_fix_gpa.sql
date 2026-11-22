-- =============================================================================
-- Migration V4: Add Grade Weights (ti_le_qt, ti_le_thi) & Fix GPA Calculation
-- =============================================================================

ALTER TABLE hoc_phan ADD COLUMN IF NOT EXISTS ti_le_qt NUMERIC(4, 2) DEFAULT 40.00;
ALTER TABLE hoc_phan ADD COLUMN IF NOT EXISTS ti_le_thi NUMERIC(4, 2) DEFAULT 60.00;
UPDATE hoc_phan SET ti_le_qt = 40.00 WHERE ti_le_qt IS NULL;
UPDATE hoc_phan SET ti_le_thi = 60.00 WHERE ti_le_thi IS NULL;

ALTER TABLE diem_so ADD COLUMN IF NOT EXISTS ti_le_qt NUMERIC(4, 2) DEFAULT 40.00;
ALTER TABLE diem_so ADD COLUMN IF NOT EXISTS ti_le_thi NUMERIC(4, 2) DEFAULT 60.00;

-- Update sp_calculate_student_gpa to only count SAVED grades and avoid NaN / false zeros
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
            WHEN v_new_gpa IS NOT NULL AND v_old_gpa IS NOT NULL THEN ROUND(v_new_gpa - v_old_gpa, 2)
            ELSE 0.00
        END,
        ngay_cap_nhat = CURRENT_TIMESTAMP
    WHERE ma_sinh_vien = p_student_id;
END;
$$;
