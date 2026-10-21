# Giải Pháp Kiến Trúc Hệ Thống CSDL Phân Tán: YugabyteDB + Redis (4 Máy Vật Lý)

> **Học phần:** Cơ sở dữ liệu nâng cao (`CTH574T`)  
> **Đề tài lựa chọn:** Hướng 1 — **YugabyteDB (YSQL) + Redis: Hệ thống Quản lý Sinh viên & Học vụ Phân tán (Multi-Node Distributed Student Management System)**  
> **Mô hình triển khai:** Cài đặt trực tiếp (**Native Local Installation**) trên **04 máy tính cá nhân vật lý** của 4 thành viên (Không dùng Docker, không dùng máy ảo VM, không dùng Cloud VPS).

---

## 1. Tổng Quan Giải Pháp & Lý Do Lựa Chọn

Để đáp ứng trọn vẹn các tiêu chí đánh giá của học phần (Thiết kế 10%, Cài đặt phân tán 30%, Tích hợp đa mô hình & truy vấn phân tán 30%, Báo cáo 20%, Demo 10%) và cả **4 mục điểm cộng mở rộng (Phần F)** trên 04 máy tính cá nhân vật lý kết nối qua mạng Tailscale Mesh VPN, hệ thống được thiết kế theo mô hình **Hybrid Distributed NewSQL + In-Memory NoSQL (Polyglot Persistence)**:

### 1.1. YugabyteDB (Mô hình Quan hệ / NewSQL - Tầng YSQL tương thích PostgreSQL 100%):
- **Bảo tồn trọn vẹn ngữ nghĩa đề tài:** Tầng **YSQL** của YugabyteDB sử dụng trực tiếp mã nguồn tầng phân tích và tối ưu hóa truy vấn của **PostgreSQL** (chạy trên cổng `5433`, sử dụng chung thư viện kết nối `psycopg2`, cú pháp SQL chuẩn ANSI/PostgreSQL, hỗ trợ đầy đủ khóa ngoại, JOINs, Index, Stored Procedures, Views).
- **Vượt trội so với PostgreSQL đơn nút truyền thống:**
  - Không cần phải cấu hình thủ công phức tạp các kết nối ngoại `postgres_fdw` hay bảng ngoại (foreign tables) giữa các cặp máy.
  - Tầng lưu trữ phân tán **DocDB** tự động phân chia bảng thành các phân mảnh nhỏ gọi là **Tablets (Auto-Sharding)** và phân bổ đều trên toàn bộ 4 máy vật lý.
  - Tự động nhân bản dữ liệu theo giao thức đồng thuận **Raft Consensus** với hệ số nhân bản **`Replication Factor = 3` (RF=3)**. Dữ liệu trên mỗi Tablet luôn có 1 bản sao chính (**Tablet Leader**) phục vụ ghi/đọc nhất quán và 2 bản sao phụ (**Tablet Followers**) đồng bộ liên tục.
  - **Tự động chuyển đổi dự phòng (Auto-Failover):** Khi 1 máy vật lý bị ngắt kết nối mạng hoặc tắt nguồn, các Tablet Followers trên 3 máy còn lại sẽ lập tức bầu chọn Leader mới trong vòng **dưới 3 giây** mà không cần sự can thiệp thủ công của quản trị viên và không làm gián đoạn ứng dụng.

### 1.2. Redis (Mô hình NoSQL Key-Value / In-Memory Data Structures):
- Đóng vai trò **Distributed Cache (Read-Through & Write-Invalidate)** giảm độ trễ tra cứu hồ sơ sinh viên, bảng điểm học kỳ và hợp đồng học phí từ `~15ms – 35ms` (truy vấn phân tán qua mạng) xuống **dưới `1ms`**.
- Lưu trữ dữ liệu thời gian thực và bán cấu trúc phục vụ trực tiếp yêu cầu đề bài:
  - **Thống kê lượt truy cập tạm thời:** Đếm tổng số lượt truy vấn trong ngày (`String INCR`), số người dùng duy nhất (`HyperLogLog`), lưu lượng theo thời gian thực.
  - **Trạng thái hoạt động (Online Presence / Session State):** Theo dõi phiên đăng nhập, trạng thái trực tuyến của sinh viên/giảng viên và trạng thái nhịp tim (Heartbeat TTL) của 4 node vật lý (`Redis SET` / `Hash` với cơ chế hết hạn tự động).
  - **Bảng xếp hạng điểm GPA thời gian thực:** Quản lý thứ hạng sinh viên toàn trường và theo từng cơ sở bằng cấu trúc cây nhị phân sắp xếp sẵn (`Sorted Set - ZSET`) với độ phức tạp truy xuất cực nhanh $O(\log N + M)$.
- Triển khai **Redis Master–Replica kết hợp Redis Sentinel** trên 4 máy (`Quorum = 3/4`) để tự động thăng cấp Master khi máy chủ chứa Redis Master gặp sự cố.

---

## 2. Sơ Đồ Kiến Trúc Cụm 4 Máy Vật Lý

### 2.1. Phân bổ vai trò trên 4 máy tính cá nhân
Bốn máy tính của 4 thành viên kết nối thông suốt với nhau qua mạng **Tailscale Mesh VPN** (hoặc LAN ảo ZeroTier), đảm bảo giữ nguyên dải IP tĩnh `100.x.y.z` dù các thành viên đang làm việc ở nhà hay mang máy tính lên giảng đường thuyết trình.

| Nút (Node) | Thành viên quản trị | IP Tailscale (Quy ước) | Vai trò YugabyteDB (YSQL :5433) | Phân bổ Tablet YugabyteDB | Vai trò Redis & Sentinel |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Node 1** | Thành viên 1 | `100.101.1.1` | **YB-Master 1** (`:7000`) + **YB-TServer** (`:9000`) | Giữ Tablet Leaders của Khối CNTT + Followers | **Redis Master** (`:6379`) + Sentinel Leader (`:26379`) |
| **Node 2** | Thành viên 2 | `100.101.1.2` | **YB-Master 2** (`:7000`) + **YB-TServer** (`:9000`) | Giữ Tablet Leaders của Khối Kinh Tế + Followers | **Redis Replica 1** (`:6379`) + Sentinel (`:26379`) |
| **Node 3** | Thành viên 3 | `100.101.1.3` | **YB-Master 3** (`:7000`) + **YB-TServer** (`:9000`) | Giữ Tablet Leaders của Khối Kỹ Thuật + Followers | **Redis Replica 2** (`:6379`) + Sentinel (`:26379`) |
| **Node 4** | Thành viên 4 | `100.101.1.4` | **YB-TServer** (`:9000`) | Giữ Tablet Leaders của Khối Nông Nghiệp + Followers | **Redis Replica 3** (`:6379`) + Sentinel (`:26379`) |

*Ghi chú:* 
- YugabyteDB yêu cầu tối thiểu **3 YB-Master nodes** để đạt được đồng thuận Raft cho việc quản trị metadata của cluster (được đặt trên Node 1, 2, 3), trong khi dịch vụ **YB-TServer** (chịu trách nhiệm thực thi YSQL và lưu trữ dữ liệu Tablet) chạy đồng thời trên **cả 4 máy**.
- **Cơ chế thực thi trên các hệ điều hành của thành viên:**
  - Máy chạy **macOS:** Chạy trực tiếp bản phát hành nhị phân Darwin (`darwin-arm64` hoặc `darwin-x86_64`).
  - Máy chạy **Windows:** Do YugabyteDB không có file `.exe` trực tiếp (nhân DocDB/YSQL phụ thuộc POSIX), thành viên dùng Windows chạy nhị phân Linux qua **WSL 2 (Ubuntu tích hợp sẵn của Windows)**. Giải pháp này tuân thủ 100% nguyên tắc Native Local trên phần cứng cá nhân (không dùng Docker, không dùng VirtualBox/VMware, không dùng Cloud). Kết nối qua Tailscale sử dụng chế độ `networkingMode=mirrored` hoặc cài Tailscale bên trong WSL 2.

### 2.2. Sơ đồ Kiến trúc Cụm 4 Nút (Mermaid Diagram)

```mermaid
flowchart TB
    subgraph ClientLayer["Tầng Ứng Dụng (App Shell - Menu Dọc & Đa Ngôn Ngữ VI/EN)"]
        App["Giao Diện Web Dashboard & Smart Polyglot Router<br/>Kết nối cổng YSQL :5433 (Load Balanced) + Redis Sentinel :26379"]
    end

    subgraph Cluster["Cụm 04 Máy Tính Cá Nhân Vật Lý (Mạng Tailscale Mesh VPN)"]
        direction LR

        subgraph N1["Máy 1 - NODE 1 (100.101.1.1)"]
            YB1[("YugabyteDB Node 1<br/>YB-Master (:7000)<br/>YB-TServer (:9000)<br/>YSQL Port :5433")]
            RD1[("Redis Master :6379<br/>Cache + ZSET + Stats")]
            ST1["Redis Sentinel :26379"]
        end

        subgraph N2["Máy 2 - NODE 2 (100.101.1.2)"]
            YB2[("YugabyteDB Node 2<br/>YB-Master (:7000)<br/>YB-TServer (:9000)<br/>YSQL Port :5433")]
            RD2[("Redis Replica 1 :6379<br/>Local Fast Read")]
            ST2["Redis Sentinel :26379"]
        end

        subgraph N3["Máy 3 - NODE 3 (100.101.1.3)"]
            YB3[("YugabyteDB Node 3<br/>YB-Master (:7000)<br/>YB-TServer (:9000)<br/>YSQL Port :5433")]
            RD3[("Redis Replica 2 :6379<br/>Local Fast Read")]
            ST3["Redis Sentinel :26379"]
        end

        subgraph N4["Máy 4 - NODE 4 (100.101.1.4)"]
            YB4[("YugabyteDB Node 4<br/>YB-TServer (:9000)<br/>YSQL Port :5433")]
            RD4[("Redis Replica 3 :6379<br/>Local Fast Read")]
            ST4["Redis Sentinel :26379"]
        end
    end

    App <-->|"Truy vấn YSQL / PostgreSQL Wire (:5433)"| YB1 & YB2 & YB3 & YB4
    App <-->|"Đọc/Ghi Cache & Thống kê tạm thời"| ST1 & ST2 & ST3 & ST4

    YB1 <==>|"DocDB Raft Consensus (RF=3) & Đồng bộ Tablets"| YB2 & YB3 & YB4
    RD1 ==>|"Sao chép dữ liệu không đồng bộ (Async Replication)"| RD2 & RD3 & RD4
    ST1 <-.->|"Sentinel Gossip (Quorum = 3/4)"| ST2 & ST3 & ST4
```

---

## 3. Thiết Kế Mô Hình Dữ Liệu Đa Mô Hình (Polyglot Data Model)

### 3.1. Mô hình Quan hệ NewSQL trên YugabyteDB (ACID & Auto-Sharding Tablets)
Dữ liệu trên YugabyteDB được tổ chức thành 4 thực thể cốt lõi theo đúng yêu cầu đề bài:

```mermaid
erDiagram
    DEPARTMENTS ||--o{ STUDENTS : "quản lý"
    STUDENTS ||--o{ ENROLLMENTS_GRADES : "đăng ký & có điểm"
    COURSES ||--o{ ENROLLMENTS_GRADES : "thuộc học phần"
    STUDENTS ||--o{ TUITION_CONTRACTS : "ký hợp đồng học phí"

    DEPARTMENTS {
        int dept_id PK
        varchar dept_code
        varchar dept_name
        varchar faculty_head
        int base_node_affinity "1..4"
    }
    COURSES {
        varchar course_id PK
        varchar course_name
        int credits
        varchar department_code
    }
    STUDENTS {
        varchar student_id PK "Khóa phân mảnh (Hash Sharding)"
        varchar full_name
        date dob
        varchar gender
        int dept_id FK
        numeric gpa
        varchar academic_status
        timestamp updated_at
    }
    ENROLLMENTS_GRADES {
        bigserial enrollment_id PK
        varchar student_id FK
        varchar course_id FK
        varchar semester
        numeric midterm_score "Hệ số 40%"
        numeric final_score "Hệ số 60%"
        numeric total_score "Hệ 10"
        varchar letter_grade "A, B+, B, C, F"
        timestamp updated_at
    }
    TUITION_CONTRACTS {
        bigserial contract_id PK
        varchar student_id FK
        varchar semester
        numeric tuition_amount
        numeric scholarship_deduction
        numeric amount_due
        varchar payment_status "PAID, PENDING, OVERDUE"
        timestamp contract_date
    }
```

#### Chiến lược phân mảnh Tablet trên YugabyteDB:
- Bảng `students` và `enrollments_grades` sử dụng cơ chế **Hash Sharding** trên khóa chính (`student_id`), được chia tự động thành các Tablet (ví dụ `SPLIT INTO 4 TABLETS`).
- Mỗi Tablet được nhân bản thành 3 bản sao (**Raft Group**) rải đều trên 3 trong số 4 máy vật lý.
- Bảng danh mục `departments` và `courses` có dung lượng nhỏ được tự động đồng bộ sẵn sàng phục vụ các phép toán `JOIN` liên bảng phân tán.

### 3.2. Cấu trúc Dữ liệu NoSQL trên Redis
Redis lưu trữ 5 nhóm cấu trúc dữ liệu chính phục vụ đệm truy vấn và thống kê thời gian thực:

| Nhóm chức năng | Cấu trúc Redis | Mẫu Key (Key Pattern) | Mục đích nghiệp vụ & Thao tác | Thời gian sống (TTL) |
| :--- | :--- | :--- | :--- | :--- |
| **Cache Hồ Sơ** | `Hash` | `student:profile:{student_id}` | Lưu trữ thông tin cơ bản, khoa quản lý, GPA tích lũy. Tra cứu nhanh `< 1ms` (`HGETALL`). | `1800s` (30 phút) |
| **Cache Bảng Điểm** | `String (JSON)` | `student:transcript:{student_id}` | Lưu toàn bộ bảng điểm chi tiết các học kỳ (kết quả `JOIN` phức tạp từ YugabyteDB). | `1800s` (30 phút) |
| **Thống Kê Truy Cập** | `String (INCR)` & `HyperLogLog` | `stats:page_views:{date}` & `stats:unique_visitors:{date}` | Đếm tổng số lượt tra cứu và số lượng người dùng duy nhất truy cập trong ngày. | `86400s` (24 giờ) |
| **Trạng Thái Hoạt Động** | `Set` & `Hash` | `presence:online_users` & `node:health:{1..4}` | Lưu danh sách sinh viên/giảng viên đang trực tuyến và trạng thái Heartbeat của 4 máy vật lý. | Tự động hủy sau 60s không có heartbeat |
| **Bảng Xếp Hạng GPA** | `Sorted Set (ZSET)` | `leaderboard:gpa:global` | Quản lý bảng xếp hạng sinh viên theo điểm GPA toàn trường theo thời gian thực (`ZREVRANGE`, `ZADD`). | Không giới hạn |

---

## 4. Cơ Chế Hoạt Động Phân Tán, Đồng Bộ & Xử Lý Lỗi

### 4.1. Luồng Đọc Đa Mô Hình (Cache-Aside Read-Through)

```mermaid
sequenceDiagram
    autonumber
    actor User as Giảng viên / Sinh viên
    participant App as Tầng Ứng dụng (App Shell)
    participant RedisLocal as Redis Local Replica (Cùng máy)
    participant YugabyteCluster as Cụm YugabyteDB (YSQL Port :5433)
    participant RedisMaster as Redis Master (Node 1)

    User->>App: Tra cứu Hồ sơ & Bảng điểm (Mã SV: SV01001)
    App->>RedisLocal: 1. Kiểm tra key student:transcript:SV01001
    alt Cache HIT (Đã có trong Redis)
        RedisLocal-->>App: Trả về dữ liệu JSON (< 1ms)
        App->>RedisLocal: INCR stats:hits
        App-->>User: Hiển thị giao diện + Badge "⚡ Cache HIT (Redis < 1ms)"
    else Cache MISS (Chưa có hoặc đã hết hạn)
        RedisLocal-->>App: nil (Cache Miss)
        App->>RedisLocal: INCR stats:misses
        App->>YugabyteCluster: 2. SELECT * FROM students s JOIN enrollments_grades e ...
        Note over YugabyteCluster: YugabyteDB tự động định tuyến truy vấn đến Tablet Leader tương ứng trên 4 node
        YugabyteCluster-->>App: Trả về kết quả hợp nhất chuẩn ACID (~15ms - 25ms)
        App->>RedisMaster: 3. SETEX student:transcript:SV01001 1800 <JSON>
        RedisMaster-->>RedisLocal: Đồng bộ dữ liệu sang 3 máy còn lại
        App-->>User: Hiển thị giao diện + Badge "🌐 YugabyteDB Distributed YSQL"
    end
```

### 4.2. Luồng Ghi / Cập Nhật Điểm (Write-Invalidate & Real-time Leaderboard)

```mermaid
sequenceDiagram
    autonumber
    actor Lecturer as Giảng viên / Giáo vụ
    participant App as Tầng Ứng dụng
    participant YugabyteCluster as Cụm YugabyteDB (YSQL :5433)
    participant RedisMaster as Redis Master (Node 1)
    participant RedisReplicas as Redis Replicas (Node 2, 3, 4)

    Lecturer->>App: Cập nhật điểm thi kết thúc học phần của SV01001
    App->>YugabyteCluster: BEGIN TRANSACTION -> UPDATE enrollments_grades & tính lại GPA
    Note over YugabyteCluster: Raft Consensus ghi log trên đa số node (Quorum 2/3) đảm bảo tính toàn vẹn
    YugabyteCluster-->>App: COMMIT SUCCESS (Đảm bảo ACID)
    App->>RedisMaster: 1. DEL student:transcript:SV01001 (Xóa cache cũ - Write-Invalidate)
    App->>RedisMaster: 2. HSET student:profile:SV01001 gpa <new_gpa>
    App->>RedisMaster: 3. ZADD leaderboard:gpa:global <new_gpa> SV01001 (Cập nhật BXH tức thì O(log N))
    App->>RedisMaster: 4. PUBLISH channel:grade_events "Updated SV01001"
    RedisMaster-->>RedisReplicas: Tự động sao chép sang 3 máy còn lại
    App-->>Lecturer: Thông báo cập nhật thành công & dữ liệu đã đồng bộ
```

### 4.3. Cơ Chế Chịu Lỗi & Tự Động Chuyển Đổi Dự Phòng (Fault Tolerance & Auto-Failover)

Hệ thống xử lý kịch bản **rút dây mạng / mất điện của 1 trong 4 máy tính vật lý** ở cả 2 tầng:

1. **Ở Tầng YugabyteDB:**
   - Mỗi bảng được chia làm nhiều Tablet với `Replication Factor = 3` (RF=3). Một Tablet Group gồm 1 Leader và 2 Followers.
   - Khi một máy vật lý (ví dụ Node 1) bị ngắt kết nối:
     - Các Tablet Followers trên Node 2, Node 3, Node 4 nhận thấy Tablet Leader trên Node 1 ngừng gửi heartbeat sau **3 giây**.
     - Giao thức **Raft Consensus** tự động tổ chức bầu chọn Leader mới giữa 2 Follower còn lại (đạt đa số biểu quyết 2/2).
     - Toàn bộ các thao tác đọc và ghi SQL tiếp theo của ứng dụng vẫn tiếp tục diễn ra bình thường, **không hề bị mất dữ liệu và không phát sinh lỗi**.
   - Khi Node 1 kết nối lại mạng: YB-Master tự động phát hiện và đưa Node 1 tái gia nhập cụm với vai trò Follower, đồng bộ bù các log còn thiếu.

2. **Ở Tầng Redis + Sentinel:**
   - Nếu máy chứa **Redis Master (Node 1)** bị ngắt mạng:
     - 3 tiến trình **Redis Sentinel** trên Node 2, Node 3, Node 4 phát hiện Node 1 không phản hồi (`down-after-milliseconds = 3000`).
     - Đạt đủ biểu quyết **Quorum = 3/4**, Sentinel tự động bầu chọn **Node 2** lên làm **Redis Master mới**.
     - Cấu hình của Node 3 và Node 4 tự động được cập nhật để sao chép từ Node 2.
     - Ứng dụng tự động chuyển hướng kết nối ghi cache sang Node 2.

---

## 5. Phân Tích Định Lý CAP Cho Hệ Thống (Điểm Cộng Mở Rộng F.2)

- **Tính Dung sai Phân hoạch (Partition Tolerance - P):** Bắt buộc phải có vì 4 máy tính cá nhân kết nối qua mạng Internet/Tailscale hoàn toàn có thể gặp sự cố ngắt kết nối tạm thời.
- **Tầng YugabyteDB (Ưu tiên CP — Consistency & Partition Tolerance):**
  - Đảm bảo tính nhất quán nghiêm ngặt (**Strict Serializability / Strong Consistency**) cho các dữ liệu quan trọng như hồ sơ sinh viên, điểm số và hợp đồng học phí.
  - Sử dụng Raft Quorum ($Q = \lfloor RF/2 \rfloor + 1 = 2/3$). Nếu một phân vùng mạng không đạt đủ đa số (minority partition), các node trong phân vùng đó sẽ từ chối ghi để ngăn chặn hiện tượng phân rã não (split-brain).
- **Tầng Redis (Ưu tiên AP / Tốc độ phản hồi cao):**
  - Sao chép bất đồng bộ (Asynchronous Replication) từ Master sang các Replicas, cho phép đọc cache cục bộ với độ trễ `< 1ms` ngay cả khi kết nối mạng giữa các máy có độ trễ cao.

---

## 6. Thiết Kế Giao Diện UI & Khung Ứng Dụng (App Shell)

Theo thống nhất thiết kế:
1. **Ngôn ngữ Hệ thống:** Mặc định là **Tiếng Việt (`VI`)**, có tích hợp nút chuyển đổi nhanh sang **Tiếng Anh (`🇬🇧 English`)** trên thanh điều hướng.
2. **Bố cục Điều Hướng:** Sử dụng **Thanh Menu Dọc bên trái (Left Vertical Sidebar Navigation)** cố định xuyên suốt 5 màn hình.
3. **Trang Giám Sát Cụm 4 Node Riêng Biệt:** Tách hoàn toàn các thẻ trạng thái 4 Node ra khỏi các trang tra cứu dữ liệu, dành riêng một trang độc lập để giám sát chi tiết phần cứng, kết nối Tailscale và trạng thái Tablet phân tán.

### Cấu trúc 5 màn hình chính:
- **Trang 1: `📋 Hồ sơ & Phòng ban`** — Quản lý hồ sơ sinh viên và danh mục Khoa/Phòng ban phân tán.
- **Trang 2: `🎓 Bảng điểm & Hợp đồng`** — Tra cứu điểm học kỳ, cập nhật điểm (Write-Invalidate) và quản lý hợp đồng học phí/học bổng.
- **Trang 3: `⚡ Thống kê & Hoạt động (Redis)`** — Bộ đếm lượt truy cập tạm thời (`INCR`), trạng thái hoạt động trực tuyến (`Online Presence`), và bảng xếp hạng Top 10 GPA (`ZSET`).
- **Trang 4: `🖥️ Trạng thái Cụm 4 Node`** — Giám sát 4 máy vật lý, IP Tailscale, cổng YSQL `:5433`, phân bổ Tablet Leaders/Followers RF=3, Redis Master/Replica và nút kiểm thử ngắt mạng.
- **Trang 5: `📊 Benchmark & Chịu lỗi`** — Đo đạc so sánh độ trễ thực nghiệm (Redis vs YugabyteDB Local vs YugabyteDB Distributed 4 máy) và minh họa quy trình Auto-Failover.

---

## 7. Cấu Trúc Thư Mục Triển Khai Trong `project/`

```text
project/
├── AGENTS.md                          # Quy tắc dự án (YugabyteDB + Redis, 4 máy vật lý, link Canva)
├── ARCHITECTURE_SOLUTION.md           # Tài liệu giải pháp kiến trúc hệ thống phân tán (file này)
├── SETUP_GUIDE_WINDOWS_MACOS.md       # Hướng dẫn cài đặt Native YugabyteDB & Redis trên Windows và macOS
├── config/
│   ├── cluster_nodes.env              # Khai báo IP Tailscale của 4 máy (NODE1_IP .. NODE4_IP)
│   ├── yugabyte/                      # Script khởi chạy YB-Master & YB-TServer cho 4 máy
│   └── redis/                         # Cấu hình redis.conf & sentinel.conf cho 4 máy
├── sql/
│   ├── 01_schema_yugabyte.sql         # Khởi tạo bảng YSQL (departments, students, enrollments, contracts)
│   ├── 02_seed_data.sql               # Sinh dữ liệu mẫu hàng chục nghìn sinh viên phân tán trên 4 node
│   └── 03_sample_queries.sql          # Các truy vấn phân tán JOINs, Aggregations, và điểm danh
└── scripts/
    ├── setup_cluster.sh               # Script tự động hóa khởi tạo cụm theo Node ID
    └── benchmark.py                   # Script đo đạc hiệu năng (Redis Cache vs YugabyteDB) & Failover
```
