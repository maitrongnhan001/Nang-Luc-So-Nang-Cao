# Project Rules & Constraints (CTH574T - Distributed Database Final Project)

## 1. Directory & Configuration Scope

- **All** project source code, database configuration files, setup scripts, benchmark scripts, and documentation **MUST** be implemented exclusively inside the `project/` directory (`/Users/nhanmai/Documents/Master program/Advantage Database/project`).
- Do not place project configurations or implementation files outside of the `project/` directory.

## 2. Strict Native Local Execution (NO Containers, VMs, or Cloud)

- **NO Containers:** Do **NOT** use Docker, `docker-compose`, Podman, Kubernetes, or any containerization technology.
- **NO Virtual Machines:** Do **NOT** use VirtualBox, VMware, UTM, Parallels, Vagrant, Multipass, or any third-party virtual machine hypervisors.
- **NO Cloud / VPS:** Do **NOT** use cloud virtual private servers (AWS, GCP, Azure, DigitalOcean, etc.) or managed cloud databases (e.g., MongoDB Atlas, Supabase, CockroachDB Cloud, YugabyteDB Managed).
- **Native Installation Only:** All database management systems (YugabyteDB and Redis) and application services must be installed and configured **natively** on the local operating systems of the team members' personal computers:
  - **Trên macOS:** Chạy trực tiếp bản nhị phân Darwin (Apple Silicon arm64 hoặc Intel x86_64).
  - **Trên Windows:** Do YugabyteDB phụ thuộc nhân POSIX/Linux và **không có file thực thi `.exe`**, thành viên dùng Windows bắt buộc sử dụng **WSL 2 (Ubuntu tích hợp sẵn của Windows)** để chạy nhị phân Linux cục bộ. Đây là giải pháp tiêu chuẩn chính thức của YugabyteDB và hoàn toàn tuân thủ quy tắc Native Local của đồ án (thực thi trên phần cứng máy cá nhân, không qua Docker hay hypervisor bên thứ 3).

## 3. 4-Node Physical Cluster Topology

- The project is built by a **4-member team**, where each member's physical personal computer acts as **1 independent node** in a **4-node distributed cluster** (`Node 1`, `Node 2`, `Node 3`, `Node 4`).
- All configurations and scripts must be designed for **4 physical machines connecting directly to each other** over a local network (LAN) or mesh VPN (e.g., Tailscale / ZeroTier):
  - Parameterize node IP addresses (`NODE1_IP`, `NODE2_IP`, `NODE3_IP`, `NODE4_IP`) and ports clearly so each member can run their node configuration on their own machine.
  - Configure network binding (`--advertise_address`, `bind_ip`, `listen_addresses`, etc.) for cross-machine communication rather than `127.0.0.1` / `localhost`-only setups.
  - Include clear per-node setup instructions and scripts so each of the 4 members can initialize, join, synchronize, and test fault tolerance (e.g., when 1 physical machine disconnects from the network).

## 4. Technology Stack & Polyglot Architecture

- **Distributed NewSQL (RDBMS):** **YugabyteDB (YSQL)** (Cổng `5433`). Lưu trữ dữ liệu chính đòi hỏi tính toàn vẹn ACID cao: hồ sơ sinh viên (`students`), khoa/phòng ban (`departments`), học phần (`courses`), điểm số (`enrollments_grades`), và hợp đồng học phí/học bổng (`tuition_contracts`). Tự động phân mảnh bảng thành các Tablet (DocDB) và nhân bản dữ liệu qua giao thức đồng thuận Raft với `Replication Factor = 3` (RF=3).
- **In-Memory NoSQL:** **Redis + Redis Sentinel** (Cổng `6379`, Sentinel `:26379`). Đóng vai trò đệm truy vấn tốc độ cao (`< 1ms`) theo mô hình Read-Through & Write-Invalidate, lưu trữ thống kê lượt truy cập tạm thời (`INCR`, `HyperLogLog`), trạng thái hoạt động trực tuyến (`Online Presence`), và bảng xếp hạng điểm GPA thời gian thực (`ZSET`).

## 5. UI Design & Layout Grid Specifications (Được người dùng chuẩn hóa)

- **Tên Hệ Thống & Khối Logo (Top-Left):**
  - Hiển thị duy nhất một khối tiêu đề chuẩn gồm 2 dòng, ngay ngắn bên cạnh icon logo (`top: 32px, left: 16px`):
    ```text
    Hệ Thống Quản Lý
    Học Vụ & Sinh Viên Phân Tán
    ```
  - **Tọa độ cố định:** `top: 41px, left: 82px`, `width: 145px`, cỡ chữ `11px`, `font_weight: bold`, `line_height: 1.2`. Tuyệt đối không thêm tên thương hiệu phụ hay tên công nghệ (YugabyteDB/Redis) tại đây để tránh gây overlap.
- **Định dạng thiết kế (Format):** **Giao diện Ứng dụng Web Desktop (1920x1080)** theo chuẩn SaaS Dashboard. Gồm Topbar (Breadcrumb, nút chuyển ngôn ngữ, hồ sơ Admin) + Sidebar dọc bên trái (`width: 244px, height: 768px`) + Khu vực nội dung nghiệp vụ chính.
- **Hệ Tọa Độ Chuẩn Menu Dọc (Pixel-Perfect Sidebar Grid):**
  - **Căn lề trái văn bản:** Cố định tuyệt đối tại `left: 58px`, `width: 155px`, cỡ chữ `14px`.
  - **Tọa độ dọc văn bản (Text Top):**
    - 🏠 `Tổng quan`: `top: 155px`
    - 👥 `Quản lý Sinh viên`: `top: 216px`
    - 📊 `Học phần & Điểm số`: `top: 258px`
    - 📑 `Hợp đồng Học phí`: `top: 319px`
    - 📈 `Thống kê & Xếp hạng`: `top: 362px`
    - 🖥️ `Giám sát Cụm 4 Node`: `top: 405px`
  - **Tọa độ icon menu:** Cố định tại `left: 18px`, các mức `top: 148px, 198px, 248px, 298px, 348px, 398px`.
  - **Khung nền Active Tab:** Kích thước cố định `width: 228px, height: 48px, left: 0px`. Bám đúng mục active của trang tương ứng: Trang 1 (`top: 190px`), Trang 2 (`top: 240px`), Trang 3 (`top: 290px`), Trang 4 (`top: 340px`), Trang 5 (`top: 390px`).
- **Bảng Màu Sáng Chuẩn Của Vertical Menu (Light Modern Dashboard Theme - Đồng bộ 100% trên cả 5 trang):**
  - **Nền Menu Dọc (Sidebar Background):** Màu nền sáng dịu hiện đại `#F8FAFC` (Slate 50) có đường viền phải thanh mảnh `#E2E8F0` (Asset ID: `MAHYckZze4s`), hài hòa tuyệt đối với nền sáng của tổng thể website trên toàn bộ 5 trang.
  - **Khung Active Tab:** Tông màu nền sáng trang nhã `#EEF2F6` kết hợp dải nhấn màu xanh dương `#2563EB` ở cạnh trái (Asset ID: `MAHYcsDICJk`).
  - **Màu chữ Tiêu đề Hệ thống:** `#0F172A` (Slate 900 đậm, tương phản cao, rõ ràng sắc nét).
  - **Màu chữ Menu Đang Chọn (Active):** `#2563EB` (Primary Blue, font-weight: bold).
  - **Màu chữ Menu Bình Thường (Inactive):** `#334155` (Slate 700 đậm, dễ đọc trên nền sáng, font-weight: normal).
- **Chuẩn Hóa Header Topbar:**
  - **Cụm chọn ngôn ngữ `VI | EN`:** Cố định tuyệt đối tại `top: 22px, left: 1138px, width: 41px` trên cả 5 trang.
  - **Hồ sơ Quản trị viên:** `Admin` (`top: 22px - 25px, left: 1246px - 1280px`) và nhãn phụ `Quản trị viên` (`top: 38px - 42px`).
  - **Thanh điều hướng Breadcrumb:** `top: 18px - 27px, left: 264px - 286px` (ví dụ: `Trang chủ > Quản lý Sinh viên`).
- **Nguyên tắc Độc lập Trách nhiệm (Single Responsibility Pages):**
  1. **Trang 1: Quản lý Sinh viên (`/students`):** Tập trung 100% vào hồ sơ sinh viên, lọc khoa, tìm kiếm MSSV, phân trang, thêm/sửa sinh viên.
  2. **Trang 2: Tra cứu Điểm & Học vụ (`/grades`):** Bảng điểm học kỳ, tra cứu điểm nhanh (ứng dụng Read-Through Cache Redis để tăng tốc độ truy vấn `< 1ms`).
  3. **Trang 3: Quản lý Hợp đồng Học phí & Tài chính (`/contracts`):** Dữ liệu tài chính giao dịch nghiêm ngặt ghi nhận trực tiếp vào YugabyteDB (ACID). **TUYỆT ĐỐI KHÔNG** đặt huy hiệu cache hay thông số kỹ thuật bộ đệm lên trang này.
  4. **Trang 4: Giám sát Cụm 4 Node Vật lý (`/cluster`):** Trang riêng biệt hiển thị 4 thẻ trạng thái của 4 máy cá nhân (`Node 1..4`, IP Tailscale, vai trò YSQL/DocDB Raft Leader/Follower, Redis Master/Replica/Sentinel, nút giả lập rút mạng kiểm tra chịu lỗi).
  5. **Trang 5: Thống kê & Bảng xếp hạng (`/analytics`):** Thống kê lượt truy cập thời gian thực (Redis Counter `INCR`), người dùng trực tuyến (`SET`), và Bảng xếp hạng Top GPA sinh viên (`ZSET Leaderboard`).

## 6. Cluster Setup Operational Rules (Tailscale & Multi-Node)

- **Tailscale on WSL:** Install Tailscale directly inside WSL (`curl -fsSL https://tailscale.com/install.sh | sh` & `sudo service tailscaled start && sudo tailscale up`). Do not rely on Windows host NAT unless mirrored networking is configured.
- **Master Node (Node 1) Launch Rule:** Always use `--advertise_address=<NODE1_TAILSCALE_IP>`. On macOS, always add `--webserver_port=7001` to prevent conflict with macOS AirPlay Receiver on port 7000.
- **Secondary Nodes (Node 2..4) Join Rule:** Always verify port 7100 reachable with `nc -zv <MASTER_IP> 7100`. Always clean old data (`rm -rf ~/yugabyte-data/* ~/var/data/*`) before running `yugabyted start --advertise_address=<MY_IP> --join=<MASTER_IP>`.
- **Identical Versions:** All machines MUST run the exact same YugabyteDB version (e.g. `2026.1.2.0`).
- **Redis Master-Replica & Sentinel Rule:** Master on macOS (`100.70.94.89`) must bind `0.0.0.0` and disable `protected-mode`. Windows WSL 2 nodes configure `replicaof 100.70.94.89 6379`. Detailed setup commands are maintained in [`REDIS_SETUP_GUIDE.md`](file:///Users/nhanmai/Documents/Master%20program/Advantage%20Database/project/REDIS_SETUP_GUIDE.md).

## 7. Canva MCP Integration & Active Project Design Assets

- **Active Web Application UI Design on Canva (Desktop 1920x1080):**
  - **Design ID:** `DAHYcLwTldk`
  - **Canva URL:** https://canva.link/4c1ndjc54rymxuk
  - **Loại thiết kế:** Website / Desktop Web Dashboard (1920x1080). Gồm 5 trang nghiệp vụ độc lập, menu dọc bên trái, giao diện Tiếng Việt mặc định, và trang giám sát 4 Node riêng biệt.
- **Active Presentation Deck Design on Canva (Báo cáo Thuyết trình):**
  - **Design ID:** `DAHYcDdH3qs`
  - **Canva URL:** https://canva.link/lypdsb04xv3yto5
  - **Loại thiết kế:** Slide Presentation (16:9). Dùng cho báo cáo thuyết trình cuối kỳ trước hội đồng/giảng viên.
- **Canva MCP Server Setup:**
  - Configured in `~/.gemini/config/mcp_config.json`:
    ```json
    {
      "mcpServers": {
        "canva": {
          "command": "npx",
          "args": ["-y", "canva-mcp", "serve"]
        }
      }
    }
    ```
  - Authenticated via local Canva OAuth credentials (`canva-mcp login`).
  - Khi người dùng yêu cầu chỉnh sửa, xem hoặc xuất bản giao diện Web UI, agent **BẮT BUỘC** sử dụng Design ID `DAHYcLwTldk` (hoặc `DAHYcDdH3qs` nếu liên quan đến slide thuyết trình).

## 8. Backend API JSON Contract (applies to ALL agents: Antigravity, Codex, Cursor)

- Backend is Java 21 + Spring Boot in `project/backend/`. The request/response JSON structure is defined in `project/docs/API_JSON_CONTRACT.md` and is **mandatory** for every REST endpoint.
- Read that file before creating or changing any controller, DTO, or exception handler. Update it in the same change as any endpoint change.
- Core rules: response envelope `{success, data|error, meta?, traceId, timestamp}`; `camelCase` fields; ISO-8601 dates; integer VND money; paged lists `{items,page,size,totalItems,totalPages}`; DTOs only (never JPA entities); no cache info on `/api/contracts/**`.
- This section lives in `AGENTS.md` (read by Antigravity and Codex, also supported by Cursor). Agent-specific copies: `.agents/rules/api-json-contract.md` (Antigravity) and `.cursor/rules/api-json-contract.mdc` (Cursor). Keep all three in sync.

## 9. Full-Stack Application Architecture & Migration Flags

- **Backend (`project/backend/`):**
  - Built with **Java 21** + **Spring Boot 3.3.5**, **Flyway**, **Spring Data JPA**, and **Spring Data Redis (Lettuce)**.
  - **Per-Node Binding (`APP_NODE_ID=1..4`):** Each physical node runs its own Spring Boot backend instance bound to its local YugabyteDB (`<local_node_ip>:5433`) and local Redis (`<local_node_ip>:6379`) via `ClusterNodeProperties`, with automatic JDBC failover (`load-balance=true`) across all 4 nodes (`NODE1_IP..NODE4_IP`).
  - **Controlled Database Migration & Seed Flags:**
    - `APP_MIGRATION_ENABLED` (`app.migration.enabled`, default `false`): Controls whether Flyway runs `V1__init_schema.sql` (`classpath:db/migration`).
    - `APP_SEED_INITIAL_DATA` (`app.migration.seed-initial-data`, default `false`): When `true` alongside `APP_MIGRATION_ENABLED=true`, appends `classpath:db/seed` (`V2__seed_initial_data.sql`) to Flyway locations and triggers `RedisDataSeeder` on startup to populate Redis ZSET leaderboards (`leaderboard:gpa:HK1-2025-2026`), counters (`analytics:visits:total`, `analytics:visits:hll`), and online presence (`presence:online:users`).
  - **Launch Command (Node 1 Master with Migration & Seed enabled):**
    ```bash
    cd project/backend
    JAVA_HOME=$(/usr/libexec/java_home -v 21) \
    APP_NODE_ID=1 \
    APP_MIGRATION_ENABLED=true \
    APP_SEED_INITIAL_DATA=true \
    mvn spring-boot:run
    ```
  - **Launch Command (Worker Nodes 2..4 without duplicate migration):**
    ```bash
    cd project/backend
    APP_NODE_ID=2 \
    APP_MIGRATION_ENABLED=false \
    APP_SEED_INITIAL_DATA=false \
    mvn spring-boot:run
    ```
- **Frontend (`project/frontend/`):**
  - Built with **React 18 + TypeScript + Vite + Tailwind CSS** (`port 5173`), proxying `/api` to `http://localhost:8080`.
  - Faithfully implements the 5-page Canva Desktop Dashboard (`DAHYcLwTldk`) with pixel-accurate sidebar coordinates, bilingual `VI | EN` switch, and real-time node switching.
  - **Launch Command:**
    ```bash
    cd project/frontend
    npm install
    npm run dev
    ```

## 10. Flyway Database Migration Versioning Rule (applies to ALL agents: Antigravity, Codex, Cursor)

- **Never modify existing Flyway migration files in-place:** Do NOT edit `V1__init_schema.sql`, `V2__seed_initial_data.sql`, or any previously committed migration in `project/backend/src/main/resources/db/migration/` or `project/backend/src/main/resources/db/seed/`. Editing an existing file causes a Flyway checksum mismatch on already-initialized databases and prevents changes from applying.
- **Always create a new migration file with a unique version name:** Place every new schema, trigger, stored procedure, or seed change in a new file with a unique, monotonically increasing version name (`V<next_version>__<short_description>.sql`, e.g., `V3__hd_hoc_phi_strict_id_hk.sql` or timestamped `V202611200014__<description>.sql`) under `project/backend/src/main/resources/db/migration/`.
- **Keep rule files in sync:** Mirror this rule in `.agents/rules/flyway-migration-versioning.md` (Antigravity) and `.cursor/rules/flyway-migration-versioning.mdc` (Cursor).

## 11. No Hardcoded Configuration / Externalized Properties Rule (applies to ALL agents: Antigravity, Codex, Cursor)

- **Never hardcode infrastructure or environment settings in source code:** Do NOT hardcode IP addresses (Tailscale `100.x.y.z`, LAN, or VPS IPs), hostnames, ports, database names, credentials/passwords, or environment-specific URLs in Java, TypeScript, or application source files.
- **Always externalize to property/config files:** Store all environment and cluster configuration in `project/backend/src/main/resources/application.yml`, `project/config/cluster_nodes.env`, or frontend `.env` files using environment variable overrides (`${ENV_VAR:default}`).
- **`@ConfigurationProperties` classes:** Keep configuration fields uninitialized (no hardcoded IP/host/port/credential literal defaults in Java). Validate required settings with `@Validated` and Jakarta Bean Validation annotations (`@NotBlank`, `@Positive`).
- **Keep rule files in sync:** Mirror this rule in `.agents/rules/no-hardcoded-config.md` (Antigravity) and `.cursor/rules/no-hardcoded-config.mdc` (Cursor).

## 12. No Duplicate or Numbered-Copy Source Files (applies to ALL agents: Antigravity, Codex, Cursor)

- **Never create duplicate, backup, or numbered-copy files:** Do NOT create files with numeric or copy suffixes (e.g., `AuthController 2.java`, `App copy.tsx`, `*.bak`, `*.orig`, `*_old.*`, or filenames containing ` 2`, ` 3`, ` copy`) anywhere in `project/`.
- **Edit canonical files in-place:** Always modify the existing source/config file directly and rely on Git for version history (the only exception for creating new versioned files is Flyway SQL migrations under Section 10).
- **Clean up OS/iCloud conflict duplicates immediately:** If macOS Finder/iCloud sync produces conflict copies (such as `* 2.java`) in source trees (`project/backend/src/`, `project/frontend/src/`, etc.), verify they are duplicates and delete them before building or committing—duplicate `.java` classes break Maven compilation.
- **Keep rule files in sync:** Mirror this rule in `.agents/rules/no-duplicate-files.md` (Antigravity) and `.cursor/rules/no-duplicate-files.mdc` (Cursor).

## 13. AGY CLI Integration Sandbox & SQL Prohibition Rule (applies to ALL agents: Antigravity, Codex, Cursor)

- **Dedicated `project/agent-api/agy/` working boundary:** `agy` CLI sessions invoked in `project/agent-api/agy/` (either manually or by the internal Python Agent API `project/agent-api/app.py`) MUST NOT create, edit, move, rename, or delete any file outside `project/agent-api/agy/`, and MUST NOT modify guardrail files (`project/agent-api/agy/AGENTS.md`, `project/agent-api/agy/response-schema.json`, `project/agent-api/agy/.agents/**`).
- **Prohibited SQL execution:** `agy` sessions in `project/agent-api/agy/` MUST NOT execute (or write runnable SQL scripts containing) DDL or destructive SQL statements: `ALTER`, `CREATE`, `DELETE`, `DROP TABLE`, `DROP DATABASE`, `DROP SCHEMA`, `DROP INDEX`, `DROP VIEW`, `DROP FUNCTION`, `DROP PROCEDURE`, `DROP TRIGGER`, `TRUNCATE`, `GRANT`, `REVOKE`, or direct database/container CLIs (`ysqlsh`, `psql`, `mysql`, `sqlite3`, `flyway`, `docker exec`).
- **Backend LLM-only mode & confirmation cards:** Spring Boot calls the LLM exclusively via `RemoteAgyLlmClient` over HTTP to the internal Python Agent API (`project/agent-api/app.py`), which sets `AGY_BACKEND_LLM_ONLY=1` so `project/agent-api/agy/.agents/hooks.json` (`pre_tool_guard.py`) fail-closed denies all file-write and shell tools and `agy` only emits structured JSON `{reply, toolCalls}`, while all DB reads/writes run through Spring Boot's allowlisted `AgentToolRegistry` with human **Confirm / Cancel** before any mutation.
- **Keep rule files in sync:** Mirror this rule in `.agents/rules/agy-sandbox-guardrails.md` (Antigravity) and `.cursor/rules/agy-sandbox-guardrails.mdc` (Cursor).

## 14. Redis Snapshot Sync Coverage for All Database Tables (applies to ALL agents: Antigravity, Codex, Cursor)

- **All YugabyteDB domain tables must be synced to Redis:** `AgentRedisSyncScheduler` (`project/backend/src/main/java/vn/edu/ctu/distributed/agent/AgentRedisSyncScheduler.java`) MUST snapshot **every** domain table in YugabyteDB (excluding Flyway internal metadata `flyway_schema_history`) into Redis under `agent:snapshot:*` (`AgentSnapshotModels`) so AI Agent queries never touch YugabyteDB.
- **Mandatory update on schema changes:** Whenever a Flyway migration (`project/backend/src/main/resources/db/migration/*.sql`) adds, splits, renames, or alters a database table or column, you MUST update `AgentSnapshotModels`, `AgentRedisSyncScheduler` (including `AgentSnapshotMeta`), `AgentRedisQueryService`, and `AgentRedisSyncAndQueryTest` in the **same change** so no table is left unsynced or mapped to stale columns.
- **Never sync credentials or secrets into Redis snapshots:** When syncing auth/account tables (`nguoi_dung`, `quan_tri_vien`, etc.), explicitly project safe DTO fields (`id`, `username`, `fullName`, `email`, `role`, `status`, timestamps) and **NEVER** serialize password hashes, raw passwords, or auth tokens (`mat_khau_hash`, `mat_khau`, `passwordHash`) into Redis.
- **Keep rule files in sync:** Mirror this rule in `.agents/rules/redis-sync-all-tables.md` (Antigravity) and `.cursor/rules/redis-sync-all-tables.mdc` (Cursor).
