-- =============================================================================
-- V3__standardize_vietnamese_schema.sql
-- Incremental migration from V1/V2 (legacy mixed schema) to 100% Vietnamese
-- schema and seed additions introduced in PR #13.
-- Preserves all existing data in ctk629-db while aligning tables, columns,
-- constraints, triggers, and stored procedures with the updated backend models.
-- =============================================================================

-- 1. Drop legacy compatibility views if present
DROP VIEW IF EXISTS tuition_contracts CASCADE;
DROP VIEW IF EXISTS enrollments_grades CASCADE;
DROP VIEW IF EXISTS courses CASCADE;
DROP VIEW IF EXISTS students CASCADE;
DROP VIEW IF EXISTS departments CASCADE;

-- 2. Drop old triggers, functions, and procedures referencing legacy names
DROP TRIGGER IF EXISTS trg_hd_hoc_phi_set_id_hk ON hd_hoc_phi;
DROP FUNCTION IF EXISTS fn_hd_hoc_phi_set_id_hk();
DROP TRIGGER IF EXISTS trg_diem_so_gpa ON diem_so;
DROP FUNCTION IF EXISTS fn_trg_calculate_gpa();
DROP PROCEDURE IF EXISTS sp_calculate_student_gpa(VARCHAR);

-- 3. khoa: rename base_node_affinity -> node_co_so
ALTER TABLE khoa RENAME COLUMN base_node_affinity TO node_co_so;

-- 4. hk -> hoc_ky
ALTER TABLE hk RENAME TO hoc_ky;
ALTER TABLE hoc_ky RENAME COLUMN id_hk TO id_hoc_ky;
ALTER TABLE hoc_ky RENAME COLUMN ma_hk TO ma_hoc_ky;
ALTER TABLE hoc_ky RENAME COLUMN ten_hk TO ten_hoc_ky;

-- 5. sinh_vien: rename id_sinhvien -> ma_sinh_vien, gpa_trend -> xu_huong_gpa, updated_at -> ngay_cap_nhat
--    and allow nullable GPA for new students with no completed courses
ALTER TABLE sinh_vien RENAME COLUMN id_sinhvien TO ma_sinh_vien;
ALTER TABLE sinh_vien ALTER COLUMN gpa DROP NOT NULL;
ALTER TABLE sinh_vien ALTER COLUMN gpa DROP DEFAULT;
ALTER TABLE sinh_vien RENAME COLUMN gpa_trend TO xu_huong_gpa;
ALTER TABLE sinh_vien ALTER COLUMN xu_huong_gpa DROP NOT NULL;
ALTER TABLE sinh_vien RENAME COLUMN updated_at TO ngay_cap_nhat;

-- 6. hk_sinh_vien -> hoc_ky_sinh_vien
ALTER TABLE hk_sinh_vien RENAME TO hoc_ky_sinh_vien;
ALTER TABLE hoc_ky_sinh_vien RENAME COLUMN id_hk TO id_hoc_ky;
ALTER TABLE hoc_ky_sinh_vien RENAME COLUMN id_sinh_vien TO ma_sinh_vien;

-- 7. hoc_phan: consolidate credits column, rename to Vietnamese, add course lifecycle columns
UPDATE hoc_phan SET so_tin_chi = so_tinh_chi WHERE so_tin_chi IS NULL;
ALTER TABLE hoc_phan DROP COLUMN so_tinh_chi;
ALTER TABLE hoc_phan ALTER COLUMN so_tin_chi SET NOT NULL;
ALTER TABLE hoc_phan ADD CONSTRAINT hoc_phan_so_tin_chi_check CHECK (so_tin_chi > 0);

ALTER TABLE hoc_phan RENAME COLUMN ma_hp TO ma_hoc_phan;
ALTER TABLE hoc_phan RENAME COLUMN ten_hp TO ten_hoc_phan;
ALTER TABLE hoc_phan RENAME COLUMN semester TO hoc_ky;
ALTER TABLE hoc_phan RENAME COLUMN lecturer_name TO ten_giang_vien;
ALTER TABLE hoc_phan ALTER COLUMN ten_giang_vien DROP DEFAULT;
ALTER TABLE hoc_phan RENAME COLUMN enrolled_count TO so_luong_dang_ky;
ALTER TABLE hoc_phan ALTER COLUMN so_luong_dang_ky SET DEFAULT 0;

ALTER TABLE hoc_phan
    ADD COLUMN IF NOT EXISTS ngay_bat_dau_dang_ky DATE,
    ADD COLUMN IF NOT EXISTS ngay_bat_dau DATE,
    ADD COLUMN IF NOT EXISTS ngay_ket_thuc DATE,
    ADD COLUMN IF NOT EXISTS ngay_huy DATE,
    ADD COLUMN IF NOT EXISTS trang_thai VARCHAR(20) DEFAULT 'REGISTRATION';

-- 8. hk_hoc_phan -> hoc_ky_hoc_phan
ALTER TABLE hk_hoc_phan RENAME TO hoc_ky_hoc_phan;
ALTER TABLE hoc_ky_hoc_phan RENAME COLUMN id_hk TO id_hoc_ky;
ALTER TABLE hoc_ky_hoc_phan RENAME COLUMN ma_hp TO ma_hoc_phan;
ALTER TABLE hoc_ky_hoc_phan ALTER COLUMN giang_vien DROP NOT NULL;

-- 9. diem_so: rename columns and set default status to DRAFT
ALTER TABLE diem_so RENAME COLUMN ma_hp TO ma_hoc_phan;
ALTER TABLE diem_so RENAME COLUMN id_sinhvien TO ma_sinh_vien;
ALTER TABLE diem_so RENAME COLUMN id_hk TO id_hoc_ky;
ALTER TABLE diem_so RENAME COLUMN semester TO hoc_ky;
ALTER TABLE diem_so RENAME COLUMN diem_qt TO diem_qua_trinh;
ALTER TABLE diem_so RENAME COLUMN updated_at TO ngay_cap_nhat;
ALTER TABLE diem_so ALTER COLUMN trang_thai SET DEFAULT 'DRAFT';

-- 10. hd_hoc_phi -> hop_dong_hoc_phi
ALTER TABLE hd_hoc_phi RENAME TO hop_dong_hoc_phi;
ALTER TABLE hop_dong_hoc_phi RENAME COLUMN id_hd TO id_hop_dong;
ALTER TABLE hop_dong_hoc_phi RENAME COLUMN ma_hd TO ma_hop_dong;
ALTER TABLE hop_dong_hoc_phi RENAME COLUMN id_sinh_vien TO ma_sinh_vien;
ALTER TABLE hop_dong_hoc_phi RENAME COLUMN id_hk TO id_hoc_ky;
ALTER TABLE hop_dong_hoc_phi RENAME COLUMN semester TO hoc_ky;
ALTER TABLE hop_dong_hoc_phi RENAME COLUMN updated_at TO ngay_cap_nhat;

-- 11. admin -> quan_tri_vien
ALTER TABLE admin RENAME TO quan_tri_vien;
ALTER TABLE quan_tri_vien RENAME COLUMN username TO ten_dang_nhap;
ALTER TABLE quan_tri_vien RENAME COLUMN password TO mat_khau;

-- 12. Recreate trigger & function for hop_dong_hoc_phi
CREATE OR REPLACE FUNCTION fn_hop_dong_hoc_phi_set_id_hk()
RETURNS TRIGGER AS $$
DECLARE
    v_found_id INT;
BEGIN
    IF NEW.hoc_ky IS NOT NULL THEN
        SELECT id_hoc_ky INTO v_found_id
        FROM hoc_ky
        WHERE ma_hoc_ky = NEW.hoc_ky
           OR ten_hoc_ky ILIKE '%' || NEW.hoc_ky || '%'
        LIMIT 1;

        IF v_found_id IS NOT NULL THEN
            NEW.id_hoc_ky := v_found_id;
        END IF;
    END IF;

    IF NEW.id_hoc_ky IS NULL THEN
        SELECT id_hoc_ky INTO NEW.id_hoc_ky FROM hoc_ky ORDER BY id_hoc_ky ASC LIMIT 1;
        IF NEW.id_hoc_ky IS NULL THEN
            NEW.id_hoc_ky := 1;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_hop_dong_hoc_phi_set_id_hk
BEFORE INSERT ON hop_dong_hoc_phi
FOR EACH ROW
EXECUTE FUNCTION fn_hop_dong_hoc_phi_set_id_hk();

-- 13. Recreate stored procedure & trigger for automatic GPA calculation (Scale 4.0)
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
      AND eg.diem_tong_ket IS NOT NULL;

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

CREATE OR REPLACE FUNCTION fn_trg_calculate_gpa()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        CALL sp_calculate_student_gpa(OLD.ma_sinh_vien);
        RETURN OLD;
    ELSE
        CALL sp_calculate_student_gpa(NEW.ma_sinh_vien);
        RETURN NEW;
    END IF;
END;
$$;

CREATE TRIGGER trg_diem_so_gpa
AFTER INSERT OR UPDATE OR DELETE ON diem_so
FOR EACH ROW
EXECUTE FUNCTION fn_trg_calculate_gpa();

-- 14. Seed additions from PR #13 (new academic years, semesters, and 2026-2027 HK2 courses)
INSERT INTO nam_hoc (id_nam_hoc, ten_nam_hoc, nam_bat_dau, nam_ket_thuc)
VALUES
    (3, '2025 - 2026', 2025, 2026),
    (4, '2026 - 2027', 2026, 2027),
    (5, '2027 - 2028', 2027, 2028)
ON CONFLICT (id_nam_hoc) DO UPDATE SET
    ten_nam_hoc = EXCLUDED.ten_nam_hoc,
    nam_bat_dau = EXCLUDED.nam_bat_dau,
    nam_ket_thuc = EXCLUDED.nam_ket_thuc;

INSERT INTO hoc_ky (id_hoc_ky, ma_hoc_ky, ten_hoc_ky, hoc_ky_so, id_nam_hoc, id_khoa)
VALUES
    (5, '2025 - 2026 HK1', 'Học kỳ 1 Năm học 2025 - 2026', 1, 3, 1),
    (6, '2025 - 2026 HK2', 'Học kỳ 2 Năm học 2025 - 2026', 2, 3, 1),
    (7, '2026 - 2027 HK1', 'Học kỳ 1 Năm học 2026 - 2027', 1, 4, 1),
    (8, '2026 - 2027 HK2', 'Học kỳ 2 Năm học 2026 - 2027', 2, 4, 1),
    (9, '2027 - 2028 HK1', 'Học kỳ 1 Năm học 2027 - 2028', 1, 5, 1),
    (10, '2027 - 2028 HK2', 'Học kỳ 2 Năm học 2027 - 2028', 2, 5, 1)
ON CONFLICT (id_hoc_ky) DO UPDATE SET
    ma_hoc_ky = EXCLUDED.ma_hoc_ky,
    ten_hoc_ky = EXCLUDED.ten_hoc_ky,
    hoc_ky_so = EXCLUDED.hoc_ky_so,
    id_nam_hoc = EXCLUDED.id_nam_hoc,
    id_khoa = EXCLUDED.id_khoa;

INSERT INTO hoc_phan (ma_hoc_phan, ten_hoc_phan, so_tin_chi, id_khoa, hoc_ky, ten_giang_vien, so_luong_dang_ky)
VALUES
    ('CS502', 'Thị giác máy tính và Xử lý ảnh', 3, 1, '2026 - 2027 HK2', 'TS. Nguyễn Văn An', 0),
    ('IT501', 'Kiến trúc Microservices và Cloud Native', 3, 1, '2026 - 2027 HK2', 'ThS. Trần Thị Bình', 0),
    ('EC501', 'Kinh tế số và Thương mại điện tử', 3, 2, '2026 - 2027 HK2', 'PGS.TS. Trần Thị Bình', 0),
    ('QT501', 'Quản trị đổi mới sáng tạo', 3, 6, '2026 - 2027 HK2', 'TS. Vũ Minh Hoàng', 0),
    ('EE501', 'Hệ thống nhúng và IoT nâng cao', 3, 5, '2026 - 2027 HK2', 'TS. Lê Quang Huy', 0)
ON CONFLICT (ma_hoc_phan) DO UPDATE SET
    ten_hoc_phan = EXCLUDED.ten_hoc_phan,
    so_tin_chi = EXCLUDED.so_tin_chi,
    id_khoa = EXCLUDED.id_khoa,
    hoc_ky = EXCLUDED.hoc_ky,
    ten_giang_vien = EXCLUDED.ten_giang_vien,
    so_luong_dang_ky = EXCLUDED.so_luong_dang_ky;

INSERT INTO hoc_ky_hoc_phan (id_hoc_ky, ma_hoc_phan, giang_vien, so_luong_dang_ky, don_gia_tin_chi)
VALUES
    (8, 'CS502', 'TS. Nguyễn Văn An', 0, 2000000),
    (8, 'IT501', 'ThS. Trần Thị Bình', 0, 2000000),
    (8, 'EC501', 'PGS.TS. Trần Thị Bình', 0, 2000000),
    (8, 'QT501', 'TS. Vũ Minh Hoàng', 0, 2000000),
    (8, 'EE501', 'TS. Lê Quang Huy', 0, 2000000)
ON CONFLICT (id_hoc_ky, ma_hoc_phan) DO UPDATE SET
    giang_vien = EXCLUDED.giang_vien,
    so_luong_dang_ky = EXCLUDED.so_luong_dang_ky,
    don_gia_tin_chi = EXCLUDED.don_gia_tin_chi;
