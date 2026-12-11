# Can Tho University (CTU) — Presentation Seed Dataset

> **Target System:** Distributed Academic & Student Management System (`CTH574T` — YugabyteDB + Redis Cluster)  
> **Schema Reference:** [`01_schema_yugabyte.sql`](../sql/01_schema_yugabyte.sql), [`V3__standardize_vietnamese_schema.sql`](../backend/src/main/resources/db/migration/V3__standardize_vietnamese_schema.sql), [`V12__add_teacher_table.sql`](../backend/src/main/resources/db/migration/V12__add_teacher_table.sql), [`V16__add_teacher_department.sql`](../backend/src/main/resources/db/migration/V16__add_teacher_department.sql)

---

## Data Provenance & Privacy Notice

1. **Direct Crawl Limitation:** Direct `curl` requests from the sandbox environment to `*.ctu.edu.vn` fail TLS verification at the outbound proxy (`x509: certificate signed by unknown authority`), so institutional catalog records were gathered via grounded web search over official Can Tho University domains (`ctu.edu.vn`, `daa.ctu.edu.vn`, `cit.ctu.edu.vn`, `coe.ctu.edu.vn`, `coa.ctu.edu.vn`, `caf.ctu.edu.vn`).
2. **Real Institutional Catalog Data (`khoa`, `giang_vien`, `hoc_phan`):**
   - All **10 Colleges/Faculties**, **20 Academic Leaders & Lecturers** (including unit Principals/Deans and verified CICT faculty), and **79 official CTU course codes** (plus `CTH574T`, the graduate presentation course) reflect publicly published CTU organizational and curriculum data.
   - Only publicly documented institutional email addresses (e.g., `nvcong@ctu.edu.vn`) are listed; unverified personal emails and phone numbers are left as `NULL` (`—`) rather than fabricated.
3. **Synthetic Student Records (`sinh_vien`):**
   - Can Tho University does **not** publish an open student PII database (student full names, birth dates, GPAs, or academic statuses).
   - To protect student privacy while enabling realistic live demonstrations, the **30 student records** below are **synthetic CTU-formatted demo records** following official CTU cohort ID conventions (`B21`–`B24` for undergraduate Cohorts K47–K50, and `M25` for Master's intake 2025).

### Dataset Summary

| Table | Vietnamese Entity | Count | Source Type | Notes |
|---|---|---:|---|---|
| `khoa` | Colleges & Faculties | 10 | Official CTU (`ctu.edu.vn`) | Distributed across Cluster Nodes `1..4` |
| `giang_vien` | Academic Leaders & Lecturers | 20 | Official CTU + `CTH574T` seed | Principals, Deans, and CICT faculty |
| `hoc_phan` | Subjects / Courses | 80 | Official CTU + `CTH574T` seed | Across all 10 units and 3 semesters |
| `sinh_vien` | Students | 30 | Synthetic (CTU ID format) | `24 ACTIVE`, `3 ON_LEAVE`, `3 GRADUATED` |

---

## 1. Colleges & Faculties (`khoa`)

Schema columns: `id_khoa INT PK`, `ma_khoa VARCHAR(20) UNIQUE`, `ten_khoa VARCHAR(120)`, `truong_khoa VARCHAR(100)`, `node_co_so INT (1..4)`.

| id_khoa | ma_khoa | ten_khoa | English Name | truong_khoa | node_co_so | Official Portal |
|---:|---|---|---|---|---:|---|
| 1 | `CNTT` | Trường Công nghệ Thông tin và Truyền thông | College of Information & Communication Technology (CICT) | TS. Nguyễn Hữu Hòa | 1 | `cit.ctu.edu.vn` |
| 2 | `KT` | Trường Kinh tế | College of Economics (CSE) | PGS.TS. Lê Khương Ninh | 2 | `cse.ctu.edu.vn` |
| 3 | `BK` | Trường Bách khoa | College of Engineering (COE) | TS. Nguyễn Văn Cương | 3 | `coe.ctu.edu.vn` |
| 4 | `NN` | Trường Nông nghiệp | College of Agriculture (COA) | PGS.TS. Lê Văn Vàng | 4 | `coa.ctu.edu.vn` |
| 5 | `TS` | Trường Thủy sản | College of Aquaculture and Fisheries (CAF) | GS.TS. Vũ Ngọc Út | 1 | `caf.ctu.edu.vn` |
| 6 | `SP` | Trường Sư phạm | School of Education (SOE) | PGS.TS. Huỳnh Anh Huy | 2 | `se.ctu.edu.vn` |
| 7 | `KHTN` | Trường Khoa học Tự nhiên | College of Natural Sciences (CNS) | PGS.TS. Ngô Thanh Phong | 3 | `cns.ctu.edu.vn` |
| 8 | `KL` | Khoa Luật | School of Law (SL) | PGS.TS. Phan Trung Hiền | 4 | `sl.ctu.edu.vn` |
| 9 | `FL` | Khoa Ngoại ngữ | School of Foreign Languages (SFL) | PGS.TS. Trịnh Quốc Lập | 2 | `sfl.ctu.edu.vn` |
| 10 | `MT` | Khoa Môi trường và Tài nguyên Thiên nhiên | College of Environment & Natural Resources (CEN) | GS.TS. Nguyễn Văn Công | 3 | `cen.ctu.edu.vn` |

> **Organizational Notes (`ctu.edu.vn`):**
> - **PGS.TS. Ngô Thanh Phong** (Hiệu trưởng Trường Khoa học Tự nhiên) was appointed Vice President of Can Tho University in late November 2026 per `ctu.edu.vn`.
> - Additional CTU academic & research units outside these 10 core seed faculties include **Khoa Khoa học Chính trị, Xã hội và Nhân văn** (Quyền Trưởng khoa: Ông Lê Ngọc Triết, `lntriet@ctu.edu.vn`), **Khoa Sau đại học**, **Viện Công nghệ Sinh học và Thực phẩm**, **Viện Nghiên cứu Phát triển ĐBSCL (Viện Mekong)**, and **Trường THPT Thực hành Sư phạm**.

### 4-Node Cluster Affinity Balance (`node_co_so`)

| Cluster Node | Assigned `ma_khoa` Units | Unit Count | Subject Count | Student Count |
|---|---|---:|---:|---:|
| Node 1 | `CNTT` (`1`), `TS` (`5`) | 2 | 27 | 8 |
| Node 2 | `KT` (`2`), `SP` (`6`), `FL` (`9`) | 3 | 22 | 9 |
| Node 3 | `BK` (`3`), `KHTN` (`7`), `MT` (`10`) | 3 | 17 | 8 |
| Node 4 | `NN` (`4`), `KL` (`8`) | 2 | 14 | 5 |

---

## 2. Academic Leaders & Lecturers (`giang_vien`)

Schema columns: `ho_ten VARCHAR(120) UNIQUE`, `email VARCHAR(120)`, `so_dien_thoai VARCHAR(30)`, `hoc_vi VARCHAR(60)`, `id_khoa INT`.

| # | ho_ten | hoc_vi | id_khoa | ma_khoa | Role / Research Focus | email | so_dien_thoai |
|---:|---|---|---:|---|---|---|---|
| 1 | TS. Nguyễn Hữu Hòa | Tiến sĩ | 1 | `CNTT` | Hiệu trưởng Trường CNTT&TT | NULL | NULL |
| 2 | PGS.TS. Nguyễn Thái Nghe | Phó Giáo sư, Tiến sĩ | 1 | `CNTT` | Phó Hiệu trưởng Trường CNTT&TT (Khoa Hệ thống thông tin) | NULL | NULL |
| 3 | TS. Ngô Bá Hùng | Tiến sĩ | 1 | `CNTT` | Phó Hiệu trưởng Trường CNTT&TT (Khoa MMT&TT; Mạng, Cloud, OSS) | NULL | NULL |
| 4 | PGS.TS. Đỗ Thanh Nghị | Phó Giáo sư, Tiến sĩ | 1 | `CNTT` | Giảng viên cao cấp, Trưởng PTN (Khoa MMT&TT; Data Mining, Robot, IoT) | NULL | NULL |
| 5 | PGS.TS. Trần Công Án | Phó Giáo sư, Tiến sĩ | 1 | `CNTT` | Trưởng khoa Công nghệ thông tin (ML, Semantic Web, Blockchain) | NULL | NULL |
| 6 | TS. Phan Thượng Cang | Tiến sĩ | 1 | `CNTT` | Trưởng khoa Mạng máy tính & Truyền thông (Big Data, HPC) | NULL | NULL |
| 7 | TS. Trần Thị Tố Quyên | Tiến sĩ | 1 | `CNTT` | Giảng viên, Trưởng nhóm nghiên cứu An toàn thông tin | NULL | NULL |
| 8 | TS. Lâm Chí Nguyện | Tiến sĩ | 1 | `CNTT` | Giảng viên Khoa MMT&TT (Quản trị mạng, PMNM) | NULL | NULL |
| 9 | TS. Lâm Nhựt Khang | Tiến sĩ | 1 | `CNTT` | Phó Trưởng khoa Công nghệ thông tin | NULL | NULL |
| 10 | TS. Thái Minh Tuấn | Tiến sĩ | 1 | `CNTT` | Phó Trưởng khoa Công nghệ thông tin | NULL | NULL |
| 11 | TS. Phạm Thị Ngọc Diễm | Tiến sĩ | 1 | `CNTT` | Giảng viên phụ trách `CTH574T` (giữ từ seed hiện tại) | NULL | NULL |
| 12 | PGS.TS. Lê Khương Ninh | Phó Giáo sư, Tiến sĩ | 2 | `KT` | Hiệu trưởng Trường Kinh tế | NULL | NULL |
| 13 | TS. Nguyễn Văn Cương | Tiến sĩ | 3 | `BK` | Hiệu trưởng Trường Bách khoa | NULL | NULL |
| 14 | PGS.TS. Lê Văn Vàng | Phó Giáo sư, Tiến sĩ | 4 | `NN` | Hiệu trưởng Trường Nông nghiệp | NULL | NULL |
| 15 | GS.TS. Vũ Ngọc Út | Giáo sư, Tiến sĩ | 5 | `TS` | Hiệu trưởng Trường Thủy sản | NULL | NULL |
| 16 | PGS.TS. Huỳnh Anh Huy | Phó Giáo sư, Tiến sĩ | 6 | `SP` | Hiệu trưởng Trường Sư phạm | NULL | NULL |
| 17 | PGS.TS. Ngô Thanh Phong | Phó Giáo sư, Tiến sĩ | 7 | `KHTN` | Hiệu trưởng Trường Khoa học Tự nhiên | NULL | NULL |
| 18 | PGS.TS. Phan Trung Hiền | Phó Giáo sư, Tiến sĩ | 8 | `KL` | Trưởng khoa Luật | NULL | NULL |
| 19 | PGS.TS. Trịnh Quốc Lập | Phó Giáo sư, Tiến sĩ | 9 | `FL` | Trưởng khoa Ngoại ngữ | NULL | NULL |
| 20 | GS.TS. Nguyễn Văn Công | Giáo sư, Tiến sĩ | 10 | `MT` | Trưởng khoa Môi trường và Tài nguyên Thiên nhiên | `nvcong@ctu.edu.vn` | NULL |

---

## 3. Subjects / Courses (`hoc_phan`)

Schema columns: `ma_hoc_phan VARCHAR(20) PK`, `ten_hoc_phan VARCHAR(150)`, `so_tin_chi INT (>0)`, `id_khoa INT`, `hoc_ky VARCHAR(30)`, `ten_giang_vien VARCHAR(120)`, `so_luong_dang_ky INT`.

### 3.1. Trường Công nghệ Thông tin và Truyền thông (`id_khoa = 1`, `CNTT` — 18 học phần)

| ma_hoc_phan | ten_hoc_phan | so_tin_chi | id_khoa | hoc_ky | ten_giang_vien | so_luong_dang_ky |
|---|---|---:|---:|---|---|---:|
| `CT101` | Lập trình căn bản A | 4 | 1 | `2024 - 2025 HK1` | TS. Thái Minh Tuấn | 4 |
| `CT112` | Mạng máy tính | 3 | 1 | `2024 - 2025 HK1` | TS. Ngô Bá Hùng | 3 |
| `CT175` | Lý thuyết đồ thị | 3 | 1 | `2024 - 2025 HK1` | TS. Lâm Nhựt Khang | 3 |
| `CT176` | Lập trình hướng đối tượng | 3 | 1 | `2024 - 2025 HK1` | PGS.TS. Trần Công Án | 4 |
| `CT177` | Cấu trúc dữ liệu | 3 | 1 | `2024 - 2025 HK1` | TS. Nguyễn Hữu Hòa | 4 |
| `CT178` | Nguyên lý hệ điều hành | 3 | 1 | `2024 - 2025 HK2` | TS. Lâm Chí Nguyện | 3 |
| `CT179` | Quản trị hệ thống | 3 | 1 | `2024 - 2025 HK2` | TS. Trần Thị Tố Quyên | 2 |
| `CT180` | Cơ sở dữ liệu | 3 | 1 | `2024 - 2025 HK2` | PGS.TS. Nguyễn Thái Nghe | 4 |
| `CT188` | Nhập môn lập trình Web | 3 | 1 | `2024 - 2025 HK2` | TS. Thái Minh Tuấn | 3 |
| `CT190` | Nhập môn Trí tuệ nhân tạo | 2 | 1 | `2024 - 2025 HK2` | PGS.TS. Đỗ Thanh Nghị | 3 |
| `CT241` | Phân tích yêu cầu phần mềm | 3 | 1 | `2025 - 2026 HK1` | TS. Lâm Nhựt Khang | 2 |
| `CT242` | Kiến trúc và Thiết kế phần mềm | 3 | 1 | `2025 - 2026 HK1` | PGS.TS. Trần Công Án | 2 |
| `CT294` | Máy học ứng dụng | 3 | 1 | `2025 - 2026 HK1` | PGS.TS. Đỗ Thanh Nghị | 2 |
| `CT296` | Phân tích và thiết kế hệ thống | 3 | 1 | `2025 - 2026 HK1` | PGS.TS. Nguyễn Thái Nghe | 2 |
| `CT299` | Phát triển hệ thống web | 3 | 1 | `2025 - 2026 HK1` | TS. Nguyễn Hữu Hòa | 2 |
| `CT300` | Phát triển phần mềm | 3 | 1 | `2025 - 2026 HK1` | TS. Phan Thượng Cang | 2 |
| `CT467` | Quản trị dữ liệu | 3 | 1 | `2025 - 2026 HK1` | TS. Phan Thượng Cang | 2 |
| `CTH574T` | Cơ sở dữ liệu nâng cao | 3 | 1 | `2025 - 2026 HK1` | TS. Phạm Thị Ngọc Diễm | 2 |

### 3.2. Trường Kinh tế (`id_khoa = 2`, `KT` — 11 học phần)

| ma_hoc_phan | ten_hoc_phan | so_tin_chi | id_khoa | hoc_ky | ten_giang_vien | so_luong_dang_ky |
|---|---|---:|---:|---|---|---:|
| `KT101` | Kinh tế vi mô 1 | 3 | 2 | `2024 - 2025 HK1` | PGS.TS. Lê Khương Ninh | 4 |
| `KT102` | Kinh tế vĩ mô 1 | 3 | 2 | `2024 - 2025 HK1` | PGS.TS. Lê Khương Ninh | 4 |
| `KT103` | Quản trị học | 3 | 2 | `2024 - 2025 HK1` | PGS.TS. Lê Khương Ninh | 3 |
| `KT104` | Marketing căn bản | 3 | 2 | `2024 - 2025 HK1` | PGS.TS. Lê Khương Ninh | 3 |
| `KT105` | Toán kinh tế 1 | 3 | 2 | `2024 - 2025 HK2` | PGS.TS. Lê Khương Ninh | 3 |
| `KT106` | Nguyên lý kế toán | 3 | 2 | `2024 - 2025 HK2` | PGS.TS. Lê Khương Ninh | 3 |
| `KT111` | Tài chính - Tiền tệ | 3 | 2 | `2024 - 2025 HK2` | PGS.TS. Lê Khương Ninh | 3 |
| `KT119` | Phương pháp tư duy và kỹ năng giải quyết vấn đề | 2 | 2 | `2024 - 2025 HK2` | PGS.TS. Lê Khương Ninh | 2 |
| `KT201` | Quản trị dự án | 2 | 2 | `2025 - 2026 HK1` | PGS.TS. Lê Khương Ninh | 2 |
| `KT205` | Quy hoạch tuyến tính | 3 | 2 | `2025 - 2026 HK1` | PGS.TS. Lê Khương Ninh | 2 |
| `KT310` | Phân tích chính sách kinh tế | 3 | 2 | `2025 - 2026 HK1` | PGS.TS. Lê Khương Ninh | 2 |

### 3.3. Trường Bách khoa (`id_khoa = 3`, `BK` — 8 học phần)

| ma_hoc_phan | ten_hoc_phan | so_tin_chi | id_khoa | hoc_ky | ten_giang_vien | so_luong_dang_ky |
|---|---|---:|---:|---|---|---:|
| `CN128` | Kỹ thuật điện | 2 | 3 | `2024 - 2025 HK1` | TS. Nguyễn Văn Cương | 3 |
| `CN129` | Kỹ thuật điện tử - CN | 2 | 3 | `2024 - 2025 HK1` | TS. Nguyễn Văn Cương | 3 |
| `CN132` | Hình họa và vẽ kỹ thuật - CK | 3 | 3 | `2024 - 2025 HK1` | TS. Nguyễn Văn Cương | 4 |
| `CN136` | Cơ lý thuyết - CK | 3 | 3 | `2024 - 2025 HK2` | TS. Nguyễn Văn Cương | 4 |
| `CN137` | Sức bền vật liệu - CK | 3 | 3 | `2024 - 2025 HK2` | TS. Nguyễn Văn Cương | 3 |
| `CN138` | Dung sai và kỹ thuật đo | 2 | 3 | `2024 - 2025 HK2` | TS. Nguyễn Văn Cương | 3 |
| `CN145` | Cơ sở thiết kế máy | 3 | 3 | `2025 - 2026 HK1` | TS. Nguyễn Văn Cương | 2 |
| `KC114` | Đồ họa kỹ thuật trên máy tính | 2 | 3 | `2025 - 2026 HK1` | TS. Nguyễn Văn Cương | 3 |

### 3.4. Trường Nông nghiệp (`id_khoa = 4`, `NN` — 6 học phần)

| ma_hoc_phan | ten_hoc_phan | so_tin_chi | id_khoa | hoc_ky | ten_giang_vien | so_luong_dang_ky |
|---|---|---:|---:|---|---|---:|
| `NN111` | Phương pháp nghiên cứu khoa học - Nông nghiệp | 2 | 4 | `2024 - 2025 HK1` | PGS.TS. Lê Văn Vàng | 3 |
| `NN122` | Sinh hóa | 2 | 4 | `2024 - 2025 HK1` | PGS.TS. Lê Văn Vàng | 3 |
| `NN124` | Thực hành Sinh hóa | 1 | 4 | `2024 - 2025 HK1` | PGS.TS. Lê Văn Vàng | 3 |
| `NN126` | Di truyền học đại cương | 2 | 4 | `2024 - 2025 HK2` | PGS.TS. Lê Văn Vàng | 2 |
| `NN127` | Thực hành Di truyền học đại cương | 1 | 4 | `2024 - 2025 HK2` | PGS.TS. Lê Văn Vàng | 2 |
| `NN128` | Sinh lý thực vật A | 3 | 4 | `2025 - 2026 HK1` | PGS.TS. Lê Văn Vàng | 2 |

### 3.5. Trường Thủy sản (`id_khoa = 5`, `TS` — 9 học phần)

| ma_hoc_phan | ten_hoc_phan | so_tin_chi | id_khoa | hoc_ky | ten_giang_vien | so_luong_dang_ky |
|---|---|---:|---:|---|---|---:|
| `TS100` | Sinh hóa - TS | 3 | 5 | `2024 - 2025 HK1` | GS.TS. Vũ Ngọc Út | 3 |
| `TS106` | Sinh lý động vật thủy sản A | 3 | 5 | `2024 - 2025 HK1` | GS.TS. Vũ Ngọc Út | 3 |
| `TS107` | Dinh dưỡng và thức ăn thủy sản A | 3 | 5 | `2024 - 2025 HK1` | GS.TS. Vũ Ngọc Út | 3 |
| `TS111` | Phương pháp nghiên cứu sinh học cá | 2 | 5 | `2024 - 2025 HK2` | GS.TS. Vũ Ngọc Út | 2 |
| `TS128` | Hóa học thực phẩm thủy sản | 3 | 5 | `2024 - 2025 HK2` | GS.TS. Vũ Ngọc Út | 2 |
| `TS155` | Phương pháp thí nghiệm và viết báo cáo - TS | 3 | 5 | `2024 - 2025 HK2` | GS.TS. Vũ Ngọc Út | 2 |
| `TS301` | Kỹ thuật nuôi cá nước ngọt | 2 | 5 | `2025 - 2026 HK1` | GS.TS. Vũ Ngọc Út | 2 |
| `TS302` | Kỹ thuật sản xuất giống và nuôi giáp xác | 3 | 5 | `2025 - 2026 HK1` | GS.TS. Vũ Ngọc Út | 2 |
| `TS305` | Quản lý dịch bệnh thủy sản | 3 | 5 | `2025 - 2026 HK1` | GS.TS. Vũ Ngọc Út | 2 |

### 3.6. Trường Sư phạm (`id_khoa = 6`, `SP` — 4 học phần)

| ma_hoc_phan | ten_hoc_phan | so_tin_chi | id_khoa | hoc_ky | ten_giang_vien | so_luong_dang_ky |
|---|---|---:|---:|---|---|---:|
| `SP078` | Tâm lý học | 3 | 6 | `2024 - 2025 HK1` | PGS.TS. Huỳnh Anh Huy | 3 |
| `SP079` | Giáo dục học | 3 | 6 | `2024 - 2025 HK1` | PGS.TS. Huỳnh Anh Huy | 3 |
| `SP101` | Cơ sở logic và lý thuyết tập hợp | 2 | 6 | `2024 - 2025 HK2` | PGS.TS. Huỳnh Anh Huy | 2 |
| `SP102` | Đại số tuyến tính | 3 | 6 | `2025 - 2026 HK1` | PGS.TS. Huỳnh Anh Huy | 2 |

### 3.7. Trường Khoa học Tự nhiên (`id_khoa = 7`, `KHTN` — 7 học phần)

| ma_hoc_phan | ten_hoc_phan | so_tin_chi | id_khoa | hoc_ky | ten_giang_vien | so_luong_dang_ky |
|---|---|---:|---:|---|---|---:|
| `TN009` | Toán cao cấp C | 2 | 7 | `2024 - 2025 HK1` | PGS.TS. Ngô Thanh Phong | 2 |
| `TN019` | Hóa học đại cương | 3 | 7 | `2024 - 2025 HK1` | PGS.TS. Ngô Thanh Phong | 2 |
| `TN020` | Thực hành Hóa học đại cương | 1 | 7 | `2024 - 2025 HK1` | PGS.TS. Ngô Thanh Phong | 2 |
| `TN033` | Tin học căn bản | 1 | 7 | `2024 - 2025 HK2` | PGS.TS. Ngô Thanh Phong | 2 |
| `TN034` | Thực hành Tin học căn bản | 2 | 7 | `2024 - 2025 HK2` | PGS.TS. Ngô Thanh Phong | 2 |
| `TN042` | Sinh học đại cương | 2 | 7 | `2025 - 2026 HK1` | PGS.TS. Ngô Thanh Phong | 2 |
| `TN043` | Thực hành Sinh học đại cương | 1 | 7 | `2025 - 2026 HK1` | PGS.TS. Ngô Thanh Phong | 2 |

### 3.8. Khoa Luật (`id_khoa = 8`, `KL` — 8 học phần)

| ma_hoc_phan | ten_hoc_phan | so_tin_chi | id_khoa | hoc_ky | ten_giang_vien | so_luong_dang_ky |
|---|---|---:|---:|---|---|---:|
| `KL001` | Pháp luật đại cương | 2 | 8 | `2024 - 2025 HK1` | PGS.TS. Phan Trung Hiền | 2 |
| `KL101` | Lý luận Nhà nước và pháp luật 1 | 2 | 8 | `2024 - 2025 HK1` | PGS.TS. Phan Trung Hiền | 2 |
| `KL102` | Lý luận Nhà nước và pháp luật 2 | 2 | 8 | `2024 - 2025 HK1` | PGS.TS. Phan Trung Hiền | 2 |
| `KL118` | Luật Hình sự phần chung | 2 | 8 | `2024 - 2025 HK2` | PGS.TS. Phan Trung Hiền | 2 |
| `KL123` | Luật Lao động | 3 | 8 | `2024 - 2025 HK2` | PGS.TS. Phan Trung Hiền | 2 |
| `KL131` | Pháp luật thương mại 1 | 2 | 8 | `2024 - 2025 HK2` | PGS.TS. Phan Trung Hiền | 2 |
| `KL227` | Pháp luật tố tụng dân sự | 3 | 8 | `2025 - 2026 HK1` | PGS.TS. Phan Trung Hiền | 2 |
| `KL327` | Luật Đất đai | 3 | 8 | `2025 - 2026 HK1` | PGS.TS. Phan Trung Hiền | 2 |

### 3.9. Khoa Ngoại ngữ (`id_khoa = 9`, `FL` — 7 học phần)

| ma_hoc_phan | ten_hoc_phan | so_tin_chi | id_khoa | hoc_ky | ten_giang_vien | so_luong_dang_ky |
|---|---|---:|---:|---|---|---:|
| `XH023` | Anh văn căn bản 1 | 4 | 9 | `2024 - 2025 HK1` | PGS.TS. Trịnh Quốc Lập | 2 |
| `XH024` | Anh văn căn bản 2 | 3 | 9 | `2024 - 2025 HK1` | PGS.TS. Trịnh Quốc Lập | 2 |
| `XH025` | Anh văn căn bản 3 | 3 | 9 | `2024 - 2025 HK2` | PGS.TS. Trịnh Quốc Lập | 2 |
| `FL205` | Đọc - Viết B1 | 3 | 9 | `2024 - 2025 HK2` | PGS.TS. Trịnh Quốc Lập | 2 |
| `FL219` | Nghe - Nói B1 | 3 | 9 | `2024 - 2025 HK2` | PGS.TS. Trịnh Quốc Lập | 2 |
| `FL206` | Đọc - Viết B2.1 | 3 | 9 | `2025 - 2026 HK1` | PGS.TS. Trịnh Quốc Lập | 2 |
| `FL220` | Nghe - Nói B2.1 | 3 | 9 | `2025 - 2026 HK1` | PGS.TS. Trịnh Quốc Lập | 2 |

### 3.10. Khoa Môi trường và Tài nguyên Thiên nhiên (`id_khoa = 10`, `MT` — 2 học phần)

| ma_hoc_phan | ten_hoc_phan | so_tin_chi | id_khoa | hoc_ky | ten_giang_vien | so_luong_dang_ky |
|---|---|---:|---:|---|---|---:|
| `MT105` | Địa chất môi trường | 2 | 10 | `2024 - 2025 HK1` | GS.TS. Nguyễn Văn Công | 2 |
| `MT150` | Hóa môi trường ứng dụng | 3 | 10 | `2024 - 2025 HK2` | GS.TS. Nguyễn Văn Công | 2 |

### 3.11. CTU Tuition Reference (2024–2025 Official Policy vs. System Config)

- **Official CTU 2024–2025 Reference (Công văn 79/ĐHCT-TC):**
  - General education credits (QP-AN, GDTC, Chính trị, Pháp luật đại cương): **550,000 VND / credit**.
  - Retake / study beyond design duration: **1.5×** standard rate.
  - Advanced & High-Quality (CLC) programs: **30,000,000 – 36,000,000 VND / academic year** (Cohort 48 Advanced: 33M/year; Cohort 49 Advanced: 36M/year).
- **System Config (`hoc_ky_hoc_phan.don_gia_tin_chi`):** Configurable per offering in YugabyteDB (`BIGINT` integer VND, e.g., `550000` for general ed or `2000000` for project demo contracts).

---

## 4. Synthetic CTU-Formatted Students (`sinh_vien` — 30 records)

> **Privacy Reminder:** All 30 student records below are **synthetic demo data** formatted with official CTU Student ID prefixes (`B21` = K47/2021, `B22` = K48/2022, `B23` = K49/2023, `B24` = K50/2024, `M25` = Master's/2025).

Schema columns: `ma_sinh_vien VARCHAR(20) PK`, `ho_ten VARCHAR(120)`, `ngay_sinh DATE`, `gioi_tinh VARCHAR(10)` (`MALE`|`FEMALE`), `id_khoa INT`, `gpa NUMERIC(3,2)`, `xu_huong_gpa NUMERIC(4,2)`, `trang_thai VARCHAR(20)` (`ACTIVE`|`ON_LEAVE`|`GRADUATED`).

| # | ma_sinh_vien | ho_ten | ngay_sinh | gioi_tinh | id_khoa | ma_khoa | gpa | xu_huong_gpa | trang_thai | Cohort |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `B2110001` | Nguyễn Hoàng Phúc | `2003-02-14` | `MALE` | 1 | `CNTT` | 3.84 | +0.08 | `GRADUATED` | K47 (2021) |
| 2 | `B2203412` | Trần Ngọc Thảo Vy | `2004-06-21` | `FEMALE` | 1 | `CNTT` | 3.95 | +0.14 | `ACTIVE` | K48 (2022) |
| 3 | `B2305108` | Lê Minh Khôi | `2005-09-03` | `MALE` | 1 | `CNTT` | 3.42 | +0.06 | `ACTIVE` | K49 (2023) |
| 4 | `B2401125` | Phạm Bảo Ngọc | `2006-04-17` | `FEMALE` | 1 | `CNTT` | 3.61 | +0.11 | `ACTIVE` | K50 (2024) |
| 5 | `M2501001` | Mai Thành Nhân | `2000-11-08` | `MALE` | 1 | `CNTT` | 3.89 | +0.18 | `ACTIVE` | Cao học 2025 (`CTH574T`) |
| 6 | `B2104820` | Võ Thị Mỹ Duyên | `2003-08-29` | `FEMALE` | 2 | `KT` | 3.76 | +0.05 | `GRADUATED` | K47 (2021) |
| 7 | `B2206714` | Huỳnh Tấn Phát | `2004-01-19` | `MALE` | 2 | `KT` | 3.15 | -0.04 | `ACTIVE` | K48 (2022) |
| 8 | `B2308203` | Đặng Thị Kim Ngân | `2005-05-12` | `FEMALE` | 2 | `KT` | 3.58 | +0.09 | `ACTIVE` | K49 (2023) |
| 9 | `B2404509` | Trương Quốc Thịnh | `2006-10-25` | `MALE` | 2 | `KT` | 2.85 | -0.08 | `ON_LEAVE` | K50 (2024) |
| 10 | `B2107311` | Phan Thanh Hải | `2003-03-07` | `MALE` | 3 | `BK` | 3.51 | +0.03 | `GRADUATED` | K47 (2021) |
| 11 | `B2208904` | Nguyễn Nhật Hào | `2004-07-15` | `MALE` | 3 | `BK` | 3.28 | +0.07 | `ACTIVE` | K48 (2022) |
| 12 | `B2303917` | Lý Thị Hồng Gấm | `2005-12-02` | `FEMALE` | 3 | `BK` | 3.67 | +0.12 | `ACTIVE` | K49 (2023) |
| 13 | `B2407830` | Bùi Trọng Nghĩa | `2006-08-11` | `MALE` | 3 | `BK` | 2.45 | -0.12 | `ACTIVE` | K50 (2024) |
| 14 | `B2202156` | Trần Hữu Tài | `2004-04-28` | `MALE` | 4 | `NN` | 3.12 | +0.02 | `ACTIVE` | K48 (2022) |
| 15 | `B2306421` | Ngô Thị Yến Nhi | `2005-01-30` | `FEMALE` | 4 | `NN` | 3.49 | +0.10 | `ACTIVE` | K49 (2023) |
| 16 | `B2402908` | Dương Minh Trí | `2006-06-09` | `MALE` | 4 | `NN` | 2.94 | -0.05 | `ACTIVE` | K50 (2024) |
| 17 | `B2205301` | Lâm Hoàng Anh | `2004-09-14` | `MALE` | 5 | `TS` | 3.35 | +0.06 | `ACTIVE` | K48 (2022) |
| 18 | `B2301745` | Cao Thị Thanh Trúc | `2005-03-22` | `FEMALE` | 5 | `TS` | 3.74 | +0.15 | `ACTIVE` | K49 (2023) |
| 19 | `B2405612` | Đinh Công Danh | `2006-11-18` | `MALE` | 5 | `TS` | 2.68 | -0.09 | `ON_LEAVE` | K50 (2024) |
| 20 | `B2201488` | Nguyễn Thị Cẩm Tú | `2004-02-05` | `FEMALE` | 6 | `SP` | 3.81 | +0.07 | `ACTIVE` | K48 (2022) |
| 21 | `B2309102` | Lê Quốc Việt | `2005-07-27` | `MALE` | 6 | `SP` | 3.39 | +0.04 | `ACTIVE` | K49 (2023) |
| 22 | `B2403319` | Võ Ngọc Minh Thư | `2006-05-03` | `FEMALE` | 6 | `SP` | 3.55 | +0.13 | `ACTIVE` | K50 (2024) |
| 23 | `B2204099` | Phạm Gia Huy | `2004-10-10` | `MALE` | 7 | `KHTN` | 3.63 | +0.08 | `ACTIVE` | K48 (2022) |
| 24 | `B2307516` | Trần Thảo Nguyên | `2005-08-19` | `FEMALE` | 7 | `KHTN` | 3.21 | -0.02 | `ACTIVE` | K49 (2023) |
| 25 | `B2207823` | Nguyễn Thị Hồng Nhung | `2004-12-24` | `FEMALE` | 8 | `KL` | 3.47 | +0.05 | `ACTIVE` | K48 (2022) |
| 26 | `B2302840` | Huỳnh Đức Mạnh | `2005-04-06` | `MALE` | 8 | `KL` | 2.79 | -0.07 | `ON_LEAVE` | K49 (2023) |
| 27 | `B2209507` | Đỗ Phương Uyên | `2004-03-16` | `FEMALE` | 9 | `FL` | 3.91 | +0.16 | `ACTIVE` | K48 (2022) |
| 28 | `B2406114` | Tô Minh Quân | `2006-09-28` | `MALE` | 9 | `FL` | 3.30 | +0.04 | `ACTIVE` | K50 (2024) |
| 29 | `B2304680` | Trương Thị Bích Ngọc | `2005-11-11` | `FEMALE` | 10 | `MT` | 3.52 | +0.09 | `ACTIVE` | K49 (2023) |
| 30 | `B2408922` | Nguyễn Tấn Lộc | `2006-01-23` | `MALE` | 10 | `MT` | 3.08 | +0.01 | `ACTIVE` | K50 (2024) |

---

## 5. How to Apply as Database Seed Data

When loading this presentation dataset into YugabyteDB and Redis, follow [`project/AGENTS.md`](../AGENTS.md):

1. **Create a new Flyway migration (Section 10):** Do **not** modify `V1__init_schema.sql`, `V2__seed_initial_data.sql`, or `V3`–`V16` in-place. Add a new versioned file such as `project/backend/src/main/resources/db/migration/V17__seed_ctu_presentation_data.sql` using idempotent `ON CONFLICT (...) DO UPDATE` statements.
2. **Synchronize `hoc_ky_hoc_phan` Offerings:** When inserting `hoc_phan` rows, also insert matching `hoc_ky_hoc_phan` rows (semester schedule dates, `don_gia_tin_chi`, `ti_le_qt = 40`, `ti_le_thi = 60`, `trang_thai`), `hoc_ky_sinh_vien`, `diem_so`, and `hop_dong_hoc_phi` if full demo grades/contracts are desired.
3. **Verify Redis Snapshot Sync (Section 14):** Ensure `AgentRedisSyncScheduler` snapshots all updated tables into `agent:snapshot:*` and refresh Redis ZSET leaderboards (`leaderboard:gpa:*`) on startup (`RedisDataSeeder`) so the AI Agent and Analytics pages reflect the CTU presentation dataset immediately.
