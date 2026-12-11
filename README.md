# Distributed Academic & Student Management System

> **Hệ Thống Quản Lý Học Vụ & Sinh Viên Phân Tán (`CTH574T` — v1.0.0)**  
> A 4-node polyglot distributed academic & student management platform powered by **YugabyteDB (YSQL)** and **Redis / Redis Sentinel**, paired with a **Spring Boot 3.3.5 (Java 21)** backend, a **React 18 + TypeScript** dashboard, and a sandboxed **AI Academic Assistant**.

---

## Documentation Index

| Document | Description |
| :--- | :--- |
| [API JSON Contract](docs/API_JSON_CONTRACT.md) | Mandatory request/response envelope, pagination, DTO, and error specifications |
| [Course Offering Migration](docs/COURSE_OFFERING_MIGRATION.md) | Separation of course catalog (`hoc_phan`) and semester offerings (`hoc_ky_hoc_phan`) |
| [CTU Seed Data](docs/CTU_SEED_DATA.md) | Provenance and summary of Can Tho University seed data (10 units, 20 lecturers, 80 courses, 30 students) |
| [Deployed Smoke Tests](tests/deployed/README.md) | Deployed endpoint smoke test usage and QA matrix |
| [AGY Sandbox Rules](agent-api/agy/AGENTS.md) | Directory boundary, SQL prohibition, and LLM-only sandbox rules |

---

## 1. AI Academic Assistant

The system includes a collapsible **AI Academic Assistant** side panel integrated directly into the dashboard. It enables natural-language queries across students, courses, grades, tuition contracts, academic years, analytics, and cluster health, while enforcing strict **zero-impact database reads**, **human-in-the-loop write approvals**, **tool sandbox guardrails**, and **business-only confidentiality**.

### 1.1. Architecture & Request Lifecycle

```mermaid
flowchart LR
    UI["Frontend: AgentSidePanel<br/>(useAgentChat + Excel Export)"] -->|"/api/agent/chat<br/>/api/agent/actions/execute"| CTRL["Spring Boot: AgentController"]
    CTRL --> ORCH["AgentOrchestratorService<br/>(Stateless Bounded Loop, max 5 iters)"]
    ORCH -->|"HTTP POST /api/agy/complete"| GW["Python Gateway: agent-api/app.py<br/>(127.0.0.1:8090)"]
    GW -->|"AGY_BACKEND_LLM_ONLY=1<br/>+ pre_tool_guard.py"| LLM["agy CLI Sandbox / Gemini API<br/>(JSON {reply, toolCalls})"]
    ORCH -->|"Read Tools (auto-execute)"| REG["AgentToolRegistry"]
    REG -->|"100% Snapshot Reads"| REDIS[("Redis<br/>agent:snapshot:*")]
    SYNC["AgentRedisSyncScheduler<br/>(Every 5s after ApplicationReady)"] -->|"Snapshot + Strip Secrets"| REDIS
    SYNC -->|"Read Domain Tables"| YB[("YugabyteDB YSQL<br/>RF=3")]
    ORCH -->|"Write Proposals -> PendingActionDto"| UI
    UI -->|"User Clicks Confirm"| CTRL
    CTRL -->|"Validated Mutation"| YB
```

**How a chat turn works (`AgentOrchestratorService`):**
1. The frontend (`frontend/src/components/AgentSidePanel.tsx`, `frontend/src/hooks/useAgentChat.ts`) sends the active tab context and conversation history (trimmed to `maxHistoryMessages`, default `20`) to `POST /api/agent/chat` on `AgentController`.
2. `AgentOrchestratorService` runs a bounded stateless orchestration loop (up to `maxToolIterations`, default `5`), forwarding the conversation and allowlisted tool definitions to `RemoteAgyLlmClient`, which communicates over HTTP with the internal Python gateway (`agent-api/app.py`, bound to `127.0.0.1:8090` by default).
3. **Read tools** are executed automatically against Redis snapshots and fed back into the LLM loop so the assistant can synthesize multi-step answers.
4. **Write tools** are **never** executed automatically. Instead, `AgentToolRegistry` validates the proposed arguments, builds a `PendingActionDto` preview, and returns it to the UI as an interactive **Confirmation Card** (or opens a pre-filled form modal). Mutations only commit to YugabyteDB when the user explicitly confirms via `POST /api/agent/actions/execute`.

### 1.2. Zero-DB-Impact Redis Snapshot Engine

To guarantee that AI chat queries never place read load on YugabyteDB:
- **`AgentRedisSyncScheduler`** (`backend/.../agent/AgentRedisSyncScheduler.java`) runs every **5 seconds** (`app.agent.sync-interval-ms: 5000`), gated by `ApplicationReadyEvent` so background sync never races Flyway startup migrations.
- It snapshots all YugabyteDB domain tables into Redis under `agent:snapshot:*` keys defined in `AgentSnapshotModels` (`departments`, `students`, `courses`, `grades`, `contracts`, `academic_years`, `semesters`, `semester_students`, `semester_courses`, `teachers`, `users`, `admins`, `cluster_nodes`, plus `meta`).
- **Secret Stripping:** When syncing account tables (`users`, `admins`), password hashes, raw passwords, and tokens are explicitly excluded from Redis snapshots.
- **`AgentRedisQueryService`** holds **zero** JPA repositories, `DataSource`, or `JdbcTemplate` dependencies—every AI read tool executes purely in Redis.

### 1.3. Allowlisted Tool Registry (`AgentToolRegistry`)

The assistant only operates through **25 allowlisted tools**:

#### Read-Only Tools (15 — Auto-Executed from Redis)

| Domain | Tools |
| :--- | :--- |
| **Students & Faculties** | `list_departments`, `get_student_summary`, `search_students`, `get_student_detail` |
| **Courses & Grades** | `list_courses`, `get_course_grades`, `get_student_transcript` |
| **Tuition & Calendar** | `get_contract_summary`, `search_contracts`, `calculate_tuition`, `list_academic_years` |
| **Analytics & Cluster** | `get_analytics_stats`, `get_online_users`, `get_gpa_leaderboard`, `get_cluster_nodes` |

#### Write / Mutation Tools (10 — Human-in-the-Loop Confirmation Cards)

| Domain | Tools |
| :--- | :--- |
| **Students** | `create_student`, `update_student`, `delete_student` |
| **Courses & Grades** | `create_course`, `update_grade` |
| **Tuition Contracts** | `create_contract`, `update_contract`, `update_contract_payment` |
| **Calendar & Cluster** | `create_academic_year`, `simulate_node_failure` |

### 1.4. Security Guardrails & Confidentiality Policy

- **LLM-Only Execution Mode (`AGY_BACKEND_LLM_ONLY=1`):** When `agent-api/app.py` invokes the `agy` CLI inside `agent-api/agy/`, the `PreToolUse` hook (`agent-api/agy/.agents/hooks.json` -> `pre_tool_guard.py`) fail-closed denies all local shell and file-modification tools, constraining output to the JSON schema in `agent-api/agy/response-schema.json` (`{"reply": "...", "toolCalls": [...]}`).
- **Sandbox & SQL Prohibition (`agent-api/agy/AGENTS.md`):** Prohibits editing files outside `agent-api/agy/`, running database/container CLIs (`ysqlsh`, `psql`, `mysql`, `sqlite3`, `flyway`, `docker`), or generating destructive/DDL SQL (`ALTER`, `CREATE`, `DELETE`, `DROP`, `TRUNCATE`, `GRANT`, `REVOKE`).
- **Strict Business-Only Policy (`BUSINESS_ONLY_POLICY` in `agent-api/app.py`):** Restricts the assistant strictly to academic and business topics (students, faculties, courses, grades, GPA, tuition, academic years, analytics) and instructs it to decline questions about internal architecture, tech stack, databases, IPs, ports, SQL schemas, or source code.

### 1.5. Frontend Side Panel & Excel Export

- **Resizable Workspace Panel (`AgentSidePanel.tsx`):** Persists panel width (`340px–900px`), displays Vietnamese starter prompts, parses rich Markdown tables (`agentMessageMarkdown.ts`), and shows collapsible tool-call execution traces (`READ` vs. `WRITE_PROPOSED`).
- **One-Click Excel (`.xlsx`) Export (`excelExport.ts`):** Any tabular `exportDatasets` returned by read tools can be exported client-side into a formatted multi-sheet `.xlsx` workbook with sanitized sheet names, numeric type detection, and date-stamped filenames.

---

## 2. Core Business Logic & Domain Rules

### 2.1. Academic Year & Semester Calendar (`SemesterCalendar`)

An academic year labeled `Y - (Y+1)` runs entirely within calendar year `Y` (`backend/.../common/SemesterCalendar.java`):
- **`HK1` (Semester 1):** `15/01/Y` to `30/05/Y`
- **`HK2` (Semester 2):** `15/06/Y` to `15/12/Y`

**Scheduling invariants:**
- Course registration opens automatically on the **semester start date** (no separate registration-start column is stored).
- A course offering's `startDate` **must** fall inside its semester window (`[window.start, window.end]`).
- A course offering's `endDate` **must** be on or after `startDate` and **may spill** past the semester end into the next calendar year.

### 2.2. Subject Catalog, Semester Offerings & Course Lifecycle

To support reusable curricula across multiple semesters and instructors (see [Course Offering Migration](docs/COURSE_OFFERING_MIGRATION.md)):
- **Subject Catalog (`hoc_phan`):** Stores canonical course metadata (`ma_hoc_phan`, `ten_hoc_phan`, `so_tin_chi`, `id_khoa`).
- **Semester Course Offerings (`hoc_ky_hoc_phan`):** Stores term-specific openings keyed by composite primary key `(id_hoc_ky, id_giang_vien, ma_hoc_phan)` with instructor assignment, schedule dates, enrollment count, status, and grade weights.

**Dynamic Course Lifecycle (`Course.computeStatus(LocalDate now)`):**

```mermaid
stateDiagram-v2
    [*] --> REGISTRATION: Offering created before startDate
    REGISTRATION --> STARTED: now >= startDate & lecturer assigned
    REGISTRATION --> CANCELLED: now >= startDate & no lecturer assigned
    REGISTRATION --> CANCELLED: now > startDate + 14 days & enrolledCount < 5
    STARTED --> CANCELLED: now > startDate + 14 days & enrolledCount < 5
    STARTED --> COMPLETED: now >= endDate
    REGISTRATION --> COMPLETED: now >= endDate
    REGISTRATION --> CANCELLED: Manual cancellation
    STARTED --> CANCELLED: Manual cancellation
```

Key operational rules (`AppConstants` & `Course.java`):
- **Registration Eligibility (`canRegister`):** Registration is open from the semester start date up to **`startDate + 14 days`** (`REGISTRATION_GRACE_PERIOD_DAYS = 14`), provided the offering is not `CANCELLED` or `COMPLETED`, has not passed `endDate`, and (once `now >= startDate`) has an assigned lecturer.
- **Auto-Cancellation Rules:**
  1. Reaching `startDate` (`now >= startDate`) with no assigned lecturer (`null`, blank, or `"Chưa phân công"`).
  2. Passing the 14-day grace period (`now > startDate + 14 days`) with fewer than **5** enrolled students (`MIN_ENROLLED_STUDENTS_TO_START = 5`).
- **Completion Precedence:** Once `now >= endDate`, the status resolves to `COMPLETED` so finished courses are never retroactively auto-cancelled.
- **Immutability:** `COMPLETED` and `CANCELLED` offerings cannot be edited or registered into.

### 2.3. Grading Engine, Weight Recalculation & GPA

Implemented across `GradeCalculator`, `GradeService`, and PL/pgSQL stored procedure `sp_calculate_student_gpa`:
- **Per-Offering Grade Weights:** Each semester offering stores integer percentage weights (`ti_le_qt` for midterm, `ti_le_thi` for final) that must sum to `100` (default: **`40%` midterm / `60%` final**). Updating weights on an offering automatically recalculates `totalScore`, `letterGrade`, and `academicRank` for all `DRAFT` and `SAVED` enrollments in that offering, then recomputes student GPAs.
- **Total Score Formula (10-point scale, rounded to 1 decimal place `HALF_UP`):**
  $$\text{totalScore} = \frac{\text{midtermScore} \times \text{midtermWeight} + \text{finalScore} \times \text{finalWeight}}{100}$$
- **Letter Grade Scale (`GradeService.computeLetterGrade`):**

| 10-Point Score | Letter Grade | Academic Rank (`computeAcademicRank`) |
| :--- | :---: | :--- |
| `>= 9.0` | `A` | Xuất sắc |
| `8.5 – 8.9` | `A` | Giỏi |
| `8.0 – 8.4` | `B+` | Giỏi |
| `7.8 – 7.9` | `B+` | Khá |
| `7.0 – 7.7` | `B` | Khá |
| `6.3 – 6.9` | `C+` | Trung bình Khá |
| `5.5 – 6.2` | `C` | Trung bình |
| `5.0 – 5.4` | `D` | Trung bình |
| `4.0 – 4.9` | `D` | Yếu |
| `< 4.0` | `F` | Yếu |

- **Credit-Weighted GPA (4.0 scale) & Cache Synchronization:**
  - `sp_calculate_student_gpa` computes each student's credit-weighted GPA on a `4.0` scale across enrolled courses and updates `sinh_vien.gpa`.
  - Grade updates follow a **Read-Through & Write-Invalidate** pattern: `/api/grades/**` caches reads in Redis (`meta.source = REDIS | YUGABYTE`) and invalidates affected cache keys + updates the Redis GPA Leaderboard (`ZSET`) whenever grades or weights change.

### 2.4. Tuition Contracts & ACID Financial Rules (`ContractService`)

Tuition finance enforces strict transactional integrity directly against **YugabyteDB**—`/api/contracts/**` **never** reads from or exposes Redis cache metadata:
- **Credit-Based Fee Calculation:** Tuition defaults to **`2,000,000 VND / credit`** (`AppConstants.TUITION_PRICE_PER_CREDIT`, fallback `3` credits per course). `syncContractForStudentAndSemester` automatically sums credits across all non-cancelled course enrollments for a student in a term.
- **Financial Invariants (Service + DB Check Constraint `V7`):**
  - All monetary values are stored as integer VND.
  - `paidAmount + scholarshipDeduction <= tuitionAmount` is strictly enforced.
  - Remaining balance: `amountDue = tuitionAmount - scholarshipDeduction - paidAmount`.
- **Due Date & Auto-Derived Payment Status (`ContractService.resolvePaymentStatus`):**
  - Contract `dueDate` is derived from `SemesterCalendar.endOf(semester)`.
  - Status transitions automatically:
    - `PAID`: `paidAmount + scholarshipDeduction >= tuitionAmount`
    - `OVERDUE`: unpaid balance remaining and `LocalDate.now().isAfter(dueDate)`
    - `PARTIAL`: `paidAmount > 0` and not overdue
    - `PENDING`: `paidAmount == 0` and not overdue

### 2.5. Students, Faculties, Authentication & Live Analytics

- **Students & Faculties (`StudentService`):**
  - 10 CTU colleges/faculties (`khoa`) distributed across Cluster Nodes `1..4` via `node_co_so` affinity.
  - Student academic statuses: `ACTIVE`, `ON_LEAVE`, `GRADUATED`, with cohort ID generation (`/api/students/next-id`) following CTU conventions (`B21`–`B24`, `M25`).
- **Authentication & User Management (`AuthController`, `UserController`):**
  - `POST /api/auth/login` and `GET /api/auth/me` issue Bearer UUID tokens stored in Redis (`auth:session:<token>`, 12-hour TTL) with an in-memory fallback map.
- **Real-Time Analytics & Cluster Telemetry (`AnalyticsController`, `ClusterWebSocketHandler`):**
  - Redis `INCR` counters, `HyperLogLog` unique visitor counts, online presence tracking, and `ZSET` GPA leaderboards.
  - WebSocket telemetry (`ClusterWebSocketHandler`) broadcasts node states and live access hits every 4 seconds.

---

## 3. Tech Stack & Repository Layout

| Layer | Technology |
| :--- | :--- |
| **Backend** | Java 21, Spring Boot 3.3.5, Spring Data JPA, Spring Data Redis (Lettuce), Spring WebSocket, Flyway, Maven |
| **Frontend** | React 18.3, TypeScript 5.6, Vite 5.4, Tailwind CSS 3.4, Lucide React |
| **AI Gateway** | Python 3 (`ThreadingHTTPServer` / optional FastAPI + Uvicorn), `agy` CLI sandbox / Gemini API |
| **Databases** | YugabyteDB (YSQL `:5433`, DocDB Raft `RF=3`), Redis (`:6379`) + Redis Sentinel (`:26379`) |

```text
.
├── agent-api/          # Python AI gateway (app.py), agy sandbox & PreToolUse guardrails
├── backend/            # Java 21 / Spring Boot 3.3.5 API, Flyway V1–V18 migrations, tests
├── config/             # Cluster node environment config (cluster_nodes.env)
├── docs/               # API JSON contract, course offering migration, CTU seed dataset docs
├── frontend/           # React 18 + TypeScript + Vite dashboard & AI AgentSidePanel
├── scripts/            # Seed SQL generator & calendar utilities
├── sql/                # Reference YugabyteDB DDL, seed data, and backfill scripts
└── tests/deployed/     # PowerShell smoke test suite for deployed endpoints
```

---

## 4. Quick Start & Verification

### Run Backend (Master Node 1 with Flyway Migration & CTU Seed)
```bash
cd backend
APP_NODE_ID=1 APP_MIGRATION_ENABLED=true APP_SEED_INITIAL_DATA=true mvn spring-boot:run
```
> For worker nodes (`2..4`), set `APP_NODE_ID=2..4`, `APP_MIGRATION_ENABLED=false`, and `APP_SEED_INITIAL_DATA=false` to avoid duplicate migrations.

### Run Frontend
```bash
cd frontend
npm install
npm run dev
```

### Run AI Agent Gateway (Optional — Required for Live AI Chat)
```bash
cd agent-api
python3 app.py
```
Key backend AI configuration environment variables (`backend/src/main/resources/application.yml`):
- `APP_AGENT_PROVIDER` (default: `agy-remote`)
- `AGY_REMOTE_URL` (default: `http://127.0.0.1:8090`)
- `AGY_MODEL` (default: `gemini-4-hydrogen-low`)
- `APP_AGENT_SYNC_ENABLED` / `APP_AGENT_SYNC_INTERVAL_MS` (default: `true` / `5000`)

### Run Tests
```bash
# Backend unit & integration tests (11 test suites)
cd backend && mvn test

# Python AI gateway tests
cd agent-api && python3 -m unittest test_app.py

# Pre-tool sandbox guard tests
cd agent-api/agy/.agents/scripts && python3 -m unittest test_pre_tool_guard.py
```
