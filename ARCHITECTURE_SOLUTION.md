# Giải Pháp Kiến Trúc Hệ Thống CSDL Phân Tán: PostgreSQL + Redis (4 Máy Vật Lý)

> **Học phần:** Cơ sở dữ liệu nâng cao (`CTH574T`)  
> **Đề tài lựa chọn:** Hướng 1 — **PostgreSQL + Redis: Hệ thống Quản lý Sinh viên & Học vụ Phân tán (Multi-Node Distributed Student Management System)**  
> **Mô hình triển khai:** Cài đặt trực tiếp (**Native Local Installation**) trên **04 máy tính cá nhân vật lý** của 4 thành viên (Không dùng Docker, không dùng máy ảo VM, không dùng Cloud VPS).

---

## 1. Tổng Quan Giải Pháp & Lý Do Lựa Chọn

Để đáp ứng đầy đủ các tiêu chí chấm điểm (Thiết kế 10%, Cài đặt phân tán 30%, Tích hợp đa mô hình & truy vấn phân tán 30%, Báo cáo 20%, Demo 10%) và cả **4 mục điểm cộng mở rộng (Phần F)** mà chỉ chạy thuần (native) trên 4 máy tính cá nhân của 4 thành viên, hệ thống được thiết kế theo mô hình **Hybrid Distributed Relational + In-Memory NoSQL (Polyglot Persistence)**:

1. **PostgreSQL (Mô hình Quan hệ - RDBMS):**
   - Đóng vai trò lưu trữ dữ liệu cốt lõi đòi hỏi tính toàn vẹn **ACID** cao: Hồ sơ sinh viên (`students`), Khoa/Đơn vị (`departments`), Học phần (`courses`), Đăng ký học phần & Điểm số (`enrollments_grades`), Hợp đồng học phí (`tuition_contracts`).
   - Kết hợp **Phân mảnh ngang (Horizontal Fragmentation)** với **Foreign Data Wrapper (`postgres_fdw`)** để truy vấn liên nút trên cả 4 máy và **Logical/Streaming Replication** theo cặp chéo để dự phòng lỗi (Failover) khi 1 máy bị ngắt kết nối.
2. **Redis (Mô hình NoSQL Key-Value / In-Memory Data Structures):**
   - Đóng vai trò **Distributed Cache (Read-Through & Write-Invalidate)** cho tra cứu nhanh điểm số, bảng điểm sinh viên, thông tin hồ sơ.
   - Lưu trữ dữ liệu thời gian thực & bán cấu trúc:
     - **Bảng xếp hạng GPA thời gian thực** (`Sorted Set - ZSET`).
     - **Thống kê lượt truy cập, trạng thái hoạt động (Online Presence / Session)** của sinh viên và các nút (`String INCR`, `Hash`, `Set`).
     - **Hàng đợi đồng bộ bù (Write-Behind / Retry Queue - `Redis List/Stream`) & Kênh thông báo (`Pub/Sub`)** khi có biến động dữ liệu hoặc khi một nút PostgreSQL tạm thời mất kết nối.
   - Triển khai **Redis Master–Replica kết hợp Redis Sentinel** trên cả 4 máy để tự động chuyển đổi vai trò (Auto-Failover) và cho phép mỗi máy đọc cache cục bộ (Local Read Replica) với độ trễ cực thấp.

---

## 2. Sơ Đồ Kiến Trúc Tổng Thể (4 Máy Vật Lý)

### 2.1. Kết nối mạng giữa 4 máy (LAN hoặc Mesh VPN)
Bốn máy tính cá nhân của 4 thành viên kết nối chung một mạng LAN (Wi-Fi/Ethernet) hoặc mạng LAN ảo ngang hàng (**Tailscale** / **ZeroTier** / **Radmin VPN** — khuyến nghị **Tailscale** hoặc **ZeroTier** vì giữ IP tĩnh cố định cho 4 máy dù ở phòng học hay ở nhà).

| Nút (Node) | Thành viên quản lý | IP Quy ước (Ví dụ) | Phân mảnh dữ liệu chính (Primary Shard) | Bản sao dự phòng (Backup Replica) | Vai trò Redis & Sentinel |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Node 1** | Thành viên 1 | `192.168.10.101` | **Cơ sở 1 / Khối CNTT** (`dept_group = 1`) + Bảng danh mục gốc | Giữ bản sao Replica của **Node 2** | Redis **Master** (`:6379`) + Sentinel (`:26379`) |
| **Node 2** | Thành viên 2 | `192.168.10.102` | **Cơ sở 2 / Khối Kinh Tế** (`dept_group = 2`) | Giữ bản sao Replica của **Node 1** | Redis **Replica 1** (`:6379`) + Sentinel (`:26379`) |
| **Node 3** | Thành viên 3 | `192.168.10.103` | **Cơ sở 3 / Khối Kỹ Thuật** (`dept_group = 3`) | Giữ bản sao Replica của **Node 4** | Redis **Replica 2** (`:6379`) + Sentinel (`:26379`) |
| **Node 4** | Thành viên 4 | `192.168.10.104` | **Cơ sở 4 / Khối Nông Nghiệp** (`dept_group = 4`) | Giữ bản sao Replica của **Node 3** | Redis **Replica 3** (`:6379`) + Sentinel (`:26379`) |

### 2.2. Sơ đồ Kiến trúc Cluster 4 Nút (Mermaid Diagram)

```mermaid
flowchart TB
    subgraph ClientLayer["Tầng Ứng Dụng / Giao Diện Web & CLI Đánh Giá Hiệu Năng"]
        App["Ứng dụng Web / API Đa Mô Hình (Polyglot App Router)<br/>Kết nối PostgreSQL + Redis Sentinel"]
    end

    subgraph Cluster["Cụm 04 Máy Tính Vật Lý (LAN / Tailscale Mesh Network)"]
        direction LR

        subgraph N1["Máy 1 - NODE 1 (192.168.10.101)"]
            PG1[("PostgreSQL :5432<br/>Shard 1 (Khối CNTT)<br/>+ FDW Coordinator<br/>+ Backup của Shard 2")]
            RD1[("Redis Master :6379<br/>Cache + ZSET + Queue")]
            ST1["Redis Sentinel :26379"]
        end

        subgraph N2["Máy 2 - NODE 2 (192.168.10.102)"]
            PG2[("PostgreSQL :5432<br/>Shard 2 (Khối Kinh Tế)<br/>+ FDW Coordinator<br/>+ Backup của Shard 1")]
            RD2[("Redis Replica :6379<br/>Local Fast Read")]
            ST2["Redis Sentinel :26379"]
        end

        subgraph N3["Máy 3 - NODE 3 (192.168.10.103)"]
            PG3[("PostgreSQL :5432<br/>Shard 3 (Khối Kỹ Thuật)<br/>+ FDW Coordinator<br/>+ Backup của Shard 4")]
            RD3[("Redis Replica :6379<br/>Local Fast Read")]
            ST3["Redis Sentinel :26379"]
        end

        subgraph N4["Máy 4 - NODE 4 (192.168.10.104)"]
            PG4[("PostgreSQL :5432<br/>Shard 4 (Khối Nông Nghiệp)<br/>+ FDW Coordinator<br/>+ Backup của Shard 3")]
            RD4[("Redis Replica :6379<br/>Local Fast Read")]
            ST4["Redis Sentinel :26379"]
        end
    end

    App <-->|"SQL / FDW Distributed Query"| PG1 & PG2 & PG3 & PG4
    App <-->|"Cache Read/Write & Failover Discovery"| ST1 & ST2 & ST3 & ST4

    PG1 <==>|"Logical Replication (Chéo cặp 1-2)"| PG2
    PG3 <==>|"Logical Replication (Chéo cặp 3-4)"| PG4
    PG1 <-.->|"postgres_fdw Liên nút"| PG3 & PG4
    PG2 <-.->|"postgres_fdw Liên nút"| PG3 & PG4

    RD1 ==>|"Async Replication"| RD2 & RD3 & RD4
    ST1 <-.->|"Quorum = 3 (Gossip & Auto-Failover)"| ST2 & ST3 & ST4
```

---

## 3. Thiết Kế Mô Hình Dữ Liệu Đa Mô Hình (Polyglot Data Model)

### 3.1. Mô hình Quan hệ trên PostgreSQL (ACID & Phân mảnh ngang)
Dữ liệu trên PostgreSQL được chia làm 2 loại bảng:
1. **Bảng Nhân bản Toàn cục (Replicated Reference Tables — có mặt giống nhau trên cả 4 nút):**
   - `departments` (Danh mục Khoa/Viện, gắn `node_id` từ 1 đến 4).
   - `courses` (Danh mục Học phần toàn trường).
2. **Bảng Phân mảnh Ngang theo Nút (Horizontally Fragmented Tables — chia theo `node_id` / Khoa quản lý):**
   - `students_local`: Hồ sơ sinh viên thuộc cơ sở/khoa của nút đó (`student_id`, `full_name`, `dept_id`, `node_id`, `gpa`, `status`, `updated_at`).
   - `enrollments_local`: Điểm học phần & đăng ký môn học của sinh viên thuộc nút đó (`enrollment_id`, `student_id`, `course_id`, `semester`, `midterm_score`, `final_score`, `total_score`).
   - `contracts_local`: Hợp đồng học phí / học bổng của sinh viên thuộc nút đó.
3. **Bảng Ngoại & Khung nhìn Toàn cục (`postgres_fdw` Global View trên mỗi nút):**
   - Mỗi nút ánh xạ các bảng `students_local`, `enrollments_local` của 3 nút còn lại thông qua `postgres_fdw` và hợp nhất thành view phân tán toàn cục `v_global_students` và `v_global_enrollments`.

```mermaid
erDiagram
    DEPARTMENTS ||--o{ STUDENTS_LOCAL : "quản lý (theo node_id)"
    STUDENTS_LOCAL ||--o{ ENROLLMENTS_LOCAL : "đăng ký & có điểm"
    COURSES ||--o{ ENROLLMENTS_LOCAL : "thuộc học phần"
    STUDENTS_LOCAL ||--o{ CONTRACTS_LOCAL : "đóng học phí / hợp đồng"

    DEPARTMENTS {
        int dept_id PK
        varchar dept_code
        varchar dept_name
        int node_id "1..4 (Nút vật lý quản lý)"
    }
    COURSES {
        varchar course_id PK
        varchar course_name
        int credits
    }
    STUDENTS_LOCAL {
        varchar student_id PK
        varchar full_name
        date dob
        int dept_id FK
        int node_id "Khóa phân mảnh (1..4)"
        numeric gpa
        varchar academic_status
        timestamp updated_at
    }
    ENROLLMENTS_LOCAL {
        bigserial enrollment_id PK
        varchar student_id FK
        varchar course_id FK
        varchar semester
        numeric midterm_score
        numeric final_score
        numeric total_score
        int node_id "Khóa phân mảnh (1..4)"
        timestamp updated_at
    }
    CONTRACTS_LOCAL {
        bigserial contract_id PK
        varchar student_id FK
        varchar semester
        numeric tuition_amount
        varchar payment_status
        int node_id
    }
```

### 3.2. Cấu trúc Dữ liệu NoSQL trên Redis
Redis lưu trữ 5 nhóm cấu trúc dữ liệu bổ trợ trực tiếp cho PostgreSQL:

| Cấu trúc Redis | Mẫu Key (Key Pattern) | Mục đích nghiệp vụ | Thời gian sống (TTL) |
| :--- | :--- | :--- | :--- |
| **Hash** | `student:profile:{student_id}` | Cache thông tin hồ sơ + GPA sinh viên phục vụ tra cứu cực nhanh. | `1800s` (30 phút) |
| **String (JSON)** | `student:transcript:{student_id}` | Cache toàn bộ bảng điểm chi tiết các học kỳ (kết quả JOIN từ PostgreSQL). | `1800s` (30 phút) |
| **Sorted Set (`ZSET`)** | `leaderboard:gpa:global` & `leaderboard:gpa:node:{1..4}` | Bảng xếp hạng điểm GPA sinh viên toàn trường và từng cơ sở theo thời gian thực (`O(log N)`). | Không giới hạn (Cập nhật tức thì) |
| **Hash & HyperLogLog** | `stats:node:{1..4}:metrics` & `stats:daily_visitors:{date}` | Đếm số lượt truy vấn cục bộ, truy vấn phân tán, tỷ lệ Cache Hit/Miss, trạng thái Online/Offline của 4 nút. | `86400s` (24 giờ) |
| **Stream / List** | `sync:pending_writes:node:{1..4}` | Hàng đợi ghi bù (Write-Behind / Outbox Queue) lưu tạm các giao dịch cập nhật khi 1 nút PostgreSQL bị ngắt mạng. | Xóa sau khi replay thành công |

---

## 4. Cơ Chế Hoạt Động Phân Tán, Đồng Bộ & Xử Lý Lỗi

### 4.1. Luồng Đọc Dữ Liệu Kết Hợp Đa Mô Hình (Cache-Aside + Distributed FDW Query)

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng / Giảng viên
    participant App as Tầng Ứng dụng (Node bất kỳ)
    participant RedisLocal as Redis Local Replica (Cùng máy)
    participant RedisMaster as Redis Master (Node 1)
    participant PGLocal as PostgreSQL Cục bộ
    participant PGRemote as PostgreSQL Các Nút Khác (qua FDW)

    User->>App: Tra cứu Hồ sơ + Bảng điểm SV (VD: SV thuộc Node 3)
    App->>RedisLocal: 1. GET student:transcript:{id} + INCR stats:queries
    alt Cache HIT (Có trong Redis cục bộ)
        RedisLocal-->>App: Trả về JSON Bảng điểm (< 1ms)
        App-->>User: Hiển thị kết quả + Badge "Cache HIT (Redis)"
    else Cache MISS (Chưa có hoặc đã hết hạn)
        RedisLocal-->>App: nil (Cache Miss)
        App->>PGLocal: 2. SELECT từ v_global_students & v_global_enrollments
        alt Sinh viên thuộc nút hiện tại
            PGLocal-->>App: Truy vấn bảng cục bộ (Local Query)
        else Sinh viên thuộc nút khác (hoặc truy vấn tổng hợp toàn trường)
            PGLocal->>PGRemote: Truy vấn liên nút qua postgres_fdw
            PGRemote-->>PGLocal: Trả kết quả về nút điều phối
            PGLocal-->>App: Hợp nhất kết quả & trả về
        end
        App->>RedisMaster: 3. SETEX student:transcript:{id} 1800 <JSON> + ZADD leaderboard:gpa:global
        RedisMaster-->>RedisLocal: Tự động đồng bộ (Async Replication) sang 3 máy còn lại
        App-->>User: Hiển thị kết quả + Badge "Cache MISS -> Fetched from Distributed PG"
    end
```

### 4.2. Luồng Ghi / Cập Nhật Điểm & Đồng Bộ Liên Mô Hình (Write-Invalidate + Real-time Sync)

```mermaid
sequenceDiagram
    autonumber
    actor Lecturer as Giảng viên / Giáo vụ
    participant App as Tầng Ứng dụng
    participant PGTarget as PostgreSQL Nút Chính (Primary Shard)
    participant PGBackup as PostgreSQL Nút Dự Phòng (Replica)
    participant RedisMaster as Redis Master
    participant RedisReplicas as Redis Replicas (3 máy còn lại)

    Lecturer->>App: Cập nhật điểm học phần của Sinh viên S001
    App->>PGTarget: BEGIN TRANSACTION -> UPDATE enrollments_local & GPA
    PGTarget-->>PGBackup: Logical Replication đồng bộ tức thì sang nút cặp
    PGTarget-->>App: COMMIT OK (Đảm bảo ACID)
    App->>RedisMaster: DEL student:transcript:S001 (Xóa cache cũ - Write Invalidate)
    App->>RedisMaster: HSET student:profile:S001 gpa <new_gpa>
    App->>RedisMaster: ZADD leaderboard:gpa:global <new_gpa> S001
    App->>RedisMaster: PUBLISH channel:cache_events "Updated S001"
    RedisMaster-->>RedisReplicas: Sao chép trạng thái mới sang toàn bộ 4 máy
    App-->>Lecturer: Thông báo cập nhật & đồng bộ hoàn tất
```

### 4.3. Xử Lý Lỗi Khi 1 Máy Bị Ngắt Kết Nối (Fault Tolerance & Auto-Failover)

Hệ thống xử lý kịch bản **rút dây mạng / tắt dịch vụ của 1 trong 4 máy** ở cả 2 tầng CSDL:

1. **Khi một nút PostgreSQL bị ngắt kết nối (Ví dụ: Máy 2 bị mất kết nối mạng):**
   - **Đọc dữ liệu (Read Availability):**
     - Ưu tiên 1: Nếu dữ liệu sinh viên của Máy 2 đang có trong **Redis**, hệ thống vẫn trả về ngay từ Redis.
     - Ưu tiên 2: Nếu Cache Miss, tầng ứng dụng phát hiện `Node 2 (:5432)` không phản hồi (timeout 1.5s) và **tự động chuyển hướng truy vấn (Failover Routing)** sang bản sao dự phòng `students_replica_node2` đang nằm trên **Máy 1**!
   - **Ghi dữ liệu (Write Resilience):**
     - Giao dịch cập nhật cho phân mảnh đang ngừng hoạt động có thể ghi vào bảng dự phòng trên nút cặp hoặc đẩy vào hàng đợi bền vững `sync:pending_writes:node:2` trên Redis Stream. Khi Máy 2 kết nối lại, tiến trình **Recovery Worker** tự động đồng bộ bù (Replay) để đảm bảo **Eventual Consistency**.
2. **Khi nút giữ Redis Master (Máy 1) bị ngắt kết nối:**
   - 3 tiến trình **Redis Sentinel** trên Máy 2, Máy 3, Máy 4 phát hiện `Node 1` ngừng phản hồi (`down-after-milliseconds = 3000`).
   - Đạt đủ biểu quyết **Quorum = 3/4**, Sentinel tự động bầu chọn **Máy 2 (`192.168.10.102`)** lên làm **Redis Master mới**, đồng thời cấu hình lại Máy 3 và Máy 4 sao chép từ Máy 2.
   - Khi Máy 1 sống lại, Sentinel tự động đưa Máy 1 vào lại cụm với vai trò **Replica**.

```mermaid
stateDiagram-v2
    [*] --> NormalOperation: Cả 4 máy hoạt động bình thường
    NormalOperation --> NodeFailureDetected: 1 máy bị ngắt mạng (Healthcheck / Timeout > 2s)

    state NodeFailureDetected {
        [*] --> CheckRole
        CheckRole --> RedisMasterDown: Nếu máy ngắt là Redis Master (Node 1)
        CheckRole --> PGShardDown: Nếu phân mảnh PostgreSQL trên máy đó ngừng phản hồi

        RedisMasterDown --> SentinelElection: 3 Sentinel còn lại biểu quyết (Quorum >= 3)
        SentinelElection --> PromoteNewMaster: Tự động thăng cấp Node 2 làm Redis Master mới

        PGShardDown --> SwitchToReplica: Router chuyển truy vấn sang bản sao trên nút cặp (Node 1 <-> 2, Node 3 <-> 4)
        SwitchToReplica --> QueueWrites: Lưu log giao dịch chờ vào Redis Stream
    }

    NodeFailureDetected --> NodeRecovery: Máy bị lỗi kết nối mạng trở lại
    NodeRecovery --> ResyncData: Logical Replication + Replay Redis Stream & Rejoin Sentinel
    ResyncData --> NormalOperation: Hệ thống đồng bộ 100% trở lại
```

---

## 5. Phân Tích Định Lý CAP Cho Hệ Thống (Điểm Cộng Mở Rộng F.2)

Trong kiến trúc **Polyglot Persistence (PostgreSQL + Redis)** của nhóm:
- **Tính Dung sai Phân hoạch (Partition Tolerance - P):** Bắt buộc phải có (`P`) vì 4 máy tính cá nhân kết nối qua mạng LAN/Wi-Fi hoàn toàn có thể bị đứt kết nối cục bộ.
- **Tầng PostgreSQL (Ưu tiên CP — Consistency & Partition Tolerance, kết hợp Read Failover):**
  - Với các giao dịch критический như đóng học phí (`contracts_local`) và chốt điểm gốc (`enrollments_local`), PostgreSQL đảm bảo **ACID** trên nút chủ sở hữu phân mảnh.
  - Khi kết hợp bản sao chéo giữa các cặp nút (`Node 1 ↔ Node 2`, `Node 3 ↔ Node 4`), hệ thống duy trì khả năng đọc liên tục (High Read Availability) ngay cả khi 1 máy sập.
- **Tầng Redis + Sentinel (Ưu tiên AP / Tunable Availability & Speed):**
  - Sao chép bất đồng bộ (Asynchronous Replication) từ Master sang 3 Replicas trên 3 máy còn lại giúp tốc độ đọc cục bộ đạt `< 1 ms` và luôn sẵn sàng phục vụ ngay cả khi nút PostgreSQL gốc bị gián đoạn.

---

## 6. Kịch Bản Đánh Giá & Đo Đạc Hiệu Năng (Phần B.4 & F.4)

Hệ thống sẽ đi kèm bộ script đo kiểm tự động (`benchmark.py`) để xuất bảng số liệu và biểu đồ đưa vào báo cáo 10–15 trang:

1. **Thí nghiệm 1 — Truy vấn Cục bộ (Local Query) vs. Truy vấn Phân tán Liên nút (Distributed FDW Query):**
   - Đo thời gian phản hồi trung bình (ms) và thông lượng (queries/sec) khi:
     - Truy vấn sinh viên nằm ngay trên máy cục bộ (`students_local`).
     - Truy vấn sinh viên nằm trên 1 máy khác qua mạng LAN.
     - Truy vấn tổng hợp (`JOIN` + `GROUP BY` thống kê điểm trung bình, học phí) trên **toàn bộ 4 máy** cùng lúc qua `v_global_students`.
2. **Thí nghiệm 2 — So sánh Hiệu năng Polyglot: Chỉ dùng PostgreSQL vs. Kết hợp PostgreSQL + Redis:**
   - Thực hiện 1.000 lượt tra cứu bảng điểm sinh viên và bảng xếp hạng Top 50 GPA toàn trường:
     - **Truy vấn thuần PostgreSQL phân tán** (`ORDER BY gpa DESC LIMIT 50` trên 4 nút): tốn thời gian quét và gom dữ liệu qua mạng (`~30ms – 150ms`).
     - **Truy vấn qua Redis (`ZREVRANGE leaderboard:gpa:global 0 49` & Hash Cache)**: trả kết quả dưới `1ms – 2ms` (tăng tốc **30x – 100x**).
3. **Thí nghiệm 3 — Minh họa Sao chép & Khả năng Chịu lỗi (Failover Test):**
   - Chạy tải liên tục 10 request/giây, sau đó **ngắt mạng Máy 1 hoặc Máy 2**.
   - Ghi nhận: Thời gian phát hiện lỗi (Detection Time), thời gian chuyển đổi dự phòng (Failover Time `< 3–5 giây`), và tỷ lệ request thành công.

---

## 7. Cấu Trúc Thư Mục Triển Khai Trong `project/`

Toàn bộ mã nguồn, cấu hình native cho 4 máy và tài liệu hướng dẫn sẽ được tổ chức gọn trong thư mục `project/` như sau:

```text
project/
├── AGENTS.md                          # Quy tắc ràng buộc dự án (4 máy vật lý, không Docker/VM/Cloud)
├── ARCHITECTURE_SOLUTION.md           # Tài liệu giải pháp kiến trúc & sơ đồ hệ thống (file này)
├── config/
│   ├── cluster_nodes.env              # Khai báo IP thực tế của 4 máy (NODE1_IP .. NODE4_IP)
│   ├── postgres/                      # File cấu hình mẫu postgresql.conf & pg_hba.conf cho 4 máy
│   └── redis/                         # File cấu hình redis.conf & sentinel.conf cho 4 máy
├── sql/
│   ├── 01_schema_local.sql            # Khởi tạo bảng cục bộ & dữ liệu danh mục trên từng nút
│   ├── 02_setup_fdw.sql               # Cấu hình postgres_fdw kết nối xuyên 4 máy & tạo Global Views
│   ├── 03_setup_replication.sql       # Cấu hình Publication / Subscription sao chép dự phòng chéo
│   └── 04_seed_data.sql               # Sinh dữ liệu mẫu (hàng chục nghìn SV & điểm số chia đều 4 nút)
├── scripts/
│   ├── setup_node.sh                  # Script hỗ trợ khởi tạo cấu hình theo số thứ tự máy (Node 1..4)
│   └── benchmark.py                   # Script đo hiệu năng Local vs Distributed vs Redis Cache & Failover
└── app/
    ├── requirements.txt               # Thư viện Python (psycopg2-binary, redis, flask/fastapi)
    ├── db_router.py                   # Bộ định tuyến đa mô hình (PostgreSQL FDW + Redis Sentinel + Failover)
    └── server.py                      # Giao diện Web Dashboard & REST API trực quan hóa trạng thái 4 nút
```
