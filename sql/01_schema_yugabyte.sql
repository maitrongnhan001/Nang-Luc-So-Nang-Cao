-- =============================================================================
-- 01_schema_v2.sql / V1__init_schema.sql
-- Synchronized Database Schema (YugabyteDB / PostgreSQL)
-- Based on Architecture Diagram: nam_hoc, hk, khoa, sinh_vien, hk_sinh_vien,
--                   hoc_phan, hk_hoc_phan, diem_so, hd_hoc_phi, admin
-- =============================================================================

-- Drop existing views and tables in foreign key dependency order
DROP VIEW IF EXISTS tuition_contracts CASCADE;
DROP VIEW IF EXISTS enrollments_grades CASCADE;
DROP VIEW IF EXISTS courses CASCADE;
DROP VIEW IF EXISTS students CASCADE;
DROP VIEW IF EXISTS departments CASCADE;

DROP TABLE IF EXISTS hd_hoc_phi CASCADE;
DROP TABLE IF EXISTS diem_so CASCADE;
DROP TABLE IF EXISTS hk_hoc_phan CASCADE;
DROP TABLE IF EXISTS hoc_phan CASCADE;
DROP TABLE IF EXISTS hk_sinh_vien CASCADE;
DROP TABLE IF EXISTS sinh_vien CASCADE;
DROP TABLE IF EXISTS hk CASCADE;
DROP TABLE IF EXISTS khoa CASCADE;
DROP TABLE IF EXISTS nam_hoc CASCADE;
DROP TABLE IF EXISTS admin CASCADE;

-- Drop legacy English-named tables if present
DROP TABLE IF EXISTS tuition_contracts CASCADE;
DROP TABLE IF EXISTS enrollments_grades CASCADE;
DROP TABLE IF EXISTS courses CASCADE;
DROP TABLE IF EXISTS students CASCADE;
DROP TABLE IF EXISTS departments CASCADE;

-- -----------------------------------------------------------------------------
-- 1. Academic Years table (nam_hoc)
-- -----------------------------------------------------------------------------
CREATE TABLE nam_hoc (
    id_nam_hoc INT PRIMARY KEY,
    ten_nam_hoc VARCHAR(50) NOT NULL UNIQUE,
    nam_bat_dau INT NOT NULL,
    nam_ket_thuc INT NOT NULL
);

-- -----------------------------------------------------------------------------
-- 2. Departments / Academic Units table (khoa)
-- -----------------------------------------------------------------------------
CREATE TABLE khoa (
    id_khoa INT PRIMARY KEY,
    ma_khoa VARCHAR(20) NOT NULL UNIQUE,
    ten_khoa VARCHAR(120) NOT NULL,
    truong_khoa VARCHAR(100),
    base_node_affinity INT NOT NULL DEFAULT 1
);

-- -----------------------------------------------------------------------------
-- 3. Semesters table (hk)
-- -----------------------------------------------------------------------------
CREATE TABLE hk (
    id_hk INT PRIMARY KEY,
    ma_hk VARCHAR(50) NOT NULL UNIQUE,
    ten_hk VARCHAR(50) NOT NULL,
    hoc_ky_so INT NOT NULL DEFAULT 1,
    id_nam_hoc INT NOT NULL REFERENCES nam_hoc(id_nam_hoc) ON DELETE CASCADE,
    id_khoa INT REFERENCES khoa(id_khoa) ON DELETE SET NULL
);

-- -----------------------------------------------------------------------------
-- 4. Students table (sinh_vien)
-- -----------------------------------------------------------------------------
CREATE TABLE sinh_vien (
    id_sinhvien VARCHAR(20) PRIMARY KEY,
    ho_ten VARCHAR(120) NOT NULL,
    ngay_sinh DATE NOT NULL,
    gioi_tinh VARCHAR(10) NOT NULL CHECK (gioi_tinh IN ('MALE', 'FEMALE')),
    id_khoa INT NOT NULL REFERENCES khoa(id_khoa) ON DELETE RESTRICT,
    gpa NUMERIC(3, 2) NOT NULL DEFAULT 0.00,
    gpa_trend NUMERIC(4, 2) NOT NULL DEFAULT 0.00,
    trang_thai VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' 
        CHECK (trang_thai IN ('ACTIVE', 'ON_LEAVE', 'GRADUATED')),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_sinhvien_khoa_status ON sinh_vien(id_khoa, trang_thai);
CREATE INDEX idx_sinhvien_gpa ON sinh_vien(gpa DESC);

-- -----------------------------------------------------------------------------
-- 5. Student Semester Registrations table (hk_sinh_vien)
-- -----------------------------------------------------------------------------
CREATE TABLE hk_sinh_vien (
    id_hk INT NOT NULL REFERENCES hk(id_hk) ON DELETE CASCADE,
    id_sinh_vien VARCHAR(20) NOT NULL REFERENCES sinh_vien(id_sinhvien) ON DELETE CASCADE,
    so_tin_chi_dang_ky INT NOT NULL DEFAULT 0,
    gpa_hoc_ky NUMERIC(3, 2) DEFAULT 0.00,
    trang_thai VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' 
        CHECK (trang_thai IN ('ACTIVE', 'ON_LEAVE', 'GRADUATED')),
    PRIMARY KEY (id_hk, id_sinh_vien)
);

-- -----------------------------------------------------------------------------
-- 6. Courses / Modules table (hoc_phan)
-- -----------------------------------------------------------------------------
CREATE TABLE hoc_phan (
    ma_hp VARCHAR(20) PRIMARY KEY,
    ten_hp VARCHAR(150) NOT NULL,
    so_tinh_chi INT NOT NULL CHECK (so_tinh_chi > 0),
    so_tin_chi INT,
    id_khoa INT REFERENCES khoa(id_khoa) ON DELETE SET NULL,
    semester VARCHAR(30) DEFAULT '2024 - 2025 HK1',
    lecturer_name VARCHAR(120) DEFAULT 'TS. Nguyễn Văn An',
    enrolled_count INT DEFAULT 45
);

-- -----------------------------------------------------------------------------
-- 7. Semester Course Offerings table (hk_hoc_phan)
-- -----------------------------------------------------------------------------
CREATE TABLE hk_hoc_phan (
    id_hk INT NOT NULL REFERENCES hk(id_hk) ON DELETE CASCADE,
    ma_hp VARCHAR(20) NOT NULL REFERENCES hoc_phan(ma_hp) ON DELETE CASCADE,
    giang_vien VARCHAR(120) NOT NULL,
    so_luong_dang_ky INT NOT NULL DEFAULT 0,
    don_gia_tin_chi BIGINT NOT NULL DEFAULT 1000000,
    PRIMARY KEY (id_hk, ma_hp)
);

-- -----------------------------------------------------------------------------
-- 8. Student Detailed Grades table (diem_so)
-- -----------------------------------------------------------------------------
CREATE TABLE diem_so (
    id BIGSERIAL PRIMARY KEY,
    ma_hp VARCHAR(20) NOT NULL REFERENCES hoc_phan(ma_hp) ON DELETE CASCADE,
    id_sinhvien VARCHAR(20) NOT NULL REFERENCES sinh_vien(id_sinhvien) ON DELETE CASCADE,
    id_hk INT REFERENCES hk(id_hk) ON DELETE CASCADE,
    semester VARCHAR(30) NOT NULL DEFAULT '2024 - 2025 HK1',
    diem_qt NUMERIC(4, 2) CHECK (diem_qt >= 0 AND diem_qt <= 10),
    diem_thi NUMERIC(4, 2) CHECK (diem_thi >= 0 AND diem_thi <= 10),
    diem_tong_ket NUMERIC(4, 2) CHECK (diem_tong_ket >= 0 AND diem_tong_ket <= 10),
    diem_chu VARCHAR(5),
    xep_loai VARCHAR(30),
    trang_thai VARCHAR(20) NOT NULL DEFAULT 'SAVED' CHECK (trang_thai IN ('SAVED', 'DRAFT')),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id_sinhvien, ma_hp, id_hk)
);

CREATE INDEX idx_diemso_hp_hk ON diem_so(ma_hp, id_hk);
CREATE INDEX idx_diemso_sinhvien ON diem_so(id_sinhvien);

-- -----------------------------------------------------------------------------
-- 9. Tuition Contracts table (hd_hoc_phi)
-- -----------------------------------------------------------------------------
CREATE TABLE hd_hoc_phi (
    id_hd BIGSERIAL PRIMARY KEY,
    ma_hd VARCHAR(30) NOT NULL UNIQUE,
    id_sinh_vien VARCHAR(20) NOT NULL REFERENCES sinh_vien(id_sinhvien) ON DELETE CASCADE,
    id_hk INT NOT NULL REFERENCES hk(id_hk) ON DELETE CASCADE,
    semester VARCHAR(30) NOT NULL DEFAULT '2024 - 2025 HK1',
    so_tien_hoc_phi BIGINT NOT NULL CHECK (so_tien_hoc_phi >= 0),
    mien_giam_hoc_bong BIGINT NOT NULL DEFAULT 0 CHECK (mien_giam_hoc_bong >= 0),
    so_tien_da_dong BIGINT NOT NULL DEFAULT 0 CHECK (so_tien_da_dong >= 0),
    so_tien_con_no BIGINT NOT NULL CHECK (so_tien_con_no >= 0),
    trang_thai_thanh_toan VARCHAR(20) NOT NULL DEFAULT 'PENDING' 
        CHECK (trang_thai_thanh_toan IN ('PAID', 'PARTIAL', 'PENDING', 'OVERDUE')),
    ngay_lap TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id_sinh_vien, id_hk)
);

CREATE INDEX idx_hdhp_hk_status ON hd_hoc_phi(id_hk, trang_thai_thanh_toan);
CREATE INDEX idx_hdhp_sinhvien ON hd_hoc_phi(id_sinh_vien);

CREATE OR REPLACE FUNCTION fn_hd_hoc_phi_set_id_hk()
RETURNS TRIGGER AS $$
DECLARE
    v_found_id INT;
BEGIN
    IF NEW.semester IS NOT NULL THEN
        SELECT id_hk INTO v_found_id
        FROM hk
        WHERE ma_hk = NEW.semester
           OR ten_hk ILIKE '%' || NEW.semester || '%'
        LIMIT 1;

        IF v_found_id IS NULL THEN
            RAISE EXCEPTION 'Học kỳ không hợp lệ "%": không tìm thấy dữ liệu tương ứng trong bảng hk', NEW.semester;
        END IF;

        NEW.id_hk := v_found_id;
    END IF;

    IF NEW.id_hk IS NULL THEN
        RAISE EXCEPTION 'id_hk không được phép NULL khi tạo hợp đồng học phí (hd_hoc_phi)';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_hd_hoc_phi_set_id_hk ON hd_hoc_phi;
CREATE TRIGGER trg_hd_hoc_phi_set_id_hk
BEFORE INSERT ON hd_hoc_phi
FOR EACH ROW
EXECUTE FUNCTION fn_hd_hoc_phi_set_id_hk();

-- -----------------------------------------------------------------------------
-- 10. System Administrators & Auth Accounts table (admin)
-- -----------------------------------------------------------------------------
CREATE TABLE admin (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    ho_ten VARCHAR(120) NOT NULL,
    vai_tro VARCHAR(20) NOT NULL DEFAULT 'ADMIN'
);

-- =============================================================================
-- COMPATIBILITY VIEWS (for Spring Boot JPA backend repositories)
-- Maps new localized table structure to legacy JPA entity contracts
-- =============================================================================

CREATE OR REPLACE VIEW departments AS 
SELECT 
    id_khoa AS dept_id,
    ma_khoa AS dept_code,
    ten_khoa AS dept_name,
    truong_khoa AS faculty_head,
    base_node_affinity
FROM khoa;

CREATE OR REPLACE VIEW students AS 
SELECT 
    id_sinhvien AS student_id,
    ho_ten AS full_name,
    ngay_sinh AS dob,
    gioi_tinh AS gender,
    id_khoa AS dept_id,
    gpa,
    gpa_trend,
    trang_thai AS academic_status,
    updated_at
FROM sinh_vien;

CREATE OR REPLACE VIEW courses AS 
SELECT 
    ma_hp AS course_id,
    ten_hp AS course_name,
    so_tinh_chi AS credits,
    semester,
    lecturer_name,
    id_khoa AS dept_id,
    enrolled_count
FROM hoc_phan;

CREATE OR REPLACE VIEW enrollments_grades AS
SELECT 
    id AS enrollment_id,
    id_sinhvien AS student_id,
    ma_hp AS course_id,
    semester,
    diem_qt AS midterm_score,
    diem_thi AS final_score,
    diem_tong_ket AS total_score,
    diem_chu AS letter_grade,
    xep_loai AS academic_rank,
    trang_thai AS grade_status,
    updated_at
FROM diem_so;

CREATE OR REPLACE VIEW tuition_contracts AS
SELECT 
    id_hd AS contract_id,
    ma_hd AS contract_code,
    id_sinh_vien AS student_id,
    semester,
    so_tien_hoc_phi AS tuition_amount,
    mien_giam_hoc_bong AS scholarship_deduction,
    so_tien_da_dong AS paid_amount,
    so_tien_con_no AS amount_due,
    trang_thai_thanh_toan AS payment_status,
    ngay_lap AS contract_date,
    updated_at
FROM hd_hoc_phi;


-- =============================================================================
-- 10. Stored Procedure & Trigger: Automatic GPA Calculation (Scale 4.0)
-- Automatically calculates weighted GPA and updates sinh_vien on grade changes
-- =============================================================================

CREATE OR REPLACE PROCEDURE sp_calculate_student_gpa(p_student_id VARCHAR)
LANGUAGE plpgsql
AS $$
DECLARE
    v_new_gpa NUMERIC(4, 2);
    v_old_gpa NUMERIC(4, 2);
    v_total_credits INT;
    v_weighted_sum NUMERIC(8, 2);
BEGIN
    SELECT gpa INTO v_old_gpa FROM sinh_vien WHERE id_sinhvien = p_student_id;
    
    SELECT 
        COALESCE(SUM(
            ROUND((COALESCE(eg.diem_tong_ket, 0) / 10.0) * 4.0, 2) * COALESCE(hp.so_tin_chi, 3)
        ), 0),
        COALESCE(SUM(COALESCE(hp.so_tin_chi, 3)), 0)
    INTO v_weighted_sum, v_total_credits
    FROM diem_so eg
    JOIN hoc_phan hp ON eg.ma_hp = hp.ma_hp
    WHERE eg.id_sinhvien = p_student_id
      AND eg.diem_tong_ket IS NOT NULL;
      
    IF v_total_credits > 0 THEN
        v_new_gpa := ROUND(v_weighted_sum / v_total_credits, 2);
    ELSE
        v_new_gpa := COALESCE(v_old_gpa, 0.00);
    END IF;
    
    UPDATE sinh_vien
    SET gpa = v_new_gpa,
        gpa_trend = ROUND(v_new_gpa - COALESCE(v_old_gpa, v_new_gpa), 2),
        updated_at = CURRENT_TIMESTAMP
    WHERE id_sinhvien = p_student_id;
END;
$$;

CREATE OR REPLACE FUNCTION fn_trg_calculate_gpa()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        CALL sp_calculate_student_gpa(OLD.id_sinhvien);
        RETURN OLD;
    ELSE
        CALL sp_calculate_student_gpa(NEW.id_sinhvien);
        RETURN NEW;
    END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_diem_so_gpa ON diem_so;
CREATE TRIGGER trg_diem_so_gpa
AFTER INSERT OR UPDATE OR DELETE ON diem_so
FOR EACH ROW
EXECUTE FUNCTION fn_trg_calculate_gpa();
