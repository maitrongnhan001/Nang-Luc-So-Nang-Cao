-- =============================================================================
-- 01_schema_yugabyte.sql / V1__init_schema.sql
-- Synchronized Database Schema (YugabyteDB / PostgreSQL)
-- 100% Tiếng Việt - Không viết tắt: nam_hoc, hoc_ky, khoa, sinh_vien, 
-- hoc_ky_sinh_vien, hoc_phan, hoc_ky_hoc_phan, diem_so, hop_dong_hoc_phi, quan_tri_vien
-- Thuộc tính: 100% Tiếng Việt rõ nghĩa, không viết tắt, không tiếng Anh
-- =============================================================================

-- Drop legacy compatibility views if present
DROP VIEW IF EXISTS tuition_contracts CASCADE;
DROP VIEW IF EXISTS enrollments_grades CASCADE;
DROP VIEW IF EXISTS courses CASCADE;
DROP VIEW IF EXISTS students CASCADE;
DROP VIEW IF EXISTS departments CASCADE;

-- Drop tables in dependency order
DROP TABLE IF EXISTS hop_dong_hoc_phi CASCADE;
DROP TABLE IF EXISTS diem_so CASCADE;
DROP TABLE IF EXISTS hoc_ky_hoc_phan CASCADE;
DROP TABLE IF EXISTS hoc_phan CASCADE;
DROP TABLE IF EXISTS hoc_ky_sinh_vien CASCADE;
DROP TABLE IF EXISTS sinh_vien CASCADE;
DROP TABLE IF EXISTS hoc_ky CASCADE;
DROP TABLE IF EXISTS khoa CASCADE;
DROP TABLE IF EXISTS nam_hoc CASCADE;
DROP TABLE IF EXISTS quan_tri_vien CASCADE;

-- Drop legacy table names if present
DROP TABLE IF EXISTS hd_hoc_phi CASCADE;
DROP TABLE IF EXISTS hk_hoc_phan CASCADE;
DROP TABLE IF EXISTS hk_sinh_vien CASCADE;
DROP TABLE IF EXISTS hk CASCADE;
DROP TABLE IF EXISTS admin CASCADE;

-- -----------------------------------------------------------------------------
-- 1. Bảng Năm học (nam_hoc)
-- -----------------------------------------------------------------------------
CREATE TABLE nam_hoc (
    id_nam_hoc INT PRIMARY KEY,
    ten_nam_hoc VARCHAR(50) NOT NULL UNIQUE,
    nam_bat_dau INT NOT NULL,
    nam_ket_thuc INT NOT NULL
);

-- -----------------------------------------------------------------------------
-- 2. Bảng Khoa / Đơn vị đào tạo (khoa)
-- -----------------------------------------------------------------------------
CREATE TABLE khoa (
    id_khoa INT PRIMARY KEY,
    ma_khoa VARCHAR(20) NOT NULL UNIQUE,
    ten_khoa VARCHAR(120) NOT NULL,
    truong_khoa VARCHAR(100),
    node_co_so INT NOT NULL DEFAULT 1
);

-- -----------------------------------------------------------------------------
-- 3. Bảng Học kỳ (hoc_ky)
-- -----------------------------------------------------------------------------
CREATE TABLE hoc_ky (
    id_hoc_ky INT PRIMARY KEY,
    ma_hoc_ky VARCHAR(50) NOT NULL UNIQUE,
    ten_hoc_ky VARCHAR(50) NOT NULL,
    hoc_ky_so INT NOT NULL DEFAULT 1,
    id_nam_hoc INT NOT NULL REFERENCES nam_hoc(id_nam_hoc) ON DELETE CASCADE,
    id_khoa INT REFERENCES khoa(id_khoa) ON DELETE SET NULL
);

-- -----------------------------------------------------------------------------
-- 4. Bảng Sinh viên (sinh_vien)
-- -----------------------------------------------------------------------------
CREATE TABLE sinh_vien (
    ma_sinh_vien VARCHAR(20) PRIMARY KEY,
    ho_ten VARCHAR(120) NOT NULL,
    ngay_sinh DATE NOT NULL,
    gioi_tinh VARCHAR(10) NOT NULL CHECK (gioi_tinh IN ('MALE', 'FEMALE')),
    id_khoa INT NOT NULL REFERENCES khoa(id_khoa) ON DELETE RESTRICT,
    gpa NUMERIC(3, 2),
    xu_huong_gpa NUMERIC(4, 2) DEFAULT 0.00,
    trang_thai VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' 
        CHECK (trang_thai IN ('ACTIVE', 'ON_LEAVE', 'GRADUATED')),
    ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_sinhvien_khoa_status ON sinh_vien(id_khoa, trang_thai);
CREATE INDEX idx_sinhvien_gpa ON sinh_vien(gpa DESC);

-- -----------------------------------------------------------------------------
-- 5. Bảng Đăng ký học kỳ của Sinh viên (hoc_ky_sinh_vien)
-- -----------------------------------------------------------------------------
CREATE TABLE hoc_ky_sinh_vien (
    id_hoc_ky INT NOT NULL REFERENCES hoc_ky(id_hoc_ky) ON DELETE CASCADE,
    ma_sinh_vien VARCHAR(20) NOT NULL REFERENCES sinh_vien(ma_sinh_vien) ON DELETE CASCADE,
    so_tin_chi_dang_ky INT NOT NULL DEFAULT 0,
    gpa_hoc_ky NUMERIC(3, 2) DEFAULT 0.00,
    trang_thai VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' 
        CHECK (trang_thai IN ('ACTIVE', 'ON_LEAVE', 'GRADUATED')),
    PRIMARY KEY (id_hoc_ky, ma_sinh_vien)
);

-- -----------------------------------------------------------------------------
-- 6. Bảng Học phần (hoc_phan)
-- -----------------------------------------------------------------------------
CREATE TABLE hoc_phan (
    ma_hoc_phan VARCHAR(20) PRIMARY KEY,
    ten_hoc_phan VARCHAR(150) NOT NULL,
    so_tin_chi INT NOT NULL CHECK (so_tin_chi > 0),
    id_khoa INT REFERENCES khoa(id_khoa) ON DELETE SET NULL,
    hoc_ky VARCHAR(30) DEFAULT '2024 - 2025 HK1',
    ten_giang_vien VARCHAR(120),
    so_luong_dang_ky INT DEFAULT 0
);

-- -----------------------------------------------------------------------------
-- 7. Bảng Học kỳ - Học phần (hoc_ky_hoc_phan)
-- -----------------------------------------------------------------------------
CREATE TABLE hoc_ky_hoc_phan (
    id_hoc_ky INT NOT NULL REFERENCES hoc_ky(id_hoc_ky) ON DELETE CASCADE,
    ma_hoc_phan VARCHAR(20) NOT NULL REFERENCES hoc_phan(ma_hoc_phan) ON DELETE CASCADE,
    giang_vien VARCHAR(120),
    so_luong_dang_ky INT NOT NULL DEFAULT 0,
    don_gia_tin_chi BIGINT NOT NULL DEFAULT 1000000,
    ngay_bat_dau_dang_ky DATE,
    ngay_bat_dau DATE,
    ngay_ket_thuc DATE,
    ngay_huy DATE,
    trang_thai VARCHAR(20) DEFAULT 'REGISTRATION',
    PRIMARY KEY (id_hoc_ky, ma_hoc_phan)
);

-- -----------------------------------------------------------------------------
-- 8. Bảng Điểm số chi tiết (diem_so)
-- -----------------------------------------------------------------------------
CREATE TABLE diem_so (
    id BIGSERIAL PRIMARY KEY,
    ma_hoc_phan VARCHAR(20) NOT NULL REFERENCES hoc_phan(ma_hoc_phan) ON DELETE CASCADE,
    ma_sinh_vien VARCHAR(20) NOT NULL REFERENCES sinh_vien(ma_sinh_vien) ON DELETE CASCADE,
    id_hoc_ky INT REFERENCES hoc_ky(id_hoc_ky) ON DELETE CASCADE,
    hoc_ky VARCHAR(30) NOT NULL DEFAULT '2024 - 2025 HK1',
    diem_qua_trinh NUMERIC(4, 2) CHECK (diem_qua_trinh >= 0 AND diem_qua_trinh <= 10),
    diem_thi NUMERIC(4, 2) CHECK (diem_thi >= 0 AND diem_thi <= 10),
    diem_tong_ket NUMERIC(4, 2) CHECK (diem_tong_ket >= 0 AND diem_tong_ket <= 10),
    diem_chu VARCHAR(5),
    xep_loai VARCHAR(30),
    trang_thai VARCHAR(20) NOT NULL DEFAULT 'DRAFT' CHECK (trang_thai IN ('SAVED', 'DRAFT')),
    ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (ma_sinh_vien, ma_hoc_phan, id_hoc_ky)
);

CREATE INDEX idx_diemso_hp_hk ON diem_so(ma_hoc_phan, id_hoc_ky);
CREATE INDEX idx_diemso_sinhvien ON diem_so(ma_sinh_vien);

-- -----------------------------------------------------------------------------
-- 9. Bảng Hợp đồng học phí (hop_dong_hoc_phi)
-- -----------------------------------------------------------------------------
CREATE TABLE hop_dong_hoc_phi (
    id_hop_dong BIGSERIAL PRIMARY KEY,
    ma_hop_dong VARCHAR(30) NOT NULL UNIQUE,
    ma_sinh_vien VARCHAR(20) NOT NULL REFERENCES sinh_vien(ma_sinh_vien) ON DELETE CASCADE,
    id_hoc_ky INT NOT NULL REFERENCES hoc_ky(id_hoc_ky) ON DELETE CASCADE,
    hoc_ky VARCHAR(30) NOT NULL DEFAULT '2024 - 2025 HK1',
    so_tien_hoc_phi BIGINT NOT NULL CHECK (so_tien_hoc_phi >= 0),
    mien_giam_hoc_bong BIGINT NOT NULL DEFAULT 0 CHECK (mien_giam_hoc_bong >= 0),
    so_tien_da_dong BIGINT NOT NULL DEFAULT 0 CHECK (so_tien_da_dong >= 0),
    so_tien_con_no BIGINT NOT NULL CHECK (so_tien_con_no >= 0),
    CONSTRAINT chk_hdhp_paid_plus_scholarship_lte_tuition
        CHECK (so_tien_da_dong + mien_giam_hoc_bong <= so_tien_hoc_phi),
    trang_thai_thanh_toan VARCHAR(20) NOT NULL DEFAULT 'PENDING' 
        CHECK (trang_thai_thanh_toan IN ('PAID', 'PARTIAL', 'PENDING', 'OVERDUE')),
    han_nop DATE,
    ngay_lap TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (ma_sinh_vien, id_hoc_ky)
);

CREATE INDEX idx_hdhp_hk_status ON hop_dong_hoc_phi(id_hoc_ky, trang_thai_thanh_toan);
CREATE INDEX idx_hdhp_sinhvien ON hop_dong_hoc_phi(ma_sinh_vien);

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

DROP TRIGGER IF EXISTS trg_hop_dong_hoc_phi_set_id_hk ON hop_dong_hoc_phi;
CREATE TRIGGER trg_hop_dong_hoc_phi_set_id_hk
BEFORE INSERT ON hop_dong_hoc_phi
FOR EACH ROW
EXECUTE FUNCTION fn_hop_dong_hoc_phi_set_id_hk();

-- -----------------------------------------------------------------------------
-- 10. Bảng Quản trị viên & Tài khoản hệ thống (quan_tri_vien)
-- -----------------------------------------------------------------------------
CREATE TABLE quan_tri_vien (
    id SERIAL PRIMARY KEY,
    ten_dang_nhap VARCHAR(50) NOT NULL UNIQUE,
    mat_khau VARCHAR(255) NOT NULL,
    ho_ten VARCHAR(120) NOT NULL,
    vai_tro VARCHAR(20) NOT NULL DEFAULT 'ADMIN'
);

-- -----------------------------------------------------------------------------
-- 11. Stored Procedure & Trigger: Tự động tính GPA (Thang 4.0)
-- -----------------------------------------------------------------------------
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

DROP TRIGGER IF EXISTS trg_diem_so_gpa ON diem_so;
CREATE TRIGGER trg_diem_so_gpa
AFTER INSERT OR UPDATE OR DELETE ON diem_so
FOR EACH ROW
EXECUTE FUNCTION fn_trg_calculate_gpa();
