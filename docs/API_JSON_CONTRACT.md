# API JSON Contract (Request / Response Structure)

Single source of truth for every REST endpoint of the Spring Boot backend (`project/backend/`).
All agents (Antigravity, Codex, Cursor) and all humans MUST follow it. If an endpoint needs a deviation, update this file first.

## 1. General conventions

| Topic                     | Rule                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Base path                 | `/api` (no version prefix for now)                                                                                                                                       |
| Content type              | `application/json; charset=utf-8` for requests and responses                                                                                                             |
| Field naming              | `camelCase` in JSON (DB columns stay `snake_case`)                                                                                                                       |
| Dates                     | `date`: `YYYY-MM-DD`; `timestamp`: ISO-8601 UTC, e.g. `2026-10-24T04:57:03Z`                                                                                             |
| Money                     | VND as an integer-valued JSON number (e.g. `15000000`)                                                                                                                   |
| Scores / GPA              | JSON number, 2 decimals max (scores scale 0..10, GPA scale 0..4)                                                                                                         |
| IDs                       | `studentId` / `courseId` / `contractCode` are strings (e.g. `SV20210001`, `CS403`, `HDHP-2025-0001`); generated IDs (`enrollmentId`, `contractId`, `deptId`) are numbers |
| Enums                     | Upper snake case strings (`ACTIVE`, `ON_LEAVE`, `GRADUATED`, `PAID`, `PARTIAL`, `PENDING`, `OVERDUE`, `SAVED`, `DRAFT`)                                                  |
| Nulls                     | Omit fields that are not applicable; never send `null` for lists (use `[]`)                                                                                              |
| Unknown fields in request | Rejected with `400 VALIDATION_FAILED`                                                                                                                                    |
| Language                  | `Accept-Language: vi` (default) or `en`; localizes `error.message` only, never codes or field names                                                                      |
| Tracing                   | Every response carries `X-Trace-Id` header and `traceId` in the body; client may supply `X-Trace-Id`                                                                     |

## 2. Response envelope

### 2.1 Success

```json
{
  "success": true,
  "data": {},
  "meta": {},
  "traceId": "9f1c2b7e4a",
  "timestamp": "2026-10-24T04:57:03Z"
}
```

- `data`: object, array wrapper, or page object (see 2.3). `204` responses have no body.
- `meta`: optional. Only present on cached/measured endpoints (see 2.4).

### 2.2 Error

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Dữ liệu không hợp lệ",
    "details": [{ "field": "fullName", "message": "must not be blank" }]
  },
  "traceId": "9f1c2b7e4a",
  "timestamp": "2026-10-24T04:57:03Z"
}
```

| HTTP | `error.code`              | When                                                                                                     |
| ---- | ------------------------- | -------------------------------------------------------------------------------------------------------- |
| 400  | `VALIDATION_FAILED`       | Bean validation, malformed JSON, unknown field                                                           |
| 404  | `NOT_FOUND`               | Entity does not exist                                                                                    |
| 409  | `CONFLICT`                | Duplicate key, serialization conflict after retries (`40001`)                                            |
| 422  | `BUSINESS_RULE_VIOLATION` | Domain rule broken (e.g. score out of range)                                                             |
| 429  | `AGENT_RATE_LIMITED`      | Upstream `agy` CLI / Agent API quota or concurrency limit reached                                        |
| 502  | `AGENT_UPSTREAM_ERROR`    | Internal Agent API / `agy` CLI execution failure or invalid structured output                            |
| 503  | `AGENT_UNAVAILABLE`       | Internal Agent API unreachable (`AGY_REMOTE_URL`) or `agy` CLI / `project/agent-api/agy` sandbox missing |
| 504  | `AGENT_TIMEOUT`           | Internal Agent API / `agy` CLI invocation exceeded configured timeout                                    |
| 503  | `DB_UNAVAILABLE`          | YugabyteDB cluster unreachable                                                                           |
| 500  | `INTERNAL_ERROR`          | Anything else (never leak stack traces)                                                                  |

Redis failures are NOT errors: the request falls back to YugabyteDB and `meta.source` becomes `YUGABYTE`.

### 2.3 Page object

```json
{
  "success": true,
  "data": {
    "items": [],
    "page": 0,
    "size": 20,
    "totalItems": 2348,
    "totalPages": 118
  },
  "traceId": "...",
  "timestamp": "..."
}
```

Query params: `page` (0-based, default 0), `size` (default 20, max 100), `sort=field,asc|desc`.

### 2.4 `meta` for cache-aware endpoints

```json
"meta": { "source": "REDIS", "latencyMs": 0.7, "servedByNode": 1 }
```

- `source`: `REDIS` | `YUGABYTE`
- `servedByNode`: `APP_NODE_ID` of the backend instance (1..4)
- `/api/contracts/**` MUST NOT include cache information (finance data is always DB-direct).

## 3. Endpoint specifications (aligned with Canva UI `DAHYcLwTldk`)

### 3.1 Students & Departments (`/students` page)

`GET /api/departments` → `data`: `{ "items": [ { "deptId": 1, "deptCode": "CNTT", "deptName": "Công nghệ Thông tin", "facultyHead": "PGS.TS. Nguyễn Văn An", "baseNodeAffinity": 1 } ] }`

`GET /api/students/summary` → `data`: `{ "totalStudents": 2348, "activeStudents": 1892, "onLeaveStudents": 214, "graduatedStudents": 242 }`

`GET /api/students?deptId=1&status=ACTIVE&q=SV2021&page=0&size=20`

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "studentId": "SV20210001",
        "fullName": "Nguyễn Minh Anh",
        "dob": "2003-03-12",
        "gender": "FEMALE",
        "deptId": 1,
        "deptName": "Công nghệ Thông tin",
        "gpa": 3.65,
        "gpaTrend": 0.15,
        "academicStatus": "ACTIVE",
        "updatedAt": "2026-10-20T08:00:00Z"
      }
    ],
    "page": 0,
    "size": 20,
    "totalItems": 1,
    "totalPages": 1
  },
  "meta": { "source": "YUGABYTE", "latencyMs": 4.2, "servedByNode": 1 },
  "traceId": "...",
  "timestamp": "..."
}
```

`POST /api/students` request (→ `201`, body = created student, `Location` header set):

```json
{
  "studentId": "SV20210099",
  "fullName": "Trần Thị Bình",
  "dob": "2003-09-02",
  "gender": "FEMALE",
  "deptId": 1,
  "academicStatus": "ACTIVE"
}
```

`PUT /api/students/{studentId}` accepts the same fields except `studentId`. `DELETE /api/students/{studentId}` → `204`.

### 3.2 Courses, Transcript & Grade Management (`/grades` page)

#### Subject Catalog (Independent of Academic Year / Semester, Immutable Versioning)

`GET /api/subjects?deptId=1&q=CS403`

Returns active subject versions across all departments or filtered by `deptId` / `q`.

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "versionId": 12,
        "subjectCode": "CS403",
        "courseCode": "CS403_V2",
        "subjectName": "Cơ sở dữ liệu phân tán",
        "credits": 4,
        "deptId": 1,
        "deptName": "Công nghệ Thông tin",
        "midtermWeight": 40,
        "finalWeight": 60,
        "description": "Cập nhật từ 3 lên 4 tín chỉ",
        "version": 2,
        "active": true,
        "createdAt": "2026-12-04T16:40:00Z"
      }
    ]
  },
  "meta": { "source": "YUGABYTE", "latencyMs": 3.2, "servedByNode": 1 },
  "traceId": "...", "timestamp": "..."
}
```

`GET /api/subjects/{subjectCode}/versions` — returns `SubjectVersionHistoryResponse` (`subjectCode`, `currentVersion`, `versions[]`) ordered newest-first.

`POST /api/subjects` — creates a new subject (`v1`) with `courseCode = subjectCode`.

`PUT /api/subjects/{subjectCode}` — **immutable update**: deactivates the current active version (`active = false`) and inserts a new version `v{n+1}` with a new, non-overlapping `courseCode` (`ma_hoc_phan`, defaults to `<subjectCode>_V<version>` or validated custom `newCourseCode`), leaving all previous versions and linked `hoc_phan` / `diem_hoc_phan` records untouched.

Course JSON fields `startDate`, `endDate`, `cancelledDate`, and `status` are stored in `hoc_ky_hoc_phan`, keyed by `(id_hoc_ky, ma_hoc_phan)`, rather than in `hoc_phan`. Academic year label `Y - (Y+1)` runs inside calendar year `Y` only (`SemesterCalendar`: HK1=`15/01/Y`→`30/05/Y`, HK2=`15/06/Y`→`15/12/Y`). `registrationStartDate` in API responses is derived as that semester start and is not persisted. Only course `startDate` must fall inside the semester window; `endDate` may spill into the next calendar year (still ≥ start + 1 month). Existing course-ID endpoints operate on the offering whose `hoc_ky.ma_hoc_ky` matches `hoc_phan.hoc_ky`. Creating a course requires an existing exact semester code and creates the catalogue row and its offering in one transaction. An unknown semester returns 422 instead of falling back to semester ID 1. Updating or cancelling one offering must preserve the calendars and status of the other terms. Transcript and tuition filtering use each enrollment's own semester status.

For courses not already cancelled, `now >= endDate` yields `COMPLETED` before checking automatic cancellation for missing lecturers or fewer than five enrollments. Registration is closed on/after `endDate`, including when `startDate` is missing. Previously persisted `CANCELLED` remains terminal; the calculation does not automatically relabel existing cancellations whose cause is unknown.

`GET /api/courses?semester=2024%20-%20HK2&deptId=1&q=CS403`

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "courseId": "CS403",
        "courseName": "CSDL phân tán",
        "credits": 3,
        "semester": "2024 - HK2",
        "lecturerName": "TS. Nguyễn Văn An",
        "deptId": 1,
        "deptName": "Công nghệ Thông tin",
        "enrolledCount": 45
      }
    ]
  },
  "meta": { "source": "REDIS", "latencyMs": 0.5, "servedByNode": 1 },
  "traceId": "...",
  "timestamp": "..."
}
```

`GET /api/grades/course/{courseId}?semester=2024%20-%20HK2`

```json
{
  "success": true,
  "data": {
    "courseId": "CS403",
    "courseName": "CSDL phân tán",
    "credits": 3,
    "semester": "2024 - HK2",
    "lecturerName": "TS. Nguyễn Văn An",
    "items": [
      {
        "enrollmentId": 101,
        "studentId": "SV20210001",
        "fullName": "Nguyễn Minh Anh",
        "courseId": "CS403",
        "courseName": "CSDL phân tán",
        "semester": "2024 - HK2",
        "midtermScore": 7.5,
        "finalScore": 8.0,
        "totalScore": 7.8,
        "letterGrade": "B+",
        "academicRank": "Khá",
        "gradeStatus": "SAVED"
      }
    ]
  },
  "meta": { "source": "REDIS", "latencyMs": 0.6, "servedByNode": 1 },
  "traceId": "...",
  "timestamp": "..."
}
```

`GET /api/grades/{studentId}/transcript`

```json
{
  "success": true,
  "data": {
    "studentId": "SV20210001",
    "fullName": "Nguyễn Minh Anh",
    "gpa": 3.65,
    "semesters": [
      {
        "semester": "2024 - HK2",
        "courses": [
          {
            "enrollmentId": 101,
            "courseId": "CS403",
            "courseName": "CSDL phân tán",
            "credits": 3,
            "midtermScore": 7.5,
            "finalScore": 8.0,
            "totalScore": 7.8,
            "letterGrade": "B+",
            "academicRank": "Khá",
            "gradeStatus": "SAVED"
          }
        ]
      }
    ]
  },
  "meta": { "source": "REDIS", "latencyMs": 0.8, "servedByNode": 1 },
  "traceId": "...",
  "timestamp": "..."
}
```

`PUT /api/grades/{enrollmentId}` request (`totalScore`, `letterGrade`, `academicRank`, and `studentGpa` are computed server-side, never accepted):

```json
{ "midtermScore": 8.0, "finalScore": 9.5, "gradeStatus": "SAVED" }
```

Response `data`: the updated course row plus `"studentGpa": 3.72`, `"cacheInvalidated": true`.

### 3.3 Contracts (`/contracts` page, strictly NO cache info)

`GET /api/contracts/summary?semester=2024%20-%202025%20HK1`

```json
{
  "success": true,
  "data": {
    "totalReceivable": 28450000000,
    "totalCollected": 17820000000,
    "totalDebt": 9930000000,
    "totalScholarship": 700000000
  },
  "traceId": "...",
  "timestamp": "..."
}
```

`GET /api/contracts?semester=2024%20-%202025%20HK1&deptId=1&paymentStatus=PAID&q=HDHP&page=0&size=20`

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "contractId": 1,
        "contractCode": "HDHP-2025-0001",
        "studentId": "SV20210001",
        "fullName": "Nguyễn Minh Anh",
        "deptId": 1,
        "deptName": "Công nghệ Thông tin",
        "semester": "2024 - 2025 HK1",
        "tuitionAmount": 15000000,
        "scholarshipDeduction": 1500000,
        "paidAmount": 13500000,
        "amountDue": 0,
        "paymentStatus": "PAID",
        "dueDate": "2025-05-30",
        "contractDate": "2025-05-20T03:30:00Z",
        "updatedAt": "2025-05-20T03:30:00Z"
      }
    ],
    "page": 0,
    "size": 20,
    "totalItems": 1,
    "totalPages": 1
  },
  "traceId": "...",
  "timestamp": "..."
}
```

`POST /api/contracts` request:

```json
{
  "studentId": "SV20210001",
  "semester": "2024 - 2025 HK1",
  "tuitionAmount": 15000000,
  "scholarshipDeduction": 1500000,
  "paidAmount": 0
}
```

`PATCH /api/contracts/{contractId}/payment-status` request: `{ "paymentStatus": "PAID", "paidAmount": 13500000 }`.

### 3.4 Cluster (`/cluster` page)

`GET /api/cluster/nodes`

```json
{
  "success": true,
  "data": {
    "replicationFactor": 3,
    "servedByNode": 1,
    "clusterStable": true,
    "nodes": [
      {
        "nodeId": 1,
        "hostname": "hostnode01.edu.local",
        "tailscaleIp": "100.70.94.89",
        "status": "UP",
        "uptime": "12d 4h 28m",
        "cpuPercent": 24,
        "ramPercent": 32,
        "latencyMs": 12,
        "ysql": {
          "port": 5433,
          "role": "MASTER_TSERVER",
          "tabletLeaders": 6,
          "tabletFollowers": 12
        },
        "redis": {
          "port": 6379,
          "role": "MASTER",
          "sentinelPort": 26379,
          "sentinel": "UP"
        },
        "lastHeartbeat": "2026-10-24T04:57:00Z"
      }
    ]
  },
  "traceId": "...",
  "timestamp": "..."
}
```

`status`: `UP` | `DOWN` | `SIMULATED_DOWN`. `POST /api/cluster/nodes/{nodeId}/simulate-failure` request: `{ "down": true }`.

### 3.5 Analytics (`/analytics` page)

`GET /api/analytics/stats` → `data`: `{ "pageViewsToday": 24856, "uniqueVisitorsToday": 1245, "totalStudents": 18732, "averageGpa": 3.42, "cacheHits": 900, "cacheMisses": 100, "hitRatio": 0.9, "hourlyViews": [ { "hour": "08:00", "views": 1850 } ] }`

`GET /api/analytics/online` → `data`: `{ "count": 1245, "users": [ { "studentId": "SV20210001", "fullName": "Nguyễn Minh Anh", "minutesAgo": 2 } ] }`

`GET /api/analytics/leaderboard?top=10` → `data`: `{ "items": [ { "rank": 1, "studentId": "SV20210025", "fullName": "Nguyễn Minh Anh", "deptName": "Công nghệ Thông tin", "gpa": 3.92, "gpaTrend": 0.15 } ] }`

### 3.6 Authentication, Auto-ID & Contract Update Extensions

- `POST /api/auth/login` → request `{ "username", "password" }` → `data`: `{ "token", "username", "fullName", "role", "servedByNode" }`
- `GET /api/auth/me` (Header `Authorization: Bearer <token>`) → `data`: `{ "token", "username", "fullName", "role", "servedByNode" }`
- `GET /api/students/next-id` → `data`: `{ "nextStudentId": "SV20260016" }` (`POST /api/students` auto-generates a non-duplicate `studentId` and seeds initial `enrollments_grades` rows).
- `PUT /api/contracts/{contractId}` → request `{ "tuitionAmount", "scholarshipDeduction", "paidAmount", "semester?" }` → `data`: `ContractResponse` (strictly no cache `meta`). `paymentStatus` is auto-derived (`PAID` when paid+scholarship=tuition; `OVERDUE` when past due and not fully covered; `PARTIAL` when paid>0; else `PENDING`). Rejects when `paidAmount + scholarshipDeduction > tuitionAmount`.
- `WS /ws/cluster` → broadcasts `{ "type": "CLUSTER_TELEMETRY", "onlineUsers", "dailyHits", "masterNodeId", "activeNodeId", "cluster", "timestamp" }`.

### 3.7 AI Agent Side Panel (`/api/agent/**`, strictly NO cache `meta`)

- `GET /api/agent/status` → `data`: `{ "configured": true, "provider": "agy-cli", "model": "gemini-4-hydrogen-medium", "servedByNode": 1 }`.
- `POST /api/agent/chat` → request `{ "messages": [{ "role": "USER"|"ASSISTANT", "content": "..." }], "activeTab": "students" }` → `data`: `{ "reply": "...", "toolTraces": [...], "pendingActions": [...], "exportDatasets": [{ "toolName": "...", "title": "...", "sheetName": "...", "columns": [...], "rows": [[...]] }], "provider": "agy-cli", "model": "gemini-4-hydrogen-medium", "latencyMs": 1240.5, "servedByNode": 1 }`.
  - All read tool calls and write pre-validations during `/chat` are served strictly from the Redis snapshot (`agent:snapshot:*`, refreshed every 5 seconds by the backend scheduler) with zero YugabyteDB queries; write tool calls proposed by the model are returned inside `pendingActions` without mutating the database during `/chat`.
  - When read tools succeed and `pendingActions` is empty, `exportDatasets` returns structured tabular snapshots (`columns`, `rows`, `sheetName`, `title`) so the frontend can export genuine `.xlsx` Excel workbooks directly from chat responses.
  - For `CREATE` (`create_student`, `create_subject`, `create_course`, `create_contract`, `create_academic_year`), `UPDATE` (`update_student`, `update_grade`, `update_contract`, `update_contract_payment`), and `DELETE` (`delete_student`) actions, `pendingActions` returns pre-validated arguments and record metadata so the frontend automatically opens a modal popup (pre-filled form modal for `CREATE`/`UPDATE`, or a confirmation dialog modal for `DELETE`) instead of rendering an inline Confirmation Card inside the chat conversation.
- `POST /api/agent/actions/execute` → request `{ "actionType": "create_student", "arguments": { ... } }` → `data`: `{ "status": "EXECUTED", "actionType": "create_student", "summary": "...", "affectedTabs": ["students", "grades", "contracts", "analytics"], "resultData": { ... }, "servedByNode": 1 }`.
  - Executes only allowlisted write actions through `@Transactional` domain services after user confirmation, then immediately triggers a Redis snapshot refresh (`agent:snapshot:*`).

## 4. Implementation rules (backend)

1. Controllers return DTO records only, never JPA entities. Request/response DTOs live in `web/dto/`, named `XxxRequest` / `XxxResponse`.
2. A single `ApiResponse<T>` and `ApiError` type produce the envelope; controllers never hand-build envelopes.
3. A `ResponseBodyAdvice` fills `traceId` and `timestamp`; `GlobalExceptionHandler` maps exceptions to section 2.2.
4. Jackson config: `FAIL_ON_UNKNOWN_PROPERTIES=true`, `NON_NULL` inclusion, ISO dates (`WRITE_DATES_AS_TIMESTAMPS=false`).
5. Every new or changed endpoint updates this file in the same change.
