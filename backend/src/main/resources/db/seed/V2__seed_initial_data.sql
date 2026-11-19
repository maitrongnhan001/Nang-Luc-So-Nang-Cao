-- =============================================================================
-- 02_seed_v2.sql / V2__seed_initial_data.sql
-- Fully Synchronized Seed Data (Courses, Grades, and Tuition Contracts)
-- Tuition Rule: 2,000,000 VND / credit. Complete grades and contracts for all students.
-- Supports duplicate course names with distinct IDs and credit counts (e.g., CS101 2 credits vs CS102 3 credits).
-- =============================================================================

-- 1. Academic Years (nam_hoc)
INSERT INTO nam_hoc (id_nam_hoc, ten_nam_hoc, nam_bat_dau, nam_ket_thuc)
VALUES
    (1, '2023 - 2024', 2023, 2024),
    (2, '2024 - 2025', 2024, 2025)
ON CONFLICT (id_nam_hoc) DO UPDATE SET
    ten_nam_hoc = EXCLUDED.ten_nam_hoc,
    nam_bat_dau = EXCLUDED.nam_bat_dau,
    nam_ket_thuc = EXCLUDED.nam_ket_thuc;

-- 2. Departments / Faculties (khoa)
INSERT INTO khoa (id_khoa, ma_khoa, ten_khoa, truong_khoa, base_node_affinity)
VALUES
    (1, 'CNTT', 'Công nghệ Thông tin', 'PGS.TS. Nguyễn Văn An', 1),
    (2, 'KT', 'Kinh tế', 'PGS.TS. Trần Thị Bình', 2),
    (3, 'CK', 'Cơ khí', 'TS. Lê Hoàng Cường', 3),
    (4, 'KTO', 'Kế toán', 'TS. Phạm Thị Thu', 2),
    (5, 'DDT', 'Điện – Điện tử', 'TS. Lê Quang Huy', 3),
    (6, 'QTKD', 'Quản trị Kinh doanh', 'TS. Vũ Minh Hoàng', 4),
    (7, 'KYT', 'Kỹ thuật', 'PGS.TS. Đặng Quốc Tuấn', 4)
ON CONFLICT (id_khoa) DO UPDATE SET
    ten_khoa = EXCLUDED.ten_khoa,
    truong_khoa = EXCLUDED.truong_khoa,
    base_node_affinity = EXCLUDED.base_node_affinity;

-- 3. Semesters (hk)
INSERT INTO hk (id_hk, ma_hk, ten_hk, hoc_ky_so, id_nam_hoc, id_khoa)
VALUES
    (1, '2024 - 2025 HK1', 'Học kỳ 1 Năm học 2024 - 2025', 1, 2, 1),
    (2, '2024 - 2025 HK2', 'Học kỳ 2 Năm học 2024 - 2025', 2, 2, 1),
    (3, '2023 - 2024 HK1', 'Học kỳ 1 Năm học 2023 - 2024', 1, 1, 1),
    (4, '2023 - 2024 HK2', 'Học kỳ 2 Năm học 2023 - 2024', 2, 1, 1)
ON CONFLICT (id_hk) DO UPDATE SET
    ma_hk = EXCLUDED.ma_hk,
    ten_hk = EXCLUDED.ten_hk,
    hoc_ky_so = EXCLUDED.hoc_ky_so,
    id_nam_hoc = EXCLUDED.id_nam_hoc,
    id_khoa = EXCLUDED.id_khoa;

-- 4. Students (sinh_vien)
INSERT INTO sinh_vien (id_sinhvien, ho_ten, ngay_sinh, gioi_tinh, id_khoa, gpa, gpa_trend, trang_thai, updated_at)
VALUES
    ('SV20210001', 'Nguyễn Minh Anh', '2003-03-12', 'FEMALE', 1, 3.65, 0.12, 'ACTIVE', CURRENT_TIMESTAMP),
    ('SV20210002', 'Trần Quốc Bảo', '2002-07-05', 'MALE', 2, 3.20, 0.04, 'ACTIVE', CURRENT_TIMESTAMP),
    ('SV20210003', 'Lê Hoàng Nam', '2002-11-18', 'MALE', 3, 2.95, -0.03, 'ACTIVE', CURRENT_TIMESTAMP),
    ('SV20210004', 'Phạm Thị Thu Hà', '2003-04-22', 'FEMALE', 4, 3.10, 0.00, 'ON_LEAVE', CURRENT_TIMESTAMP),
    ('SV20190078', 'Đặng Văn Mạnh', '2001-09-30', 'MALE', 5, 2.80, -0.05, 'ON_LEAVE', CURRENT_TIMESTAMP),
    ('SV20180056', 'Vũ Thị Phương', '2000-06-14', 'FEMALE', 6, 3.75, 0.06, 'GRADUATED', CURRENT_TIMESTAMP),
    ('SV20210025', 'Nguyễn Minh Anh', '2003-01-19', 'FEMALE', 1, 3.92, 0.15, 'ACTIVE', CURRENT_TIMESTAMP),
    ('SV20210017', 'Trần Hoàng Nam', '2003-05-10', 'MALE', 2, 3.88, 0.10, 'ACTIVE', CURRENT_TIMESTAMP),
    ('SV20210038', 'Lê Quỳnh Chi', '2003-08-24', 'FEMALE', 7, 3.85, 0.08, 'ACTIVE', CURRENT_TIMESTAMP),
    ('SV20210042', 'Phạm Đức Huy', '2003-02-14', 'MALE', 1, 3.78, 0.05, 'ACTIVE', CURRENT_TIMESTAMP),
    ('SV20210011', 'Vũ Thanh Tâm', '2003-11-03', 'FEMALE', 2, 3.72, -0.02, 'ACTIVE', CURRENT_TIMESTAMP),
    ('SV20220105', 'Hoàng Gia Bách', '2004-03-28', 'MALE', 1, 3.68, 0.09, 'ACTIVE', CURRENT_TIMESTAMP),
    ('SV20220118', 'Ngô Bảo Châu', '2004-07-16', 'FEMALE', 5, 3.60, 0.07, 'ACTIVE', CURRENT_TIMESTAMP),
    ('SV20220142', 'Bùi Tiến Dũng', '2004-12-01', 'MALE', 3, 3.45, 0.03, 'ACTIVE', CURRENT_TIMESTAMP),
    ('SV20220189', 'Đỗ Khánh Linh', '2004-09-09', 'FEMALE', 6, 3.54, 0.04, 'ACTIVE', CURRENT_TIMESTAMP)
ON CONFLICT (id_sinhvien) DO UPDATE SET
    ho_ten = EXCLUDED.ho_ten,
    ngay_sinh = EXCLUDED.ngay_sinh,
    gioi_tinh = EXCLUDED.gioi_tinh,
    id_khoa = EXCLUDED.id_khoa,
    gpa = EXCLUDED.gpa,
    gpa_trend = EXCLUDED.gpa_trend,
    trang_thai = EXCLUDED.trang_thai;

-- 5. Courses (hoc_phan)
-- Supports duplicate course names with distinct IDs and credit counts (e.g., CS101: 2 credits, CS102: 3 credits)
INSERT INTO hoc_phan (ma_hp, ten_hp, so_tinh_chi, so_tin_chi, id_khoa, semester, lecturer_name, enrolled_count)
VALUES
    ('CS101', 'Phương pháp lập trình', 2, 2, 1, '2024 - 2025 HK1', 'TS. Trần Văn Ơn', 6),
    ('CS102', 'Phương pháp lập trình', 3, 3, 1, '2024 - 2025 HK1', 'TS. Nguyễn Văn An', 7),
    ('CS403', 'CSDL phân tán', 3, 3, 1, '2024 - 2025 HK1', 'TS. Nguyễn Văn An', 12),
    ('IT301', 'Lập trình Web', 3, 3, 1, '2024 - 2025 HK1', 'ThS. Trần Thị Bình', 9),
    ('CTH574T', 'Cơ sở dữ liệu nâng cao', 3, 3, 1, '2024 - 2025 HK1', 'TS. Phạm Thị Ngọc Diễm', 5),
    ('EE201', 'Kiến trúc máy tính', 3, 3, 5, '2024 - 2025 HK1', 'TS. Lê Quang Huy', 8),
    ('EC204', 'Kinh tế lượng ứng dụng', 3, 3, 2, '2024 - 2025 HK1', 'PGS.TS. Trần Thị Bình', 7),
    ('KT101', 'Nguyên lý kế toán', 2, 2, 4, '2024 - 2025 HK1', 'TS. Phạm Thị Thu', 3),
    ('KT102', 'Nguyên lý kế toán', 3, 3, 4, '2024 - 2025 HK1', 'TS. Phạm Thị Thu', 5),
    ('ME101', 'Hình họa - Vẽ kỹ thuật', 3, 3, 3, '2024 - 2025 HK1', 'TS. Lê Hoàng Cường', 4),
    ('CS201', 'Phương pháp lập trình', 2, 2, 1, '2024 - 2025 HK2', 'TS. Trần Văn Ơn', 5),
    ('CS202', 'Phương pháp lập trình', 3, 3, 1, '2024 - 2025 HK2', 'TS. Nguyễn Văn An', 7),
    ('CS404', 'An toàn mạng và hệ thống', 3, 3, 1, '2024 - 2025 HK2', 'TS. Nguyễn Văn An', 11),
    ('IT302', 'Phát triển ứng dụng di động', 3, 3, 1, '2024 - 2025 HK2', 'ThS. Trần Thị Bình', 9),
    ('EC205', 'Tài chính doanh nghiệp', 3, 3, 2, '2024 - 2025 HK2', 'PGS.TS. Trần Thị Bình', 9),
    ('KT201', 'Kế toán quản trị', 3, 3, 4, '2024 - 2025 HK2', 'TS. Phạm Thị Thu', 6),
    ('QT202', 'Hành vi tổ chức', 3, 3, 6, '2024 - 2025 HK2', 'TS. Vũ Minh Hoàng', 9),
    ('ME202', 'Cơ học lý thuyết', 3, 3, 3, '2024 - 2025 HK2', 'TS. Lê Hoàng Cường', 4),
    ('QT201', 'Quản trị chiến lược', 3, 3, 6, '2023 - 2024 HK2', 'TS. Nguyễn Thị Mai', 1),
    ('CS301', 'Nhập môn Trí tuệ nhân tạo', 3, 3, 1, '2023 - 2024 HK2', 'TS. Nguyễn Văn An', 0),
    ('CS302', 'Mạng máy tính', 3, 3, 1, '2023 - 2024 HK2', 'TS. Lê Quang Huy', 0)
ON CONFLICT (ma_hp) DO UPDATE SET
    ten_hp = EXCLUDED.ten_hp,
    so_tinh_chi = EXCLUDED.so_tinh_chi,
    so_tin_chi = EXCLUDED.so_tin_chi,
    id_khoa = EXCLUDED.id_khoa,
    semester = EXCLUDED.semester,
    lecturer_name = EXCLUDED.lecturer_name,
    enrolled_count = EXCLUDED.enrolled_count;

-- 6. Semester Course Offerings (hk_hoc_phan) - 2,000,000 VND / credit
INSERT INTO hk_hoc_phan (id_hk, ma_hp, giang_vien, so_luong_dang_ky, don_gia_tin_chi)
VALUES
    (1, 'CS101', 'TS. Trần Văn Ơn', 6, 2000000),
    (1, 'CS102', 'TS. Nguyễn Văn An', 7, 2000000),
    (1, 'CS403', 'TS. Nguyễn Văn An', 12, 2000000),
    (1, 'IT301', 'ThS. Trần Thị Bình', 9, 2000000),
    (1, 'CTH574T', 'TS. Phạm Thị Ngọc Diễm', 5, 2000000),
    (1, 'EE201', 'TS. Lê Quang Huy', 8, 2000000),
    (1, 'EC204', 'PGS.TS. Trần Thị Bình', 7, 2000000),
    (1, 'KT101', 'TS. Phạm Thị Thu', 3, 2000000),
    (1, 'KT102', 'TS. Phạm Thị Thu', 5, 2000000),
    (1, 'ME101', 'TS. Lê Hoàng Cường', 4, 2000000),
    (2, 'CS201', 'TS. Trần Văn Ơn', 5, 2000000),
    (2, 'CS202', 'TS. Nguyễn Văn An', 7, 2000000),
    (2, 'CS404', 'TS. Nguyễn Văn An', 11, 2000000),
    (2, 'IT302', 'ThS. Trần Thị Bình', 9, 2000000),
    (2, 'EC205', 'PGS.TS. Trần Thị Bình', 9, 2000000),
    (2, 'KT201', 'TS. Phạm Thị Thu', 6, 2000000),
    (2, 'QT202', 'TS. Vũ Minh Hoàng', 9, 2000000),
    (2, 'ME202', 'TS. Lê Hoàng Cường', 4, 2000000),
    (4, 'CS301', 'TS. Nguyễn Văn An', 0, 2000000),
    (4, 'CS302', 'TS. Lê Quang Huy', 0, 2000000),
    (4, 'QT201', 'TS. Nguyễn Thị Mai', 1, 2000000),
    (4, 'QT202', 'ThS. Trần Văn Phúc', 1, 2000000),
    (4, 'EC205', 'PGS.TS. Trần Thị Bình', 1, 2000000),
    (4, 'KT201', 'TS. Phạm Thị Thu', 1, 2000000),
    (4, 'KT101', 'TS. Phạm Thị Thu', 1, 2000000)
ON CONFLICT (id_hk, ma_hp) DO UPDATE SET
    giang_vien = EXCLUDED.giang_vien,
    so_luong_dang_ky = EXCLUDED.so_luong_dang_ky,
    don_gia_tin_chi = EXCLUDED.don_gia_tin_chi;

-- 7. Student Semester Registrations (hk_sinh_vien)
-- Registered credits match the exact sum of enrolled course credits
INSERT INTO hk_sinh_vien (id_hk, id_sinh_vien, so_tin_chi_dang_ky, gpa_hoc_ky, trang_thai)
VALUES
    (1, 'SV20210001', 15, 3.65, 'ACTIVE'),
    (1, 'SV20210002', 14, 3.20, 'ACTIVE'),
    (1, 'SV20210003', 13, 2.95, 'ACTIVE'),
    (1, 'SV20210011', 15, 3.72, 'ACTIVE'),
    (1, 'SV20210017', 15, 3.88, 'ACTIVE'),
    (1, 'SV20210025', 15, 3.92, 'ACTIVE'),
    (1, 'SV20210038', 15, 3.85, 'ACTIVE'),
    (1, 'SV20210042', 15, 3.78, 'ACTIVE'),
    (1, 'SV20220105', 15, 3.68, 'ACTIVE'),
    (1, 'SV20220118', 14, 3.60, 'ACTIVE'),
    (1, 'SV20220142', 13, 3.45, 'ACTIVE'),
    (1, 'SV20220189', 14, 3.54, 'ACTIVE'),
    (1, 'SV20190078', 10, 2.80, 'ON_LEAVE'),
    (1, 'SV20210004', 6, 3.10, 'ON_LEAVE'),
    (2, 'SV20210001', 15, 3.65, 'ACTIVE'),
    (2, 'SV20210002', 14, 3.20, 'ACTIVE'),
    (2, 'SV20210003', 14, 2.95, 'ACTIVE'),
    (2, 'SV20210011', 15, 3.72, 'ACTIVE'),
    (2, 'SV20210017', 15, 3.88, 'ACTIVE'),
    (2, 'SV20210025', 15, 3.92, 'ACTIVE'),
    (2, 'SV20210038', 14, 3.85, 'ACTIVE'),
    (2, 'SV20210042', 15, 3.78, 'ACTIVE'),
    (2, 'SV20220105', 15, 3.68, 'ACTIVE'),
    (2, 'SV20220118', 14, 3.60, 'ACTIVE'),
    (2, 'SV20220142', 14, 3.45, 'ACTIVE'),
    (2, 'SV20220189', 15, 3.54, 'ACTIVE'),
    (4, 'SV20180056', 14, 3.75, 'GRADUATED')
ON CONFLICT (id_hk, id_sinh_vien) DO UPDATE SET
    so_tin_chi_dang_ky = EXCLUDED.so_tin_chi_dang_ky,
    gpa_hoc_ky = EXCLUDED.gpa_hoc_ky,
    trang_thai = EXCLUDED.trang_thai;

-- 8. Detailed Student Grades (diem_so)
-- Grading Formula: total_score = 0.4 * midterm + 0.6 * final
DELETE FROM diem_so;
INSERT INTO diem_so (id_sinhvien, ma_hp, id_hk, semester, diem_qt, diem_thi, diem_tong_ket, diem_chu, xep_loai, trang_thai, updated_at)
VALUES
    ('SV20210001', 'CS102', 1, '2024 - 2025 HK1', 8.50, 8.50, 8.50, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210001', 'CS403', 1, '2024 - 2025 HK1', 8.00, 8.00, 8.00, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210001', 'IT301', 1, '2024 - 2025 HK1', 8.50, 9.00, 8.80, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210001', 'CTH574T', 1, '2024 - 2025 HK1', 9.00, 9.50, 9.30, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210001', 'EE201', 1, '2024 - 2025 HK1', 7.50, 8.00, 7.80, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210002', 'CS101', 1, '2024 - 2025 HK1', 6.50, 7.00, 6.80, 'C+', 'Trung bình Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210002', 'EC204', 1, '2024 - 2025 HK1', 7.00, 7.50, 7.30, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210002', 'KT102', 1, '2024 - 2025 HK1', 7.50, 7.00, 7.20, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210002', 'IT301', 1, '2024 - 2025 HK1', 7.00, 7.50, 7.30, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210002', 'CS403', 1, '2024 - 2025 HK1', 6.00, 7.00, 6.60, 'C+', 'Trung bình Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210003', 'ME101', 1, '2024 - 2025 HK1', 6.50, 6.50, 6.50, 'C+', 'Trung bình Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210003', 'EE201', 1, '2024 - 2025 HK1', 6.00, 6.50, 6.30, 'C', 'Trung bình', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210003', 'CS101', 1, '2024 - 2025 HK1', 6.00, 6.00, 6.00, 'C', 'Trung bình', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210003', 'CS403', 1, '2024 - 2025 HK1', 6.00, 6.50, 6.30, 'C', 'Trung bình', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210003', 'KT101', 1, '2024 - 2025 HK1', 6.50, 6.00, 6.20, 'C', 'Trung bình', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210011', 'EC204', 1, '2024 - 2025 HK1', 8.50, 9.00, 8.80, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210011', 'KT102', 1, '2024 - 2025 HK1', 8.50, 8.50, 8.50, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210011', 'CS102', 1, '2024 - 2025 HK1', 8.00, 8.50, 8.30, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210011', 'IT301', 1, '2024 - 2025 HK1', 8.00, 8.00, 8.00, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210011', 'CS403', 1, '2024 - 2025 HK1', 8.00, 8.50, 8.30, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210017', 'EC204', 1, '2024 - 2025 HK1', 9.00, 9.50, 9.30, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210017', 'KT102', 1, '2024 - 2025 HK1', 9.00, 9.00, 9.00, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210017', 'CS102', 1, '2024 - 2025 HK1', 9.00, 9.00, 9.00, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210017', 'CS403', 1, '2024 - 2025 HK1', 8.50, 9.00, 8.80, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210017', 'IT301', 1, '2024 - 2025 HK1', 9.00, 9.00, 9.00, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210025', 'CS102', 1, '2024 - 2025 HK1', 9.50, 10.00, 9.80, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210025', 'CS403', 1, '2024 - 2025 HK1', 9.50, 9.50, 9.50, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210025', 'IT301', 1, '2024 - 2025 HK1', 9.50, 9.50, 9.50, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210025', 'CTH574T', 1, '2024 - 2025 HK1', 9.50, 10.00, 9.80, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210025', 'EE201', 1, '2024 - 2025 HK1', 9.00, 9.50, 9.30, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210038', 'CS102', 1, '2024 - 2025 HK1', 9.00, 9.00, 9.00, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210038', 'ME101', 1, '2024 - 2025 HK1', 8.50, 9.00, 8.80, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210038', 'EE201', 1, '2024 - 2025 HK1', 9.00, 9.00, 9.00, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210038', 'CS403', 1, '2024 - 2025 HK1', 8.50, 9.00, 8.80, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210038', 'EC204', 1, '2024 - 2025 HK1', 9.00, 9.50, 9.30, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210042', 'CS102', 1, '2024 - 2025 HK1', 8.50, 9.00, 8.80, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210042', 'CS403', 1, '2024 - 2025 HK1', 8.50, 9.00, 8.80, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210042', 'IT301', 1, '2024 - 2025 HK1', 8.50, 8.50, 8.50, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210042', 'CTH574T', 1, '2024 - 2025 HK1', 9.00, 9.00, 9.00, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210042', 'EE201', 1, '2024 - 2025 HK1', 8.00, 8.50, 8.30, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220105', 'CS102', 1, '2024 - 2025 HK1', 8.50, 8.50, 8.50, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220105', 'CS403', 1, '2024 - 2025 HK1', 8.00, 8.50, 8.30, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220105', 'IT301', 1, '2024 - 2025 HK1', 8.50, 8.50, 8.50, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220105', 'CTH574T', 1, '2024 - 2025 HK1', 8.50, 9.00, 8.80, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220105', 'EE201', 1, '2024 - 2025 HK1', 8.00, 8.00, 8.00, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220118', 'EE201', 1, '2024 - 2025 HK1', 8.00, 8.00, 8.00, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220118', 'CS101', 1, '2024 - 2025 HK1', 8.00, 8.50, 8.30, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220118', 'CS403', 1, '2024 - 2025 HK1', 7.50, 8.00, 7.80, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220118', 'IT301', 1, '2024 - 2025 HK1', 8.00, 8.00, 8.00, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220118', 'ME101', 1, '2024 - 2025 HK1', 8.00, 8.50, 8.30, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220142', 'ME101', 1, '2024 - 2025 HK1', 7.50, 8.00, 7.80, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220142', 'EE201', 1, '2024 - 2025 HK1', 7.00, 7.50, 7.30, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220142', 'CS101', 1, '2024 - 2025 HK1', 7.50, 7.50, 7.50, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220142', 'KT101', 1, '2024 - 2025 HK1', 7.00, 7.50, 7.30, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220142', 'EC204', 1, '2024 - 2025 HK1', 7.50, 8.00, 7.80, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220189', 'EC204', 1, '2024 - 2025 HK1', 8.00, 8.00, 8.00, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220189', 'KT102', 1, '2024 - 2025 HK1', 8.00, 8.00, 8.00, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220189', 'CS101', 1, '2024 - 2025 HK1', 7.50, 7.50, 7.50, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220189', 'IT301', 1, '2024 - 2025 HK1', 7.50, 8.00, 7.80, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220189', 'CS403', 1, '2024 - 2025 HK1', 7.50, 8.00, 7.80, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20190078', 'CS101', 1, '2024 - 2025 HK1', 5.50, 6.00, 5.80, 'C', 'Trung bình', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20190078', 'CS403', 1, '2024 - 2025 HK1', 5.50, 6.00, 5.80, 'C', 'Trung bình', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20190078', 'EC204', 1, '2024 - 2025 HK1', 6.00, 6.00, 6.00, 'C', 'Trung bình', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20190078', 'KT101', 1, '2024 - 2025 HK1', 5.50, 6.00, 5.80, 'C', 'Trung bình', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210004', 'KT102', 1, '2024 - 2025 HK1', 6.50, 7.00, 6.80, 'C+', 'Trung bình Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210004', 'CTH574T', 1, '2024 - 2025 HK1', 6.00, 6.50, 6.30, 'C', 'Trung bình', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210001', 'CS202', 2, '2024 - 2025 HK2', 8.50, 8.50, 8.50, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210001', 'CS404', 2, '2024 - 2025 HK2', 8.00, 8.50, 8.30, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210001', 'IT302', 2, '2024 - 2025 HK2', 8.50, 9.00, 8.80, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210001', 'QT202', 2, '2024 - 2025 HK2', 8.00, 8.50, 8.30, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210001', 'EC205', 2, '2024 - 2025 HK2', 8.50, 8.00, 8.20, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210002', 'CS201', 2, '2024 - 2025 HK2', 7.00, 7.00, 7.00, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210002', 'EC205', 2, '2024 - 2025 HK2', 7.50, 7.00, 7.20, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210002', 'KT201', 2, '2024 - 2025 HK2', 7.00, 7.50, 7.30, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210002', 'QT202', 2, '2024 - 2025 HK2', 7.00, 7.00, 7.00, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210002', 'CS404', 2, '2024 - 2025 HK2', 7.00, 7.00, 7.00, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210003', 'ME202', 2, '2024 - 2025 HK2', 6.50, 7.00, 6.80, 'C+', 'Trung bình Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210003', 'CS201', 2, '2024 - 2025 HK2', 6.50, 6.50, 6.50, 'C+', 'Trung bình Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210003', 'CS404', 2, '2024 - 2025 HK2', 6.00, 6.50, 6.30, 'C', 'Trung bình', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210003', 'QT202', 2, '2024 - 2025 HK2', 6.50, 6.50, 6.50, 'C+', 'Trung bình Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210003', 'IT302', 2, '2024 - 2025 HK2', 6.50, 6.50, 6.50, 'C+', 'Trung bình Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210011', 'EC205', 2, '2024 - 2025 HK2', 8.50, 9.00, 8.80, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210011', 'KT201', 2, '2024 - 2025 HK2', 8.50, 8.50, 8.50, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210011', 'CS202', 2, '2024 - 2025 HK2', 8.50, 8.50, 8.50, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210011', 'QT202', 2, '2024 - 2025 HK2', 8.00, 8.50, 8.30, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210011', 'CS404', 2, '2024 - 2025 HK2', 8.00, 8.50, 8.30, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210017', 'EC205', 2, '2024 - 2025 HK2', 9.00, 9.50, 9.30, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210017', 'KT201', 2, '2024 - 2025 HK2', 9.00, 9.00, 9.00, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210017', 'CS202', 2, '2024 - 2025 HK2', 9.00, 9.00, 9.00, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210017', 'CS404', 2, '2024 - 2025 HK2', 8.50, 9.00, 8.80, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210017', 'IT302', 2, '2024 - 2025 HK2', 9.00, 9.00, 9.00, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210025', 'CS202', 2, '2024 - 2025 HK2', 9.50, 10.00, 9.80, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210025', 'CS404', 2, '2024 - 2025 HK2', 9.50, 9.50, 9.50, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210025', 'IT302', 2, '2024 - 2025 HK2', 9.50, 9.50, 9.50, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210025', 'QT202', 2, '2024 - 2025 HK2', 9.00, 9.50, 9.30, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210025', 'EC205', 2, '2024 - 2025 HK2', 9.00, 9.50, 9.30, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210038', 'CS201', 2, '2024 - 2025 HK2', 9.00, 9.00, 9.00, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210038', 'ME202', 2, '2024 - 2025 HK2', 9.00, 9.00, 9.00, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210038', 'CS404', 2, '2024 - 2025 HK2', 8.50, 9.00, 8.80, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210038', 'IT302', 2, '2024 - 2025 HK2', 8.50, 9.00, 8.80, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210038', 'EC205', 2, '2024 - 2025 HK2', 9.00, 9.00, 9.00, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210042', 'CS202', 2, '2024 - 2025 HK2', 8.50, 9.00, 8.80, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210042', 'CS404', 2, '2024 - 2025 HK2', 8.50, 8.50, 8.50, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210042', 'IT302', 2, '2024 - 2025 HK2', 8.50, 9.00, 8.80, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210042', 'QT202', 2, '2024 - 2025 HK2', 8.50, 8.50, 8.50, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20210042', 'KT201', 2, '2024 - 2025 HK2', 8.50, 8.50, 8.50, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220105', 'CS202', 2, '2024 - 2025 HK2', 8.50, 8.50, 8.50, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220105', 'CS404', 2, '2024 - 2025 HK2', 8.50, 8.50, 8.50, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220105', 'IT302', 2, '2024 - 2025 HK2', 8.50, 8.50, 8.50, 'A', 'Giỏi', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220105', 'QT202', 2, '2024 - 2025 HK2', 8.00, 8.50, 8.30, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220105', 'EC205', 2, '2024 - 2025 HK2', 8.00, 8.00, 8.00, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220118', 'CS201', 2, '2024 - 2025 HK2', 8.00, 8.00, 8.00, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220118', 'CS404', 2, '2024 - 2025 HK2', 8.00, 8.50, 8.30, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220118', 'IT302', 2, '2024 - 2025 HK2', 8.00, 8.00, 8.00, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220118', 'ME202', 2, '2024 - 2025 HK2', 8.00, 8.00, 8.00, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220118', 'EC205', 2, '2024 - 2025 HK2', 7.50, 8.00, 7.80, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220142', 'ME202', 2, '2024 - 2025 HK2', 7.50, 8.00, 7.80, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220142', 'CS201', 2, '2024 - 2025 HK2', 7.50, 7.50, 7.50, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220142', 'KT201', 2, '2024 - 2025 HK2', 7.00, 7.50, 7.30, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220142', 'CS404', 2, '2024 - 2025 HK2', 7.00, 7.50, 7.30, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220142', 'QT202', 2, '2024 - 2025 HK2', 7.00, 7.50, 7.30, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220189', 'EC205', 2, '2024 - 2025 HK2', 8.00, 8.00, 8.00, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220189', 'KT201', 2, '2024 - 2025 HK2', 8.00, 8.00, 8.00, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220189', 'CS202', 2, '2024 - 2025 HK2', 8.00, 8.00, 8.00, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220189', 'IT302', 2, '2024 - 2025 HK2', 7.50, 8.00, 7.80, 'B', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20220189', 'QT202', 2, '2024 - 2025 HK2', 8.00, 8.00, 8.00, 'B+', 'Khá', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20180056', 'QT201', 4, '2023 - 2024 HK2', 9.00, 9.50, 9.30, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20180056', 'QT202', 4, '2023 - 2024 HK2', 9.00, 9.50, 9.30, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20180056', 'EC205', 4, '2023 - 2024 HK2', 9.00, 9.50, 9.30, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20180056', 'KT201', 4, '2023 - 2024 HK2', 9.00, 9.50, 9.30, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP),
    ('SV20180056', 'KT101', 4, '2023 - 2024 HK2', 9.00, 9.50, 9.30, 'A+', 'Xuất sắc', 'SAVED', CURRENT_TIMESTAMP)
ON CONFLICT (id_sinhvien, ma_hp, id_hk) DO UPDATE SET
    diem_qt = EXCLUDED.diem_qt,
    diem_thi = EXCLUDED.diem_thi,
    diem_tong_ket = EXCLUDED.diem_tong_ket,
    diem_chu = EXCLUDED.diem_chu,
    xep_loai = EXCLUDED.xep_loai,
    trang_thai = EXCLUDED.trang_thai,
    updated_at = EXCLUDED.updated_at;

-- 9. Tuition Contracts (hd_hoc_phi)
-- Synchronized Financial Logic:
--   - tuition_amount = registered_credits * 2,000,000 VND / credit
--   - scholarship_deduction: GPA >= 3.8 (20%), GPA 3.6-3.79 (10%)
--   - amount_due = tuition_amount - scholarship_deduction - paid_amount
DELETE FROM hd_hoc_phi;
INSERT INTO hd_hoc_phi (ma_hd, id_sinh_vien, id_hk, semester, so_tien_hoc_phi, mien_giam_hoc_bong, so_tien_da_dong, so_tien_con_no, trang_thai_thanh_toan, ngay_lap, updated_at)
VALUES
    ('HDHP-241-20210001', 'SV20210001', 1, '2024 - 2025 HK1', 30000000, 3000000, 27000000, 0, 'PAID', '2024-09-05 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-241-20210002', 'SV20210002', 1, '2024 - 2025 HK1', 28000000, 0, 15000000, 13000000, 'PARTIAL', '2024-09-05 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-241-20210003', 'SV20210003', 1, '2024 - 2025 HK1', 26000000, 2000000, 0, 24000000, 'PENDING', '2024-09-05 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-241-20210011', 'SV20210011', 1, '2024 - 2025 HK1', 30000000, 3000000, 27000000, 0, 'PAID', '2024-09-05 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-241-20210017', 'SV20210017', 1, '2024 - 2025 HK1', 30000000, 6000000, 24000000, 0, 'PAID', '2024-09-05 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-241-20210025', 'SV20210025', 1, '2024 - 2025 HK1', 30000000, 6000000, 24000000, 0, 'PAID', '2024-09-05 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-241-20210038', 'SV20210038', 1, '2024 - 2025 HK1', 30000000, 6000000, 24000000, 0, 'PAID', '2024-09-05 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-241-20210042', 'SV20210042', 1, '2024 - 2025 HK1', 30000000, 3000000, 27000000, 0, 'PAID', '2024-09-05 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-241-20220105', 'SV20220105', 1, '2024 - 2025 HK1', 30000000, 3000000, 27000000, 0, 'PAID', '2024-09-05 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-241-20220118', 'SV20220118', 1, '2024 - 2025 HK1', 28000000, 2800000, 25200000, 0, 'PAID', '2024-09-05 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-241-20220142', 'SV20220142', 1, '2024 - 2025 HK1', 26000000, 0, 13000000, 13000000, 'PARTIAL', '2024-09-05 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-241-20220189', 'SV20220189', 1, '2024 - 2025 HK1', 28000000, 0, 10000000, 18000000, 'PARTIAL', '2024-09-05 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-241-20190078', 'SV20190078', 1, '2024 - 2025 HK1', 20000000, 0, 0, 20000000, 'OVERDUE', '2024-09-05 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-241-20210004', 'SV20210004', 1, '2024 - 2025 HK1', 12000000, 0, 0, 12000000, 'OVERDUE', '2024-09-05 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-242-20210001', 'SV20210001', 2, '2024 - 2025 HK2', 30000000, 3000000, 13500000, 13500000, 'PARTIAL', '2025-01-15 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-242-20210002', 'SV20210002', 2, '2024 - 2025 HK2', 28000000, 0, 0, 28000000, 'PENDING', '2025-01-15 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-242-20210003', 'SV20210003', 2, '2024 - 2025 HK2', 28000000, 2000000, 0, 26000000, 'PENDING', '2025-01-15 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-242-20210011', 'SV20210011', 2, '2024 - 2025 HK2', 30000000, 3000000, 27000000, 0, 'PAID', '2025-01-15 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-242-20210017', 'SV20210017', 2, '2024 - 2025 HK2', 30000000, 6000000, 24000000, 0, 'PAID', '2025-01-15 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-242-20210025', 'SV20210025', 2, '2024 - 2025 HK2', 30000000, 6000000, 24000000, 0, 'PAID', '2025-01-15 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-242-20210038', 'SV20210038', 2, '2024 - 2025 HK2', 28000000, 5600000, 22400000, 0, 'PAID', '2025-01-15 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-242-20210042', 'SV20210042', 2, '2024 - 2025 HK2', 30000000, 3000000, 0, 27000000, 'PENDING', '2025-01-15 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-242-20220105', 'SV20220105', 2, '2024 - 2025 HK2', 30000000, 3000000, 27000000, 0, 'PAID', '2025-01-15 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-242-20220118', 'SV20220118', 2, '2024 - 2025 HK2', 28000000, 2800000, 12600000, 12600000, 'PARTIAL', '2025-01-15 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-242-20220142', 'SV20220142', 2, '2024 - 2025 HK2', 28000000, 0, 0, 28000000, 'PENDING', '2025-01-15 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-242-20220189', 'SV20220189', 2, '2024 - 2025 HK2', 30000000, 0, 15000000, 15000000, 'PARTIAL', '2025-01-15 08:30:00+07', CURRENT_TIMESTAMP),
    ('HDHP-232-20180056', 'SV20180056', 4, '2023 - 2024 HK2', 28000000, 3000000, 25000000, 0, 'PAID', '2024-01-15 08:30:00+07', CURRENT_TIMESTAMP)
ON CONFLICT (id_sinh_vien, id_hk) DO UPDATE SET
    so_tien_hoc_phi = EXCLUDED.so_tien_hoc_phi,
    mien_giam_hoc_bong = EXCLUDED.mien_giam_hoc_bong,
    so_tien_da_dong = EXCLUDED.so_tien_da_dong,
    so_tien_con_no = EXCLUDED.so_tien_con_no,
    trang_thai_thanh_toan = EXCLUDED.trang_thai_thanh_toan,
    updated_at = EXCLUDED.updated_at;

-- 10. Authentication and Admin Accounts (admin)
INSERT INTO admin (username, password, ho_ten, vai_tro)
VALUES
    ('admin', 'admin123', 'Quản trị viên Hệ thống', 'ADMIN'),
    ('gv01',  '123456',   'TS. Nguyễn Văn An',      'LECTURER')
ON CONFLICT (username) DO UPDATE SET
    password = EXCLUDED.password,
    ho_ten = EXCLUDED.ho_ten,
    vai_tro = EXCLUDED.vai_tro;
