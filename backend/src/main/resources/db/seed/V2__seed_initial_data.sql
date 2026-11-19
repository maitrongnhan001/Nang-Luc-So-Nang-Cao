-- =============================================================================
-- V2__seed_initial_data.sql
-- Initial Seed Data matching Canva UI Design (DAHYcLwTldk)
-- Controlled via flag: app.migration.seed-initial-data (APP_SEED_INITIAL_DATA=true)
-- =============================================================================

-- 1. Departments (7 Khoa trên giao diện Canva)
INSERT INTO departments (dept_id, dept_code, dept_name, faculty_head, base_node_affinity)
VALUES
    (1, 'CNTT', 'Công nghệ Thông tin', 'PGS.TS. Nguyễn Văn An', 1),
    (2, 'KT',   'Kinh tế',             'PGS.TS. Trần Thị Bình', 2),
    (3, 'CK',   'Cơ khí',              'TS. Lê Hoàng Cường',    3),
    (4, 'KTO',  'Kế toán',             'TS. Phạm Thị Thu',      2),
    (5, 'DDT',  'Điện – Điện tử',      'TS. Lê Quang Huy',      3),
    (6, 'QTKD', 'Quản trị Kinh doanh', 'TS. Vũ Minh Hoàng',     4),
    (7, 'KYT',  'Kỹ thuật',            'PGS.TS. Đặng Quốc Tuấn', 4)
ON CONFLICT (dept_id) DO UPDATE SET
    dept_name = EXCLUDED.dept_name,
    faculty_head = EXCLUDED.faculty_head,
    base_node_affinity = EXCLUDED.base_node_affinity;

-- 2. Students (Đầy đủ các sinh viên hiển thị trên Trang 1, 2, 3, 4 của Canva UI)
INSERT INTO students (student_id, full_name, dob, gender, dept_id, gpa, gpa_trend, academic_status, updated_at)
VALUES
    ('SV20210001', 'Nguyễn Minh Anh',  '2003-03-12', 'FEMALE', 1, 3.65,  0.12, 'ACTIVE',    '2026-10-20 08:00:00+07'),
    ('SV20210002', 'Trần Quốc Bảo',    '2002-07-05', 'MALE',   2, 3.20,  0.04, 'ACTIVE',    '2026-10-20 08:05:00+07'),
    ('SV20210003', 'Lê Hoàng Nam',     '2002-11-18', 'MALE',   3, 2.95, -0.03, 'ACTIVE',    '2026-10-20 08:10:00+07'),
    ('SV20210004', 'Phạm Thị Thu Hà',  '2003-04-22', 'FEMALE', 4, 3.10,  0.00, 'ON_LEAVE',  '2026-10-20 08:15:00+07'),
    ('SV20190078', 'Đặng Văn Mạnh',    '2001-09-30', 'MALE',   5, 2.80, -0.05, 'ON_LEAVE',  '2026-10-20 08:20:00+07'),
    ('SV20180056', 'Vũ Thị Phương',    '2000-06-14', 'FEMALE', 6, 3.75,  0.06, 'GRADUATED', '2026-10-20 08:25:00+07'),
    -- Top GPA Leaderboard Students on Page 4 (Analytics & Ranking)
    ('SV20210025', 'Nguyễn Minh Anh',  '2003-01-19', 'FEMALE', 1, 3.92,  0.15, 'ACTIVE',    '2026-10-21 09:00:00+07'),
    ('SV20210017', 'Trần Hoàng Nam',   '2003-05-10', 'MALE',   2, 3.88,  0.10, 'ACTIVE',    '2026-10-21 09:05:00+07'),
    ('SV20210038', 'Lê Quỳnh Chi',     '2003-08-24', 'FEMALE', 7, 3.85,  0.08, 'ACTIVE',    '2026-10-21 09:10:00+07'),
    ('SV20210042', 'Phạm Đức Huy',     '2003-02-14', 'MALE',   1, 3.78,  0.05, 'ACTIVE',    '2026-10-21 09:15:00+07'),
    ('SV20210011', 'Vũ Thanh Tâm',     '2003-11-03', 'FEMALE', 2, 3.72, -0.02, 'ACTIVE',    '2026-10-21 09:20:00+07'),
    ('SV20220105', 'Hoàng Gia Bách',   '2004-03-28', 'MALE',   1, 3.68,  0.09, 'ACTIVE',    '2026-10-21 09:25:00+07'),
    ('SV20220118', 'Ngô Bảo Châu',     '2004-07-16', 'FEMALE', 5, 3.60,  0.07, 'ACTIVE',    '2026-10-21 09:30:00+07'),
    ('SV20220142', 'Bùi Tiến Dũng',    '2004-12-01', 'MALE',   3, 3.45,  0.03, 'ACTIVE',    '2026-10-21 09:35:00+07'),
    ('SV20220189', 'Đỗ Khánh Linh',    '2004-09-09', 'FEMALE', 6, 3.54,  0.04, 'ACTIVE',    '2026-10-21 09:40:00+07')
ON CONFLICT (student_id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    gpa = EXCLUDED.gpa,
    gpa_trend = EXCLUDED.gpa_trend,
    academic_status = EXCLUDED.academic_status;

-- 3. Courses (Danh sách học phần trên Trang 2 của Canva UI)
INSERT INTO courses (course_id, course_name, credits, semester, lecturer_name, dept_id, enrolled_count)
VALUES
    ('CS403',   'CSDL phân tán',           3, '2024 - HK2', 'TS. Nguyễn Văn An',   1, 45),
    ('IT301',   'Lập trình Web',           3, '2024 - HK2', 'ThS. Trần Thị Bình',  1, 42),
    ('EE201',   'Kiến trúc máy tính',      3, '2024 - HK2', 'TS. Lê Quang Huy',    5, 40),
    ('CTH574T', 'Cơ sở dữ liệu nâng cao',  3, '2024 - HK2', 'TS. Phạm Thị Ngọc Diễm', 1, 38),
    ('EC204',   'Kinh tế lượng ứng dụng',  3, '2024 - HK2', 'PGS.TS. Trần Thị Bình', 2, 50)
ON CONFLICT (course_id) DO UPDATE SET
    course_name = EXCLUDED.course_name,
    semester = EXCLUDED.semester,
    lecturer_name = EXCLUDED.lecturer_name,
    enrolled_count = EXCLUDED.enrolled_count;

-- 4. Enrollments & Grades (Bảng điểm chi tiết trên Trang 2 của Canva UI)
INSERT INTO enrollments_grades (student_id, course_id, semester, midterm_score, final_score, total_score, letter_grade, academic_rank, grade_status, updated_at)
VALUES
    ('SV20210001', 'CS403',   '2024 - HK2', 7.5, 8.0, 7.8, 'B+', 'Khá',            'SAVED', '2026-10-20 10:00:00+07'),
    ('SV20210002', 'CS403',   '2024 - HK2', 6.0, 7.0, 6.6, 'C+', 'Trung bình Khá', 'SAVED', '2026-10-20 10:05:00+07'),
    ('SV20210003', 'CS403',   '2024 - HK2', 8.0, 8.5, 8.3, 'A',  'Giỏi',           'DRAFT', '2026-10-20 10:10:00+07'),
    ('SV20210004', 'CS403',   '2024 - HK2', 5.5, 6.5, 6.1, 'C',  'Trung bình',     'SAVED', '2026-10-20 10:15:00+07'),
    ('SV20210025', 'CS403',   '2024 - HK2', 9.5, 9.5, 9.5, 'A',  'Xuất sắc',       'SAVED', '2026-10-20 10:20:00+07'),
    ('SV20210042', 'CS403',   '2024 - HK2', 8.5, 9.0, 8.8, 'A',  'Giỏi',           'SAVED', '2026-10-20 10:25:00+07'),
    ('SV20210001', 'IT301',   '2024 - HK2', 8.5, 9.0, 8.8, 'A',  'Giỏi',           'SAVED', '2026-10-20 11:00:00+07'),
    ('SV20210002', 'IT301',   '2024 - HK2', 7.0, 7.5, 7.3, 'B',  'Khá',            'SAVED', '2026-10-20 11:05:00+07'),
    ('SV20210003', 'EE201',   '2024 - HK2', 7.5, 8.0, 7.8, 'B+', 'Khá',            'SAVED', '2026-10-20 11:10:00+07'),
    ('SV20210001', 'CTH574T', '2024 - HK2', 9.0, 9.5, 9.3, 'A',  'Xuất sắc',       'SAVED', '2026-10-20 11:15:00+07')
ON CONFLICT (student_id, course_id, semester) DO UPDATE SET
    midterm_score = EXCLUDED.midterm_score,
    final_score = EXCLUDED.final_score,
    total_score = EXCLUDED.total_score,
    letter_grade = EXCLUDED.letter_grade,
    academic_rank = EXCLUDED.academic_rank,
    grade_status = EXCLUDED.grade_status;

-- 5. Tuition Contracts (Hợp đồng học phí trên Trang 3 của Canva UI)
INSERT INTO tuition_contracts (contract_code, student_id, semester, tuition_amount, scholarship_deduction, paid_amount, amount_due, payment_status, contract_date, updated_at)
VALUES
    ('HDHP-2025-0001', 'SV20210001', '2024 - 2025 HK1', 15000000, 1500000, 13500000,        0, 'PAID',    '2025-05-20 03:30:00+00', '2025-05-20 03:30:00+00'),
    ('HDHP-2025-0002', 'SV20210002', '2024 - 2025 HK1', 18000000,       0,  8000000, 10000000, 'PARTIAL', '2025-05-20 02:45:00+00', '2025-05-20 02:45:00+00'),
    ('HDHP-2025-0003', 'SV20210003', '2024 - 2025 HK1', 16000000, 1000000,        0, 15000000, 'PENDING', '2025-05-19 09:20:00+00', '2025-05-19 09:20:00+00'),
    ('HDHP-2025-0004', 'SV20210025', '2024 - 2025 HK1', 16500000, 3300000, 13200000,        0, 'PAID',    '2025-05-18 08:15:00+00', '2025-05-18 08:15:00+00'),
    ('HDHP-2025-0005', 'SV20210017', '2024 - 2025 HK1', 15500000, 1550000, 13950000,        0, 'PAID',    '2025-05-18 07:00:00+00', '2025-05-18 07:00:00+00'),
    ('HDHP-2025-0006', 'SV20190078', '2024 - 2025 HK1', 14500000,       0,        0, 14500000, 'OVERDUE', '2025-05-15 04:00:00+00', '2025-05-15 04:00:00+00')
ON CONFLICT (contract_code) DO UPDATE SET
    tuition_amount = EXCLUDED.tuition_amount,
    scholarship_deduction = EXCLUDED.scholarship_deduction,
    paid_amount = EXCLUDED.paid_amount,
    amount_due = EXCLUDED.amount_due,
    payment_status = EXCLUDED.payment_status;
