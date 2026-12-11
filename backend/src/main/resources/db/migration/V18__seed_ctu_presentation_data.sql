-- =============================================================================
-- V18: CTU presentation seed (from CTU_SEED_DATA.md)
-- Idempotent upserts. Skips attributes not in schema (English name, portal, role,
-- cohort). Avoids overwriting existing ma_hoc_phan with different meanings
-- (KT101/KT102/KT201). New faculties use id_khoa 8+ so CK/KTO/DDT/... stay intact.
-- Prefer filling sparse semesters; add ~20 offerings for current (2026-2027 HK2)
-- and previous (2026-2027 HK1) with REGISTRATION / STARTED / COMPLETED.
-- Status values follow app rules (not OPEN_REGISTRATION/STUDYING/FINISHED).
-- Tuition: 2,000,000 VND/credit. Weights: 40/60. Min enroll for STARTED past grace: 5.
-- =============================================================================

-- 1) Departments
INSERT INTO khoa (id_khoa, ma_khoa, ten_khoa, truong_khoa, node_co_so) VALUES
    (1, 'CNTT', 'Công nghệ Thông tin và Truyền thông', 'TS. Nguyễn Hữu Hòa', 1),
    (2, 'KT', 'Kinh tế', 'PGS.TS. Lê Khương Ninh', 2),
    (8, 'BK', 'Bách khoa', 'TS. Nguyễn Văn Cương', 3),
    (9, 'NN', 'Nông nghiệp', 'PGS.TS. Lê Văn Vàng', 4),
    (10, 'TS', 'Thủy sản', 'GS.TS. Vũ Ngọc Út', 1),
    (11, 'SP', 'Sư phạm', 'PGS.TS. Huỳnh Anh Huy', 2),
    (12, 'KHTN', 'Khoa học Tự nhiên', 'PGS.TS. Ngô Thanh Phong', 3),
    (13, 'KL', 'Khoa Luật', 'PGS.TS. Phan Trung Hiền', 4),
    (14, 'FL', 'Khoa Ngoại ngữ', 'PGS.TS. Trịnh Quốc Lập', 2),
    (15, 'MT', 'Khoa Môi trường và Tài nguyên Thiên nhiên', 'GS.TS. Nguyễn Văn Công', 3)
ON CONFLICT (id_khoa) DO UPDATE SET
    ma_khoa = EXCLUDED.ma_khoa,
    ten_khoa = EXCLUDED.ten_khoa,
    truong_khoa = EXCLUDED.truong_khoa,
    node_co_so = EXCLUDED.node_co_so;

-- 2) Teachers
INSERT INTO giang_vien (ho_ten, email, so_dien_thoai, hoc_vi, id_khoa)
SELECT v.ho_ten, v.email, NULL, v.hoc_vi, k.id_khoa
FROM (VALUES
    ('TS. Nguyễn Hữu Hòa', 'Tiến sĩ', 'CNTT', NULL),
    ('PGS.TS. Nguyễn Thái Nghe', 'Phó Giáo sư, Tiến sĩ', 'CNTT', NULL),
    ('TS. Ngô Bá Hùng', 'Tiến sĩ', 'CNTT', NULL),
    ('PGS.TS. Đỗ Thanh Nghị', 'Phó Giáo sư, Tiến sĩ', 'CNTT', NULL),
    ('PGS.TS. Trần Công Án', 'Phó Giáo sư, Tiến sĩ', 'CNTT', NULL),
    ('TS. Phan Thượng Cang', 'Tiến sĩ', 'CNTT', NULL),
    ('TS. Trần Thị Tố Quyên', 'Tiến sĩ', 'CNTT', NULL),
    ('TS. Lâm Chí Nguyện', 'Tiến sĩ', 'CNTT', NULL),
    ('TS. Lâm Nhựt Khang', 'Tiến sĩ', 'CNTT', NULL),
    ('TS. Thái Minh Tuấn', 'Tiến sĩ', 'CNTT', NULL),
    ('TS. Phạm Thị Ngọc Diễm', 'Tiến sĩ', 'CNTT', NULL),
    ('PGS.TS. Lê Khương Ninh', 'Phó Giáo sư, Tiến sĩ', 'KT', NULL),
    ('TS. Nguyễn Văn Cương', 'Tiến sĩ', 'BK', NULL),
    ('PGS.TS. Lê Văn Vàng', 'Phó Giáo sư, Tiến sĩ', 'NN', NULL),
    ('GS.TS. Vũ Ngọc Út', 'Giáo sư, Tiến sĩ', 'TS', NULL),
    ('PGS.TS. Huỳnh Anh Huy', 'Phó Giáo sư, Tiến sĩ', 'SP', NULL),
    ('PGS.TS. Ngô Thanh Phong', 'Phó Giáo sư, Tiến sĩ', 'KHTN', NULL),
    ('PGS.TS. Phan Trung Hiền', 'Phó Giáo sư, Tiến sĩ', 'KL', NULL),
    ('PGS.TS. Trịnh Quốc Lập', 'Phó Giáo sư, Tiến sĩ', 'FL', NULL),
    ('GS.TS. Nguyễn Văn Công', 'Giáo sư, Tiến sĩ', 'MT', 'nvcong@ctu.edu.vn')
) AS v(ho_ten, hoc_vi, ma_khoa, email)
JOIN khoa k ON k.ma_khoa = v.ma_khoa
ON CONFLICT (ho_ten) DO UPDATE SET
    email = COALESCE(EXCLUDED.email, giang_vien.email),
    hoc_vi = COALESCE(EXCLUDED.hoc_vi, giang_vien.hoc_vi),
    id_khoa = COALESCE(EXCLUDED.id_khoa, giang_vien.id_khoa);

INSERT INTO giang_vien (ho_ten) VALUES ('Chưa phân công') ON CONFLICT (ho_ten) DO NOTHING;

-- 3) Course catalog (skip conflicting codes)
INSERT INTO hoc_phan (ma_hoc_phan, ten_hoc_phan, so_tin_chi, id_khoa, hoc_ky, ten_giang_vien, so_luong_dang_ky)
SELECT v.ma_hoc_phan, v.ten_hoc_phan, v.so_tin_chi, k.id_khoa, v.hoc_ky, v.ten_giang_vien, 0
FROM (VALUES
    ('CT101', 'Lập trình căn bản A', 4, 'CNTT', '2024 - 2025 HK1', 'TS. Thái Minh Tuấn'),
    ('CT112', 'Mạng máy tính', 3, 'CNTT', '2024 - 2025 HK1', 'TS. Ngô Bá Hùng'),
    ('CT175', 'Lý thuyết đồ thị', 3, 'CNTT', '2024 - 2025 HK1', 'TS. Lâm Nhựt Khang'),
    ('CT176', 'Lập trình hướng đối tượng', 3, 'CNTT', '2024 - 2025 HK1', 'PGS.TS. Trần Công Án'),
    ('CT177', 'Cấu trúc dữ liệu', 3, 'CNTT', '2024 - 2025 HK1', 'TS. Nguyễn Hữu Hòa'),
    ('CT178', 'Nguyên lý hệ điều hành', 3, 'CNTT', '2024 - 2025 HK2', 'TS. Lâm Chí Nguyện'),
    ('CT179', 'Quản trị hệ thống', 3, 'CNTT', '2024 - 2025 HK2', 'TS. Trần Thị Tố Quyên'),
    ('CT180', 'Cơ sở dữ liệu', 3, 'CNTT', '2024 - 2025 HK2', 'PGS.TS. Nguyễn Thái Nghe'),
    ('CT188', 'Nhập môn lập trình Web', 3, 'CNTT', '2024 - 2025 HK2', 'TS. Thái Minh Tuấn'),
    ('CT190', 'Nhập môn Trí tuệ nhân tạo', 2, 'CNTT', '2024 - 2025 HK2', 'PGS.TS. Đỗ Thanh Nghị'),
    ('CT241', 'Phân tích yêu cầu phần mềm', 3, 'CNTT', '2025 - 2026 HK1', 'TS. Lâm Nhựt Khang'),
    ('CT242', 'Kiến trúc và Thiết kế phần mềm', 3, 'CNTT', '2025 - 2026 HK1', 'PGS.TS. Trần Công Án'),
    ('CT294', 'Máy học ứng dụng', 3, 'CNTT', '2025 - 2026 HK1', 'PGS.TS. Đỗ Thanh Nghị'),
    ('CT296', 'Phân tích và thiết kế hệ thống', 3, 'CNTT', '2025 - 2026 HK1', 'PGS.TS. Nguyễn Thái Nghe'),
    ('CT299', 'Phát triển hệ thống web', 3, 'CNTT', '2025 - 2026 HK1', 'TS. Nguyễn Hữu Hòa'),
    ('CT300', 'Phát triển phần mềm', 3, 'CNTT', '2025 - 2026 HK1', 'TS. Phan Thượng Cang'),
    ('CT467', 'Quản trị dữ liệu', 3, 'CNTT', '2025 - 2026 HK1', 'TS. Phan Thượng Cang'),
    ('CTH574T', 'Cơ sở dữ liệu nâng cao', 3, 'CNTT', '2025 - 2026 HK1', 'TS. Phạm Thị Ngọc Diễm'),
    ('KT103', 'Quản trị học', 3, 'KT', '2024 - 2025 HK1', 'PGS.TS. Lê Khương Ninh'),
    ('KT104', 'Marketing căn bản', 3, 'KT', '2024 - 2025 HK1', 'PGS.TS. Lê Khương Ninh'),
    ('KT105', 'Toán kinh tế 1', 3, 'KT', '2024 - 2025 HK2', 'PGS.TS. Lê Khương Ninh'),
    ('KT106', 'Nguyên lý kế toán', 3, 'KT', '2024 - 2025 HK2', 'PGS.TS. Lê Khương Ninh'),
    ('KT111', 'Tài chính - Tiền tệ', 3, 'KT', '2024 - 2025 HK2', 'PGS.TS. Lê Khương Ninh'),
    ('KT119', 'Phương pháp tư duy và kỹ năng giải quyết vấn đề', 2, 'KT', '2024 - 2025 HK2', 'PGS.TS. Lê Khương Ninh'),
    ('KT205', 'Quy hoạch tuyến tính', 3, 'KT', '2025 - 2026 HK1', 'PGS.TS. Lê Khương Ninh'),
    ('KT310', 'Phân tích chính sách kinh tế', 3, 'KT', '2025 - 2026 HK1', 'PGS.TS. Lê Khương Ninh'),
    ('CN128', 'Kỹ thuật điện', 2, 'BK', '2024 - 2025 HK1', 'TS. Nguyễn Văn Cương'),
    ('CN129', 'Kỹ thuật điện tử - CN', 2, 'BK', '2024 - 2025 HK1', 'TS. Nguyễn Văn Cương'),
    ('CN132', 'Hình họa và vẽ kỹ thuật - CK', 3, 'BK', '2024 - 2025 HK1', 'TS. Nguyễn Văn Cương'),
    ('CN136', 'Cơ lý thuyết - CK', 3, 'BK', '2024 - 2025 HK2', 'TS. Nguyễn Văn Cương'),
    ('CN137', 'Sức bền vật liệu - CK', 3, 'BK', '2024 - 2025 HK2', 'TS. Nguyễn Văn Cương'),
    ('CN138', 'Dung sai và kỹ thuật đo', 2, 'BK', '2024 - 2025 HK2', 'TS. Nguyễn Văn Cương'),
    ('CN145', 'Cơ sở thiết kế máy', 3, 'BK', '2025 - 2026 HK1', 'TS. Nguyễn Văn Cương'),
    ('KC114', 'Đồ họa kỹ thuật trên máy tính', 2, 'BK', '2025 - 2026 HK1', 'TS. Nguyễn Văn Cương'),
    ('NN111', 'Phương pháp nghiên cứu khoa học - Nông nghiệp', 2, 'NN', '2024 - 2025 HK1', 'PGS.TS. Lê Văn Vàng'),
    ('NN122', 'Sinh hóa', 2, 'NN', '2024 - 2025 HK1', 'PGS.TS. Lê Văn Vàng'),
    ('NN124', 'Thực hành Sinh hóa', 1, 'NN', '2024 - 2025 HK1', 'PGS.TS. Lê Văn Vàng'),
    ('NN126', 'Di truyền học đại cương', 2, 'NN', '2024 - 2025 HK2', 'PGS.TS. Lê Văn Vàng'),
    ('NN127', 'Thực hành Di truyền học đại cương', 1, 'NN', '2024 - 2025 HK2', 'PGS.TS. Lê Văn Vàng'),
    ('NN128', 'Sinh lý thực vật A', 3, 'NN', '2025 - 2026 HK1', 'PGS.TS. Lê Văn Vàng'),
    ('TS100', 'Sinh hóa - TS', 3, 'TS', '2024 - 2025 HK1', 'GS.TS. Vũ Ngọc Út'),
    ('TS106', 'Sinh lý động vật thủy sản A', 3, 'TS', '2024 - 2025 HK1', 'GS.TS. Vũ Ngọc Út'),
    ('TS107', 'Dinh dưỡng và thức ăn thủy sản A', 3, 'TS', '2024 - 2025 HK1', 'GS.TS. Vũ Ngọc Út'),
    ('TS111', 'Phương pháp nghiên cứu sinh học cá', 2, 'TS', '2024 - 2025 HK2', 'GS.TS. Vũ Ngọc Út'),
    ('TS128', 'Hóa học thực phẩm thủy sản', 3, 'TS', '2024 - 2025 HK2', 'GS.TS. Vũ Ngọc Út'),
    ('TS155', 'Phương pháp thí nghiệm và viết báo cáo - TS', 3, 'TS', '2024 - 2025 HK2', 'GS.TS. Vũ Ngọc Út'),
    ('TS301', 'Kỹ thuật nuôi cá nước ngọt', 2, 'TS', '2025 - 2026 HK1', 'GS.TS. Vũ Ngọc Út'),
    ('TS302', 'Kỹ thuật sản xuất giống và nuôi giáp xác', 3, 'TS', '2025 - 2026 HK1', 'GS.TS. Vũ Ngọc Út'),
    ('TS305', 'Quản lý dịch bệnh thủy sản', 3, 'TS', '2025 - 2026 HK1', 'GS.TS. Vũ Ngọc Út'),
    ('SP078', 'Tâm lý học', 3, 'SP', '2024 - 2025 HK1', 'PGS.TS. Huỳnh Anh Huy'),
    ('SP079', 'Giáo dục học', 3, 'SP', '2024 - 2025 HK1', 'PGS.TS. Huỳnh Anh Huy'),
    ('SP101', 'Cơ sở logic và lý thuyết tập hợp', 2, 'SP', '2024 - 2025 HK2', 'PGS.TS. Huỳnh Anh Huy'),
    ('SP102', 'Đại số tuyến tính', 3, 'SP', '2025 - 2026 HK1', 'PGS.TS. Huỳnh Anh Huy'),
    ('TN009', 'Toán cao cấp C', 2, 'KHTN', '2024 - 2025 HK1', 'PGS.TS. Ngô Thanh Phong'),
    ('TN019', 'Hóa học đại cương', 3, 'KHTN', '2024 - 2025 HK1', 'PGS.TS. Ngô Thanh Phong'),
    ('TN020', 'Thực hành Hóa học đại cương', 1, 'KHTN', '2024 - 2025 HK1', 'PGS.TS. Ngô Thanh Phong'),
    ('TN033', 'Tin học căn bản', 1, 'KHTN', '2024 - 2025 HK2', 'PGS.TS. Ngô Thanh Phong'),
    ('TN034', 'Thực hành Tin học căn bản', 2, 'KHTN', '2024 - 2025 HK2', 'PGS.TS. Ngô Thanh Phong'),
    ('TN042', 'Sinh học đại cương', 2, 'KHTN', '2025 - 2026 HK1', 'PGS.TS. Ngô Thanh Phong'),
    ('TN043', 'Thực hành Sinh học đại cương', 1, 'KHTN', '2025 - 2026 HK1', 'PGS.TS. Ngô Thanh Phong'),
    ('KL001', 'Pháp luật đại cương', 2, 'KL', '2024 - 2025 HK1', 'PGS.TS. Phan Trung Hiền'),
    ('KL101', 'Lý luận Nhà nước và pháp luật 1', 2, 'KL', '2024 - 2025 HK1', 'PGS.TS. Phan Trung Hiền'),
    ('KL102', 'Lý luận Nhà nước và pháp luật 2', 2, 'KL', '2024 - 2025 HK1', 'PGS.TS. Phan Trung Hiền'),
    ('KL118', 'Luật Hình sự phần chung', 2, 'KL', '2024 - 2025 HK2', 'PGS.TS. Phan Trung Hiền'),
    ('KL123', 'Luật Lao động', 3, 'KL', '2024 - 2025 HK2', 'PGS.TS. Phan Trung Hiền'),
    ('KL131', 'Pháp luật thương mại 1', 2, 'KL', '2024 - 2025 HK2', 'PGS.TS. Phan Trung Hiền'),
    ('KL227', 'Pháp luật tố tụng dân sự', 3, 'KL', '2025 - 2026 HK1', 'PGS.TS. Phan Trung Hiền'),
    ('KL327', 'Luật Đất đai', 3, 'KL', '2025 - 2026 HK1', 'PGS.TS. Phan Trung Hiền'),
    ('XH023', 'Anh văn căn bản 1', 4, 'FL', '2024 - 2025 HK1', 'PGS.TS. Trịnh Quốc Lập'),
    ('XH024', 'Anh văn căn bản 2', 3, 'FL', '2024 - 2025 HK1', 'PGS.TS. Trịnh Quốc Lập'),
    ('XH025', 'Anh văn căn bản 3', 3, 'FL', '2024 - 2025 HK2', 'PGS.TS. Trịnh Quốc Lập'),
    ('FL205', 'Đọc - Viết B1', 3, 'FL', '2024 - 2025 HK2', 'PGS.TS. Trịnh Quốc Lập'),
    ('FL219', 'Nghe - Nói B1', 3, 'FL', '2024 - 2025 HK2', 'PGS.TS. Trịnh Quốc Lập'),
    ('FL206', 'Đọc - Viết B2.1', 3, 'FL', '2025 - 2026 HK1', 'PGS.TS. Trịnh Quốc Lập'),
    ('FL220', 'Nghe - Nói B2.1', 3, 'FL', '2025 - 2026 HK1', 'PGS.TS. Trịnh Quốc Lập'),
    ('MT105', 'Địa chất môi trường', 2, 'MT', '2024 - 2025 HK1', 'GS.TS. Nguyễn Văn Công'),
    ('MT150', 'Hóa môi trường ứng dụng', 3, 'MT', '2024 - 2025 HK2', 'GS.TS. Nguyễn Văn Công'),
    ('KT131', 'Kinh tế vi mô 1', 3, 'KT', '2024 - 2025 HK1', 'PGS.TS. Lê Khương Ninh'),
    ('KT132', 'Kinh tế vĩ mô 1', 3, 'KT', '2024 - 2025 HK1', 'PGS.TS. Lê Khương Ninh'),
    ('KT231', 'Quản trị dự án', 2, 'KT', '2025 - 2026 HK1', 'PGS.TS. Lê Khương Ninh')
) AS v(ma_hoc_phan, ten_hoc_phan, so_tin_chi, ma_khoa, hoc_ky, ten_giang_vien)
JOIN khoa k ON k.ma_khoa = v.ma_khoa
ON CONFLICT (ma_hoc_phan) DO UPDATE SET
    ten_hoc_phan = EXCLUDED.ten_hoc_phan,
    so_tin_chi = EXCLUDED.so_tin_chi,
    id_khoa = EXCLUDED.id_khoa,
    hoc_ky = EXCLUDED.hoc_ky,
    ten_giang_vien = EXCLUDED.ten_giang_vien
WHERE hoc_phan.ma_hoc_phan NOT IN ('KT101','KT102','KT201');

-- Guard: never rewrite conflicting legacy accounting codes if they already exist
-- (KT101/KT102/KT201 intentionally omitted from VALUES above)

-- 4) Offerings for seed semesters + sparse terms
-- Dates follow SemesterCalendar: AY Y-(Y+1) inside calendar year Y.
-- HK1: 15/01/Y-30/05/Y; HK2: 15/06/Y-15/12/Y. End may spill past semester end.

WITH seed_map AS (
  SELECT * FROM (VALUES
    -- ma_hoc_phan, teacher, target ma_hoc_ky, start, end, status, enroll_target
    ('CT101', 'TS. Thái Minh Tuấn', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('CT112', 'TS. Ngô Bá Hùng', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('CT175', 'TS. Lâm Nhựt Khang', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('CT176', 'PGS.TS. Trần Công Án', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('CT177', 'TS. Nguyễn Hữu Hòa', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('CT178', 'TS. Lâm Chí Nguyện', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('CT179', 'TS. Trần Thị Tố Quyên', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('CT180', 'PGS.TS. Nguyễn Thái Nghe', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('CT188', 'TS. Thái Minh Tuấn', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('CT190', 'PGS.TS. Đỗ Thanh Nghị', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('CT241', 'TS. Lâm Nhựt Khang', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('CT242', 'PGS.TS. Trần Công Án', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('CT294', 'PGS.TS. Đỗ Thanh Nghị', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('CT296', 'PGS.TS. Nguyễn Thái Nghe', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('CT299', 'TS. Nguyễn Hữu Hòa', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('CT300', 'TS. Phan Thượng Cang', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('CT467', 'TS. Phan Thượng Cang', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('CTH574T', 'TS. Phạm Thị Ngọc Diễm', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('KT103', 'PGS.TS. Lê Khương Ninh', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('KT104', 'PGS.TS. Lê Khương Ninh', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('KT105', 'PGS.TS. Lê Khương Ninh', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('KT106', 'PGS.TS. Lê Khương Ninh', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('KT111', 'PGS.TS. Lê Khương Ninh', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('KT119', 'PGS.TS. Lê Khương Ninh', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('KT205', 'PGS.TS. Lê Khương Ninh', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('KT310', 'PGS.TS. Lê Khương Ninh', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('CN128', 'TS. Nguyễn Văn Cương', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('CN129', 'TS. Nguyễn Văn Cương', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('CN132', 'TS. Nguyễn Văn Cương', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('CN136', 'TS. Nguyễn Văn Cương', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('CN137', 'TS. Nguyễn Văn Cương', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('CN138', 'TS. Nguyễn Văn Cương', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('CN145', 'TS. Nguyễn Văn Cương', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('KC114', 'TS. Nguyễn Văn Cương', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('NN111', 'PGS.TS. Lê Văn Vàng', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('NN122', 'PGS.TS. Lê Văn Vàng', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('NN124', 'PGS.TS. Lê Văn Vàng', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('NN126', 'PGS.TS. Lê Văn Vàng', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('NN127', 'PGS.TS. Lê Văn Vàng', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('NN128', 'PGS.TS. Lê Văn Vàng', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('TS100', 'GS.TS. Vũ Ngọc Út', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('TS106', 'GS.TS. Vũ Ngọc Út', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('TS107', 'GS.TS. Vũ Ngọc Út', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('TS111', 'GS.TS. Vũ Ngọc Út', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('TS128', 'GS.TS. Vũ Ngọc Út', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('TS155', 'GS.TS. Vũ Ngọc Út', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('TS301', 'GS.TS. Vũ Ngọc Út', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('TS302', 'GS.TS. Vũ Ngọc Út', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('TS305', 'GS.TS. Vũ Ngọc Út', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('SP078', 'PGS.TS. Huỳnh Anh Huy', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('SP079', 'PGS.TS. Huỳnh Anh Huy', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('SP101', 'PGS.TS. Huỳnh Anh Huy', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('SP102', 'PGS.TS. Huỳnh Anh Huy', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('TN009', 'PGS.TS. Ngô Thanh Phong', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('TN019', 'PGS.TS. Ngô Thanh Phong', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('TN020', 'PGS.TS. Ngô Thanh Phong', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('TN033', 'PGS.TS. Ngô Thanh Phong', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('TN034', 'PGS.TS. Ngô Thanh Phong', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('TN042', 'PGS.TS. Ngô Thanh Phong', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('TN043', 'PGS.TS. Ngô Thanh Phong', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('KL001', 'PGS.TS. Phan Trung Hiền', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('KL101', 'PGS.TS. Phan Trung Hiền', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('KL102', 'PGS.TS. Phan Trung Hiền', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('KL118', 'PGS.TS. Phan Trung Hiền', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('KL123', 'PGS.TS. Phan Trung Hiền', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('KL131', 'PGS.TS. Phan Trung Hiền', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('KL227', 'PGS.TS. Phan Trung Hiền', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('KL327', 'PGS.TS. Phan Trung Hiền', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('XH023', 'PGS.TS. Trịnh Quốc Lập', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('XH024', 'PGS.TS. Trịnh Quốc Lập', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('XH025', 'PGS.TS. Trịnh Quốc Lập', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('FL205', 'PGS.TS. Trịnh Quốc Lập', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('FL219', 'PGS.TS. Trịnh Quốc Lập', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('FL206', 'PGS.TS. Trịnh Quốc Lập', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('FL220', 'PGS.TS. Trịnh Quốc Lập', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('MT105', 'GS.TS. Nguyễn Văn Công', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('MT150', 'GS.TS. Nguyễn Văn Công', '2024 - 2025 HK2', DATE '2024-06-15', DATE '2024-12-15', 'COMPLETED', 6),
    ('KT131', 'PGS.TS. Lê Khương Ninh', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('KT132', 'PGS.TS. Lê Khương Ninh', '2024 - 2025 HK1', DATE '2024-01-15', DATE '2024-05-30', 'COMPLETED', 6),
    ('KT231', 'PGS.TS. Lê Khương Ninh', '2025 - 2026 HK1', DATE '2025-01-15', DATE '2025-05-30', 'COMPLETED', 6),
    ('CT241', 'TS. Lâm Nhựt Khang', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('CT242', 'PGS.TS. Trần Công Án', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('CT294', 'PGS.TS. Đỗ Thanh Nghị', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('CT296', 'PGS.TS. Nguyễn Thái Nghe', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('CT299', 'TS. Nguyễn Hữu Hòa', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('CT300', 'TS. Phan Thượng Cang', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('CT467', 'TS. Phan Thượng Cang', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('CTH574T', 'TS. Phạm Thị Ngọc Diễm', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('KT205', 'PGS.TS. Lê Khương Ninh', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('KT310', 'PGS.TS. Lê Khương Ninh', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('CN145', 'TS. Nguyễn Văn Cương', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('KC114', 'TS. Nguyễn Văn Cương', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('NN128', 'PGS.TS. Lê Văn Vàng', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('TS301', 'GS.TS. Vũ Ngọc Út', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('TS302', 'GS.TS. Vũ Ngọc Út', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('TS305', 'GS.TS. Vũ Ngọc Út', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('SP102', 'PGS.TS. Huỳnh Anh Huy', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('TN042', 'PGS.TS. Ngô Thanh Phong', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('TN043', 'PGS.TS. Ngô Thanh Phong', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('KL227', 'PGS.TS. Phan Trung Hiền', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('KL327', 'PGS.TS. Phan Trung Hiền', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('FL206', 'PGS.TS. Trịnh Quốc Lập', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('FL220', 'PGS.TS. Trịnh Quốc Lập', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('KT231', 'PGS.TS. Lê Khương Ninh', '2025 - 2026 HK2', DATE '2025-06-20', DATE '2025-12-10', 'COMPLETED', 6),
    ('CT101', 'TS. Thái Minh Tuấn', '2023 - 2024 HK1', DATE '2023-01-15', DATE '2023-05-30', 'COMPLETED', 6),
    ('CT112', 'TS. Ngô Bá Hùng', '2023 - 2024 HK1', DATE '2023-01-15', DATE '2023-05-30', 'COMPLETED', 6),
    ('KT131', 'PGS.TS. Lê Khương Ninh', '2023 - 2024 HK1', DATE '2023-01-15', DATE '2023-05-30', 'COMPLETED', 6),
    ('CN128', 'TS. Nguyễn Văn Cương', '2023 - 2024 HK1', DATE '2023-01-15', DATE '2023-05-30', 'COMPLETED', 6),
    ('NN111', 'PGS.TS. Lê Văn Vàng', '2023 - 2024 HK1', DATE '2023-01-15', DATE '2023-05-30', 'COMPLETED', 6),
    ('TS100', 'GS.TS. Vũ Ngọc Út', '2023 - 2024 HK1', DATE '2023-01-15', DATE '2023-05-30', 'COMPLETED', 6),
    ('SP078', 'PGS.TS. Huỳnh Anh Huy', '2023 - 2024 HK1', DATE '2023-01-15', DATE '2023-05-30', 'COMPLETED', 6),
    ('TN009', 'PGS.TS. Ngô Thanh Phong', '2023 - 2024 HK1', DATE '2023-01-15', DATE '2023-05-30', 'COMPLETED', 6),
    ('CT241', 'TS. Lâm Nhựt Khang', '2026 - 2027 HK1', DATE '2026-01-15', DATE '2026-05-30', 'COMPLETED', 8),
    ('CT242', 'PGS.TS. Trần Công Án', '2026 - 2027 HK1', DATE '2026-01-20', DATE '2026-05-28', 'COMPLETED', 8),
    ('CT294', 'PGS.TS. Đỗ Thanh Nghị', '2026 - 2027 HK1', DATE '2026-02-01', DATE '2026-05-20', 'COMPLETED', 8),
    ('CT296', 'PGS.TS. Nguyễn Thái Nghe', '2026 - 2027 HK1', DATE '2026-02-10', DATE '2026-05-30', 'COMPLETED', 8),
    ('CT299', 'TS. Nguyễn Hữu Hòa', '2026 - 2027 HK1', DATE '2026-01-15', DATE '2026-05-15', 'COMPLETED', 8),
    ('CT300', 'TS. Phan Thượng Cang', '2026 - 2027 HK1', DATE '2026-03-01', DATE '2026-05-25', 'COMPLETED', 8),
    ('CT467', 'TS. Phan Thượng Cang', '2026 - 2027 HK1', DATE '2026-01-18', DATE '2026-05-30', 'COMPLETED', 8),
    ('CTH574T', 'TS. Phạm Thị Ngọc Diễm', '2026 - 2027 HK1', DATE '2026-02-05', DATE '2026-05-22', 'COMPLETED', 8),
    ('KT205', 'PGS.TS. Lê Khương Ninh', '2026 - 2027 HK1', DATE '2026-01-15', DATE '2026-05-18', 'COMPLETED', 8),
    ('KT310', 'PGS.TS. Lê Khương Ninh', '2026 - 2027 HK1', DATE '2026-02-15', DATE '2026-05-30', 'COMPLETED', 8),
    ('CN145', 'TS. Nguyễn Văn Cương', '2026 - 2027 HK1', DATE '2026-01-22', DATE '2026-05-30', 'COMPLETED', 8),
    ('NN128', 'PGS.TS. Lê Văn Vàng', '2026 - 2027 HK1', DATE '2026-01-15', DATE '2026-05-10', 'COMPLETED', 8),
    ('CT178', 'TS. Lâm Chí Nguyện', '2026 - 2027 HK2', DATE '2026-06-15', DATE '2026-11-20', 'COMPLETED', 8),
    ('CT179', 'TS. Trần Thị Tố Quyên', '2026 - 2027 HK2', DATE '2026-06-20', DATE '2026-11-15', 'COMPLETED', 7),
    ('CT180', 'PGS.TS. Nguyễn Thái Nghe', '2026 - 2027 HK2', DATE '2026-06-15', DATE '2026-10-30', 'COMPLETED', 9),
    ('KT105', 'PGS.TS. Lê Khương Ninh', '2026 - 2027 HK2', DATE '2026-06-15', DATE '2026-11-01', 'COMPLETED', 6),
    ('CT188', 'TS. Thái Minh Tuấn', '2026 - 2027 HK2', DATE '2026-06-15', DATE '2027-01-10', 'STARTED', 8),
    ('CT190', 'PGS.TS. Đỗ Thanh Nghị', '2026 - 2027 HK2', DATE '2026-09-01', DATE '2027-01-15', 'STARTED', 7),
    ('CN136', 'TS. Nguyễn Văn Cương', '2026 - 2027 HK2', DATE '2026-06-20', DATE '2026-12-20', 'STARTED', 6),
    ('FL205', 'PGS.TS. Trịnh Quốc Lập', '2026 - 2027 HK2', DATE '2026-07-01', DATE '2026-12-28', 'STARTED', 6),
    ('TS128', 'GS.TS. Vũ Ngọc Út', '2026 - 2027 HK2', DATE '2026-06-15', DATE '2026-12-22', 'STARTED', 6),
    ('KL118', 'PGS.TS. Phan Trung Hiền', '2026 - 2027 HK2', DATE '2026-12-12', DATE '2027-01-20', 'REGISTRATION', 2),
    ('MT150', 'GS.TS. Nguyễn Văn Công', '2026 - 2027 HK2', DATE '2026-12-13', DATE '2027-01-25', 'REGISTRATION', 1),
    ('TN033', 'PGS.TS. Ngô Thanh Phong', '2026 - 2027 HK2', DATE '2026-12-14', DATE '2027-01-30', 'REGISTRATION', 0),
    ('SP101', 'PGS.TS. Huỳnh Anh Huy', '2026 - 2027 HK2', DATE '2026-12-12', DATE '2027-02-01', 'REGISTRATION', 3)
  ) AS t(ma_hoc_phan, giang_vien, ma_hoc_ky, ngay_bat_dau, ngay_ket_thuc, trang_thai, so_luong_dang_ky)
),
resolved AS (
  SELECT hk.id_hoc_ky, gv.id AS id_giang_vien, t.ma_hoc_phan, t.giang_vien,
         t.so_luong_dang_ky, t.ngay_bat_dau, t.ngay_ket_thuc, t.trang_thai
  FROM seed_map t
  JOIN hoc_ky hk ON hk.ma_hoc_ky = t.ma_hoc_ky
  JOIN hoc_phan hp ON hp.ma_hoc_phan = t.ma_hoc_phan
  JOIN giang_vien gv ON gv.ho_ten = t.giang_vien
)
INSERT INTO hoc_ky_hoc_phan (
  id_hoc_ky, id_giang_vien, ma_hoc_phan, giang_vien, so_luong_dang_ky, don_gia_tin_chi,
  ti_le_qt, ti_le_thi, ngay_bat_dau, ngay_ket_thuc, ngay_huy, trang_thai
)
SELECT id_hoc_ky, id_giang_vien, ma_hoc_phan, giang_vien, so_luong_dang_ky, 2000000,
       40, 60, ngay_bat_dau, ngay_ket_thuc, NULL, trang_thai
FROM resolved
ON CONFLICT (id_hoc_ky, id_giang_vien, ma_hoc_phan) DO UPDATE SET
  giang_vien = EXCLUDED.giang_vien,
  so_luong_dang_ky = GREATEST(hoc_ky_hoc_phan.so_luong_dang_ky, EXCLUDED.so_luong_dang_ky),
  don_gia_tin_chi = EXCLUDED.don_gia_tin_chi,
  ti_le_qt = EXCLUDED.ti_le_qt,
  ti_le_thi = EXCLUDED.ti_le_thi,
  ngay_bat_dau = EXCLUDED.ngay_bat_dau,
  ngay_ket_thuc = EXCLUDED.ngay_ket_thuc,
  trang_thai = EXCLUDED.trang_thai;

-- 5) Students
INSERT INTO sinh_vien (ma_sinh_vien, ho_ten, ngay_sinh, gioi_tinh, id_khoa, gpa, xu_huong_gpa, trang_thai, ngay_cap_nhat)
SELECT v.ma_sinh_vien, v.ho_ten, v.ngay_sinh::date, v.gioi_tinh, k.id_khoa, v.gpa, v.xu_huong_gpa, v.trang_thai, CURRENT_TIMESTAMP
FROM (VALUES
    ('B2110001', 'Nguyễn Hoàng Phúc', '2003-02-14', 'MALE', 'CNTT', 3.84, 0.08, 'GRADUATED'),
    ('B2203412', 'Trần Ngọc Thảo Vy', '2004-06-21', 'FEMALE', 'CNTT', 3.95, 0.14, 'ACTIVE'),
    ('B2305108', 'Lê Minh Khôi', '2005-09-03', 'MALE', 'CNTT', 3.42, 0.06, 'ACTIVE'),
    ('B2401125', 'Phạm Bảo Ngọc', '2006-04-17', 'FEMALE', 'CNTT', 3.61, 0.11, 'ACTIVE'),
    ('M2501001', 'Mai Thành Nhân', '2000-11-08', 'MALE', 'CNTT', 3.89, 0.18, 'ACTIVE'),
    ('B2104820', 'Võ Thị Mỹ Duyên', '2003-08-29', 'FEMALE', 'KT', 3.76, 0.05, 'GRADUATED'),
    ('B2206714', 'Huỳnh Tấn Phát', '2004-01-19', 'MALE', 'KT', 3.15, -0.04, 'ACTIVE'),
    ('B2308203', 'Đặng Thị Kim Ngân', '2005-05-12', 'FEMALE', 'KT', 3.58, 0.09, 'ACTIVE'),
    ('B2404509', 'Trương Quốc Thịnh', '2006-10-25', 'MALE', 'KT', 2.85, -0.08, 'ON_LEAVE'),
    ('B2107311', 'Phan Thanh Hải', '2003-03-07', 'MALE', 'BK', 3.51, 0.03, 'GRADUATED'),
    ('B2208904', 'Nguyễn Nhật Hào', '2004-07-15', 'MALE', 'BK', 3.28, 0.07, 'ACTIVE'),
    ('B2303917', 'Lý Thị Hồng Gấm', '2005-12-02', 'FEMALE', 'BK', 3.67, 0.12, 'ACTIVE'),
    ('B2407830', 'Bùi Trọng Nghĩa', '2006-08-11', 'MALE', 'BK', 2.45, -0.12, 'ACTIVE'),
    ('B2202156', 'Trần Hữu Tài', '2004-04-28', 'MALE', 'NN', 3.12, 0.02, 'ACTIVE'),
    ('B2306421', 'Ngô Thị Yến Nhi', '2005-01-30', 'FEMALE', 'NN', 3.49, 0.1, 'ACTIVE'),
    ('B2402908', 'Dương Minh Trí', '2006-06-09', 'MALE', 'NN', 2.94, -0.05, 'ACTIVE'),
    ('B2205301', 'Lâm Hoàng Anh', '2004-09-14', 'MALE', 'TS', 3.35, 0.06, 'ACTIVE'),
    ('B2301745', 'Cao Thị Thanh Trúc', '2005-03-22', 'FEMALE', 'TS', 3.74, 0.15, 'ACTIVE'),
    ('B2405612', 'Đinh Công Danh', '2006-11-18', 'MALE', 'TS', 2.68, -0.09, 'ON_LEAVE'),
    ('B2201488', 'Nguyễn Thị Cẩm Tú', '2004-02-05', 'FEMALE', 'SP', 3.81, 0.07, 'ACTIVE'),
    ('B2309102', 'Lê Quốc Việt', '2005-07-27', 'MALE', 'SP', 3.39, 0.04, 'ACTIVE'),
    ('B2403319', 'Võ Ngọc Minh Thư', '2006-05-03', 'FEMALE', 'SP', 3.55, 0.13, 'ACTIVE'),
    ('B2204099', 'Phạm Gia Huy', '2004-10-10', 'MALE', 'KHTN', 3.63, 0.08, 'ACTIVE'),
    ('B2307516', 'Trần Thảo Nguyên', '2005-08-19', 'FEMALE', 'KHTN', 3.21, -0.02, 'ACTIVE'),
    ('B2207823', 'Nguyễn Thị Hồng Nhung', '2004-12-24', 'FEMALE', 'KL', 3.47, 0.05, 'ACTIVE'),
    ('B2302840', 'Huỳnh Đức Mạnh', '2005-04-06', 'MALE', 'KL', 2.79, -0.07, 'ON_LEAVE'),
    ('B2209507', 'Đỗ Phương Uyên', '2004-03-16', 'FEMALE', 'FL', 3.91, 0.16, 'ACTIVE'),
    ('B2406114', 'Tô Minh Quân', '2006-09-28', 'MALE', 'FL', 3.3, 0.04, 'ACTIVE'),
    ('B2304680', 'Trương Thị Bích Ngọc', '2005-11-11', 'FEMALE', 'MT', 3.52, 0.09, 'ACTIVE'),
    ('B2408922', 'Nguyễn Tấn Lộc', '2006-01-23', 'MALE', 'MT', 3.08, 0.01, 'ACTIVE')
) AS v(ma_sinh_vien, ho_ten, ngay_sinh, gioi_tinh, ma_khoa, gpa, xu_huong_gpa, trang_thai)
JOIN khoa k ON k.ma_khoa = v.ma_khoa
ON CONFLICT (ma_sinh_vien) DO UPDATE SET
  ho_ten = EXCLUDED.ho_ten,
  ngay_sinh = EXCLUDED.ngay_sinh,
  gioi_tinh = EXCLUDED.gioi_tinh,
  id_khoa = EXCLUDED.id_khoa,
  gpa = EXCLUDED.gpa,
  xu_huong_gpa = EXCLUDED.xu_huong_gpa,
  trang_thai = EXCLUDED.trang_thai,
  ngay_cap_nhat = CURRENT_TIMESTAMP;

-- 6) Enroll ACTIVE CTU students into demo offerings (2026-2027) so counts >=5 stay valid
WITH active_sv AS (
  SELECT ma_sinh_vien, row_number() OVER (ORDER BY ma_sinh_vien) AS rn
  FROM sinh_vien
  WHERE trang_thai = 'ACTIVE' AND (ma_sinh_vien LIKE 'B%' OR ma_sinh_vien LIKE 'M%')
),
targets AS (
  SELECT h.id_hoc_ky, h.id_giang_vien, h.ma_hoc_phan, h.so_luong_dang_ky, hk.ma_hoc_ky,
         hp.so_tin_chi
  FROM hoc_ky_hoc_phan h
  JOIN hoc_ky hk ON hk.id_hoc_ky = h.id_hoc_ky
  JOIN hoc_phan hp ON hp.ma_hoc_phan = h.ma_hoc_phan
  WHERE hk.ma_hoc_ky IN ('2026 - 2027 HK1', '2026 - 2027 HK2')
    AND h.trang_thai IN ('STARTED', 'COMPLETED')
    AND h.so_luong_dang_ky >= 5
),
picked AS (
  SELECT t.*, a.ma_sinh_vien
  FROM targets t
  JOIN active_sv a ON a.rn <= LEAST(t.so_luong_dang_ky, 8)
)
INSERT INTO diem_so (
  ma_hoc_phan, ma_sinh_vien, id_hoc_ky, id_giang_vien, hoc_ky,
  diem_qua_trinh, diem_thi, diem_tong_ket, diem_chu, xep_loai,
  ti_le_qt, ti_le_thi, trang_thai, ngay_cap_nhat
)
SELECT p.ma_hoc_phan, p.ma_sinh_vien, p.id_hoc_ky, p.id_giang_vien, p.ma_hoc_ky,
       CASE WHEN p.ma_hoc_ky = '2026 - 2027 HK1' THEN 8.0 ELSE NULL END,
       CASE WHEN p.ma_hoc_ky = '2026 - 2027 HK1' THEN 7.5 ELSE NULL END,
       CASE WHEN p.ma_hoc_ky = '2026 - 2027 HK1' THEN 7.7 ELSE NULL END,
       CASE WHEN p.ma_hoc_ky = '2026 - 2027 HK1' THEN 'B' ELSE NULL END,
       CASE WHEN p.ma_hoc_ky = '2026 - 2027 HK1' THEN 'Khá' ELSE NULL END,
       40, 60,
       CASE WHEN p.ma_hoc_ky = '2026 - 2027 HK1' THEN 'SAVED' ELSE 'DRAFT' END,
       CURRENT_TIMESTAMP
FROM picked p
ON CONFLICT (ma_sinh_vien, ma_hoc_phan, id_hoc_ky) DO NOTHING;

-- 7) Sync hoc_ky_sinh_vien credit totals for enrolled students
INSERT INTO hoc_ky_sinh_vien (id_hoc_ky, ma_sinh_vien, so_tin_chi_dang_ky, gpa_hoc_ky, trang_thai)
SELECT d.id_hoc_ky, d.ma_sinh_vien,
       COALESCE(SUM(hp.so_tin_chi), 0)::int,
       0.00,
       'ACTIVE'
FROM diem_so d
JOIN hoc_phan hp ON hp.ma_hoc_phan = d.ma_hoc_phan
WHERE d.ma_sinh_vien ~ '^(B|M)[0-9]'
GROUP BY d.id_hoc_ky, d.ma_sinh_vien
ON CONFLICT (id_hoc_ky, ma_sinh_vien) DO UPDATE SET
  so_tin_chi_dang_ky = EXCLUDED.so_tin_chi_dang_ky;

-- 8) Demo tuition contracts for ACTIVE students in 2026-2027 HK2 (current)
INSERT INTO hop_dong_hoc_phi (
  ma_hop_dong, ma_sinh_vien, id_hoc_ky, hoc_ky,
  so_tien_hoc_phi, mien_giam_hoc_bong, so_tien_da_dong, so_tien_con_no,
  trang_thai_thanh_toan, han_nop, ngay_lap, ngay_cap_nhat
)
SELECT
  'HD-CTU-' || s.ma_sinh_vien || '-2026HK2',
  s.ma_sinh_vien,
  hk.id_hoc_ky,
  hk.ma_hoc_ky,
  12000000,
  0,
  CASE WHEN row_number() OVER (ORDER BY s.ma_sinh_vien) % 3 = 0 THEN 12000000
       WHEN row_number() OVER (ORDER BY s.ma_sinh_vien) % 3 = 1 THEN 6000000
       ELSE 0 END,
  CASE WHEN row_number() OVER (ORDER BY s.ma_sinh_vien) % 3 = 0 THEN 0
       WHEN row_number() OVER (ORDER BY s.ma_sinh_vien) % 3 = 1 THEN 6000000
       ELSE 12000000 END,
  CASE WHEN row_number() OVER (ORDER BY s.ma_sinh_vien) % 3 = 0 THEN 'PAID'
       WHEN row_number() OVER (ORDER BY s.ma_sinh_vien) % 3 = 1 THEN 'PARTIAL'
       ELSE 'PENDING' END,
  DATE '2026-12-15',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM sinh_vien s
JOIN hoc_ky hk ON hk.ma_hoc_ky = '2026 - 2027 HK2'
WHERE s.trang_thai = 'ACTIVE' AND s.ma_sinh_vien ~ '^(B|M)[0-9]'
ON CONFLICT (ma_sinh_vien, id_hoc_ky) DO NOTHING;

-- 9) Refresh enrollment counts from diem_so for CTU demo offerings
UPDATE hoc_ky_hoc_phan h
SET so_luong_dang_ky = sub.cnt
FROM (
  SELECT d.id_hoc_ky, d.id_giang_vien, d.ma_hoc_phan, COUNT(*)::int AS cnt
  FROM diem_so d
  JOIN hoc_ky hk ON hk.id_hoc_ky = d.id_hoc_ky
  WHERE hk.ma_hoc_ky IN ('2026 - 2027 HK1', '2026 - 2027 HK2')
  GROUP BY d.id_hoc_ky, d.id_giang_vien, d.ma_hoc_phan
) sub
WHERE h.id_hoc_ky = sub.id_hoc_ky
  AND h.id_giang_vien = sub.id_giang_vien
  AND h.ma_hoc_phan = sub.ma_hoc_phan;

-- 10) Normalize leftover past-term offerings still marked REGISTRATION
UPDATE hoc_ky_hoc_phan h
SET trang_thai = 'COMPLETED',
    ngay_bat_dau = COALESCE(h.ngay_bat_dau, DATE '2026-01-15'),
    ngay_ket_thuc = COALESCE(h.ngay_ket_thuc, DATE '2026-05-30')
FROM hoc_ky hk
WHERE h.id_hoc_ky = hk.id_hoc_ky
  AND hk.ma_hoc_ky = '2026 - 2027 HK1'
  AND h.trang_thai = 'REGISTRATION';

-- 11) Backfill SAVED grades for COMPLETED offerings missing score sheets.
-- Rules aligned with GradeService (weights, letter/rank thresholds).
-- Idempotent: only fills missing/unsaved rows; keeps existing SAVED scores.
DO $$
DECLARE
    off RECORD;
    sid TEXT;
    need INT;
    target INT;
    mw INT;
    fw INT;
    mid NUMERIC(4,2);
    fin NUMERIC(4,2);
    total NUMERIC(4,2);
    letter TEXT;
    rank TEXT;
    already INT;
    hash_src TEXT;
    hash_n NUMERIC;
BEGIN
    FOR off IN
        SELECT h.id_hoc_ky, h.id_giang_vien, h.ma_hoc_phan, h.so_luong_dang_ky,
               COALESCE(h.ti_le_qt, 40) AS ti_le_qt,
               COALESCE(h.ti_le_thi, 60) AS ti_le_thi,
               hk.ma_hoc_ky, hp.id_khoa
        FROM hoc_ky_hoc_phan h
        JOIN hoc_ky hk ON hk.id_hoc_ky = h.id_hoc_ky
        JOIN hoc_phan hp ON hp.ma_hoc_phan = h.ma_hoc_phan
        WHERE h.trang_thai = 'COMPLETED'
        ORDER BY h.id_hoc_ky, h.ma_hoc_phan
    LOOP
        mw := off.ti_le_qt;
        fw := off.ti_le_thi;
        target := LEAST(GREATEST(COALESCE(off.so_luong_dang_ky, 0), 5), 10);

        FOR sid IN
            SELECT d.ma_sinh_vien
            FROM diem_so d
            WHERE d.id_hoc_ky = off.id_hoc_ky
              AND d.id_giang_vien = off.id_giang_vien
              AND d.ma_hoc_phan = off.ma_hoc_phan
              AND (d.diem_tong_ket IS NULL OR d.trang_thai <> 'SAVED')
        LOOP
            hash_src := 'm|' || off.ma_hoc_ky || '|' || off.ma_hoc_phan || '|' || sid;
            hash_n := (('x' || substr(md5(hash_src), 1, 8))::bit(32)::int::bigint % 1000000)::numeric / 1000000.0;
            mid := round((5.5 + (9.4 - 5.5) * abs(hash_n))::numeric, 1);

            hash_src := 'f|' || off.ma_hoc_ky || '|' || off.ma_hoc_phan || '|' || sid;
            hash_n := (('x' || substr(md5(hash_src), 1, 8))::bit(32)::int::bigint % 1000000)::numeric / 1000000.0;
            fin := round((5.5 + (9.4 - 5.5) * abs(hash_n))::numeric, 1);

            total := round((mid * mw + fin * fw) / 100.0, 2);
            letter := CASE
                WHEN total >= 8.5 THEN 'A'
                WHEN total >= 7.8 THEN 'B+'
                WHEN total >= 7.0 THEN 'B'
                WHEN total >= 6.3 THEN 'C+'
                WHEN total >= 5.5 THEN 'C'
                WHEN total >= 4.0 THEN 'D'
                ELSE 'F'
            END;
            rank := CASE
                WHEN total >= 9.0 THEN 'Xuất sắc'
                WHEN total >= 8.0 THEN 'Giỏi'
                WHEN total >= 7.0 THEN 'Khá'
                WHEN total >= 6.3 THEN 'Trung bình Khá'
                WHEN total >= 5.0 THEN 'Trung bình'
                ELSE 'Yếu'
            END;

            UPDATE diem_so
            SET diem_qua_trinh = mid,
                diem_thi = fin,
                diem_tong_ket = total,
                diem_chu = letter,
                xep_loai = rank,
                ti_le_qt = mw,
                ti_le_thi = fw,
                trang_thai = 'SAVED',
                ngay_cap_nhat = CURRENT_TIMESTAMP
            WHERE id_hoc_ky = off.id_hoc_ky
              AND id_giang_vien = off.id_giang_vien
              AND ma_hoc_phan = off.ma_hoc_phan
              AND ma_sinh_vien = sid;
        END LOOP;

        SELECT COUNT(*) INTO already
        FROM diem_so d
        WHERE d.id_hoc_ky = off.id_hoc_ky
          AND d.id_giang_vien = off.id_giang_vien
          AND d.ma_hoc_phan = off.ma_hoc_phan;

        need := GREATEST(target - already, 0);

        FOR sid IN
            SELECT s.ma_sinh_vien
            FROM sinh_vien s
            WHERE s.trang_thai IN ('ACTIVE', 'GRADUATED')
              AND NOT EXISTS (
                    SELECT 1 FROM diem_so d
                    WHERE d.ma_sinh_vien = s.ma_sinh_vien
                      AND d.ma_hoc_phan = off.ma_hoc_phan
                      AND d.id_hoc_ky = off.id_hoc_ky
              )
            ORDER BY
              CASE WHEN s.id_khoa = off.id_khoa THEN 0 ELSE 1 END,
              s.ma_sinh_vien
            LIMIT need
        LOOP
            hash_src := 'm|' || off.ma_hoc_ky || '|' || off.ma_hoc_phan || '|' || sid;
            hash_n := (('x' || substr(md5(hash_src), 1, 8))::bit(32)::int::bigint % 1000000)::numeric / 1000000.0;
            mid := round((5.5 + (9.4 - 5.5) * abs(hash_n))::numeric, 1);

            hash_src := 'f|' || off.ma_hoc_ky || '|' || off.ma_hoc_phan || '|' || sid;
            hash_n := (('x' || substr(md5(hash_src), 1, 8))::bit(32)::int::bigint % 1000000)::numeric / 1000000.0;
            fin := round((5.5 + (9.4 - 5.5) * abs(hash_n))::numeric, 1);

            total := round((mid * mw + fin * fw) / 100.0, 2);
            letter := CASE
                WHEN total >= 8.5 THEN 'A'
                WHEN total >= 7.8 THEN 'B+'
                WHEN total >= 7.0 THEN 'B'
                WHEN total >= 6.3 THEN 'C+'
                WHEN total >= 5.5 THEN 'C'
                WHEN total >= 4.0 THEN 'D'
                ELSE 'F'
            END;
            rank := CASE
                WHEN total >= 9.0 THEN 'Xuất sắc'
                WHEN total >= 8.0 THEN 'Giỏi'
                WHEN total >= 7.0 THEN 'Khá'
                WHEN total >= 6.3 THEN 'Trung bình Khá'
                WHEN total >= 5.0 THEN 'Trung bình'
                ELSE 'Yếu'
            END;

            INSERT INTO diem_so (
                ma_sinh_vien, ma_hoc_phan, id_hoc_ky, id_giang_vien, hoc_ky,
                diem_qua_trinh, diem_thi, diem_tong_ket, diem_chu, xep_loai,
                ti_le_qt, ti_le_thi, trang_thai, ngay_cap_nhat
            ) VALUES (
                sid, off.ma_hoc_phan, off.id_hoc_ky, off.id_giang_vien, off.ma_hoc_ky,
                mid, fin, total, letter, rank,
                mw, fw, 'SAVED', CURRENT_TIMESTAMP
            )
            ON CONFLICT (ma_sinh_vien, ma_hoc_phan, id_hoc_ky) DO NOTHING;
        END LOOP;

        UPDATE hoc_ky_hoc_phan h
        SET so_luong_dang_ky = (
            SELECT COUNT(*) FROM diem_so d
            WHERE d.id_hoc_ky = h.id_hoc_ky
              AND d.id_giang_vien = h.id_giang_vien
              AND d.ma_hoc_phan = h.ma_hoc_phan
        )
        WHERE h.id_hoc_ky = off.id_hoc_ky
          AND h.id_giang_vien = off.id_giang_vien
          AND h.ma_hoc_phan = off.ma_hoc_phan;
    END LOOP;

    INSERT INTO hoc_ky_sinh_vien (id_hoc_ky, ma_sinh_vien, so_tin_chi_dang_ky, gpa_hoc_ky, trang_thai)
    SELECT d.id_hoc_ky, d.ma_sinh_vien,
           COALESCE(SUM(hp.so_tin_chi), 0)::int,
           0.00,
           'ACTIVE'
    FROM diem_so d
    JOIN hoc_phan hp ON hp.ma_hoc_phan = d.ma_hoc_phan
    JOIN hoc_ky_hoc_phan h
      ON h.id_hoc_ky = d.id_hoc_ky
     AND h.id_giang_vien = d.id_giang_vien
     AND h.ma_hoc_phan = d.ma_hoc_phan
    WHERE h.trang_thai = 'COMPLETED'
    GROUP BY d.id_hoc_ky, d.ma_sinh_vien
    ON CONFLICT (id_hoc_ky, ma_sinh_vien) DO UPDATE SET
      so_tin_chi_dang_ky = EXCLUDED.so_tin_chi_dang_ky;
END $$;

-- Done: CTU presentation seed applied.
