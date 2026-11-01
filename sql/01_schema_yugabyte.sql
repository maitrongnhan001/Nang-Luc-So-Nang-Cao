-- =============================================================================
-- 01_schema_yugabyte.sql
-- Distributed Student & Academic Management System (YugabyteDB YSQL :5433)
-- Aligned 100% with Canva Design DAHYcLwTldk & API_JSON_CONTRACT.md
-- =============================================================================

CREATE TABLE IF NOT EXISTS departments (
    dept_id INT PRIMARY KEY,
    dept_code VARCHAR(20) NOT NULL UNIQUE,
    dept_name VARCHAR(120) NOT NULL,
    faculty_head VARCHAR(100),
    base_node_affinity INT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS students (
    student_id VARCHAR(20) PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    dob DATE NOT NULL,
    gender VARCHAR(10) NOT NULL CHECK (gender IN ('MALE', 'FEMALE')),
    dept_id INT NOT NULL REFERENCES departments(dept_id),
    gpa NUMERIC(3, 2) NOT NULL DEFAULT 0.00,
    gpa_trend NUMERIC(4, 2) NOT NULL DEFAULT 0.00,
    academic_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (academic_status IN ('ACTIVE', 'ON_LEAVE', 'GRADUATED')),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_students_dept_status ON students(dept_id, academic_status);
CREATE INDEX IF NOT EXISTS idx_students_gpa_desc ON students(gpa DESC);

CREATE TABLE IF NOT EXISTS courses (
    course_id VARCHAR(20) PRIMARY KEY,
    course_name VARCHAR(150) NOT NULL,
    credits INT NOT NULL CHECK (credits > 0),
    semester VARCHAR(30) NOT NULL,
    lecturer_name VARCHAR(120) NOT NULL,
    dept_id INT REFERENCES departments(dept_id),
    enrolled_count INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_courses_semester_dept ON courses(semester, dept_id);

CREATE TABLE IF NOT EXISTS enrollments_grades (
    enrollment_id BIGSERIAL PRIMARY KEY,
    student_id VARCHAR(20) NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    course_id VARCHAR(20) NOT NULL REFERENCES courses(course_id),
    semester VARCHAR(30) NOT NULL,
    midterm_score NUMERIC(4, 2) CHECK (midterm_score >= 0 AND midterm_score <= 10),
    final_score NUMERIC(4, 2) CHECK (final_score >= 0 AND final_score <= 10),
    total_score NUMERIC(4, 2) CHECK (total_score >= 0 AND total_score <= 10),
    letter_grade VARCHAR(5),
    academic_rank VARCHAR(30),
    grade_status VARCHAR(20) NOT NULL DEFAULT 'SAVED'
        CHECK (grade_status IN ('SAVED', 'DRAFT')),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (student_id, course_id, semester)
);

CREATE INDEX IF NOT EXISTS idx_enrollments_course_sem ON enrollments_grades(course_id, semester);
CREATE INDEX IF NOT EXISTS idx_enrollments_student ON enrollments_grades(student_id);

CREATE TABLE IF NOT EXISTS tuition_contracts (
    contract_id BIGSERIAL PRIMARY KEY,
    contract_code VARCHAR(30) NOT NULL UNIQUE,
    student_id VARCHAR(20) NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    semester VARCHAR(30) NOT NULL,
    tuition_amount BIGINT NOT NULL CHECK (tuition_amount >= 0),
    scholarship_deduction BIGINT NOT NULL DEFAULT 0 CHECK (scholarship_deduction >= 0),
    paid_amount BIGINT NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
    amount_due BIGINT NOT NULL CHECK (amount_due >= 0),
    payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (payment_status IN ('PAID', 'PARTIAL', 'PENDING', 'OVERDUE')),
    contract_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_contracts_sem_status ON tuition_contracts(semester, payment_status);
CREATE INDEX IF NOT EXISTS idx_contracts_student ON tuition_contracts(student_id);
