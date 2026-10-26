# API JSON Contract (Request / Response Structure)

Single source of truth for every REST endpoint of the Spring Boot backend (`project/backend/`).
All agents (Antigravity, Codex, Cursor) and all humans MUST follow it. If an endpoint needs a deviation, update this file first.

## 1. General conventions

| Topic | Rule |
|---|---|
| Base path | `/api` (no version prefix for now) |
| Content type | `application/json; charset=utf-8` for requests and responses |
| Field naming | `camelCase` in JSON (DB columns stay `snake_case`) |
| Dates | `date`: `YYYY-MM-DD`; `timestamp`: ISO-8601 UTC, e.g. `2026-10-24T04:57:03Z` |
| Money | VND as an integer-valued JSON number (e.g. `12500000`) |
| Scores / GPA | JSON number, 2 decimals max (scores scale 0..10, GPA scale 0..4 or 0..10 per project decision) |
| IDs | `studentId` / `courseId` are strings (e.g. `SV01001`); generated IDs (`enrollmentId`, `contractId`) are numbers |
| Enums | Upper snake case strings (`PAID`, `PENDING`, `OVERDUE`) |
| Nulls | Omit fields that are not applicable; never send `null` for lists (use `[]`) |
| Unknown fields in request | Rejected with `400 VALIDATION_FAILED` |
| Language | `Accept-Language: vi` (default) or `en`; localizes `error.message` only, never codes or field names |
| Tracing | Every response carries `X-Trace-Id` header and `traceId` in the body; client may supply `X-Trace-Id` |

## 2. Response envelope

### 2.1 Success

```json
{
  "success": true,
  "data": { },
  "meta": { },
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
    "details": [
      { "field": "fullName", "message": "must not be blank" }
    ]
  },
  "traceId": "9f1c2b7e4a",
  "timestamp": "2026-10-24T04:57:03Z"
}
```

| HTTP | `error.code` | When |
|---|---|---|
| 400 | `VALIDATION_FAILED` | Bean validation, malformed JSON, unknown field |
| 404 | `NOT_FOUND` | Entity does not exist |
| 409 | `CONFLICT` | Duplicate key, serialization conflict after retries (`40001`) |
| 422 | `BUSINESS_RULE_VIOLATION` | Domain rule broken (e.g. score out of range) |
| 503 | `DB_UNAVAILABLE` | YugabyteDB cluster unreachable |
| 500 | `INTERNAL_ERROR` | Anything else (never leak stack traces) |

Redis failures are NOT errors: the request falls back to YugabyteDB and `meta.source` becomes `YUGABYTE`.

### 2.3 Page object

```json
{
  "success": true,
  "data": {
    "items": [ ],
    "page": 0,
    "size": 20,
    "totalItems": 40250,
    "totalPages": 2013
  },
  "traceId": "...",
  "timestamp": "..."
}
```

Query params: `page` (0-based, default 0), `size` (default 20, max 100), `sort=field,asc|desc`.

### 2.4 `meta` for cache-aware endpoints

```json
"meta": { "source": "REDIS", "latencyMs": 0.7, "servedByNode": 2 }
```

- `source`: `REDIS` | `YUGABYTE`
- `servedByNode`: `APP_NODE_ID` of the backend instance (1..4)
- `/api/contracts/**` MUST NOT include cache information (finance data is always DB-direct).

## 3. Endpoint examples

### 3.1 Students (`/students` page)

`GET /api/students?deptId=3&q=SV01&page=0&size=20`

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "studentId": "SV01001",
        "fullName": "Nguyễn Văn An",
        "dob": "2003-05-14",
        "gender": "MALE",
        "deptId": 3,
        "deptName": "Công nghệ thông tin",
        "gpa": 3.42,
        "academicStatus": "ACTIVE",
        "updatedAt": "2026-10-20T08:00:00Z"
      }
    ],
    "page": 0, "size": 20, "totalItems": 1, "totalPages": 1
  },
  "traceId": "...", "timestamp": "..."
}
```

`POST /api/students` request (→ `201`, body = created student, `Location` header set):

```json
{
  "studentId": "SV01002",
  "fullName": "Trần Thị Bình",
  "dob": "2003-09-02",
  "gender": "FEMALE",
  "deptId": 3
}
```

`PUT /api/students/{studentId}` accepts the same fields except `studentId`. `DELETE` → `204`.

### 3.2 Transcript and grade update (`/grades` page)

`GET /api/grades/{studentId}/transcript`

```json
{
  "success": true,
  "data": {
    "studentId": "SV01001",
    "fullName": "Nguyễn Văn An",
    "gpa": 3.42,
    "semesters": [
      {
        "semester": "2025-1",
        "courses": [
          {
            "enrollmentId": 101,
            "courseId": "CTH574T",
            "courseName": "Cơ sở dữ liệu nâng cao",
            "credits": 3,
            "midtermScore": 8.0,
            "finalScore": 9.0,
            "totalScore": 8.6,
            "letterGrade": "A"
          }
        ]
      }
    ]
  },
  "meta": { "source": "REDIS", "latencyMs": 0.8, "servedByNode": 1 },
  "traceId": "...", "timestamp": "..."
}
```

`PUT /api/grades/{enrollmentId}` request (total and letter grade are computed server-side, never accepted):

```json
{ "midtermScore": 8.0, "finalScore": 9.5 }
```

Response `data`: the updated course row plus `"studentGpa": 3.45`, `"cacheInvalidated": true`.

### 3.3 Contracts (`/contracts` page, no cache info)

`POST /api/contracts` request:

```json
{
  "studentId": "SV01001",
  "semester": "2025-2",
  "tuitionAmount": 15000000,
  "scholarshipDeduction": 3000000
}
```

Response `data` (→ `201`):

```json
{
  "contractId": 5001,
  "studentId": "SV01001",
  "semester": "2025-2",
  "tuitionAmount": 15000000,
  "scholarshipDeduction": 3000000,
  "amountDue": 12000000,
  "paymentStatus": "PENDING",
  "contractDate": "2026-10-24T04:57:03Z"
}
```

`PATCH /api/contracts/{contractId}/payment-status` request: `{ "paymentStatus": "PAID" }`.

### 3.4 Cluster (`/cluster` page)

`GET /api/cluster/nodes`

```json
{
  "success": true,
  "data": {
    "replicationFactor": 3,
    "nodes": [
      {
        "nodeId": 1,
        "tailscaleIp": "100.101.1.1",
        "status": "UP",
        "ysql": { "port": 5433, "role": "MASTER_TSERVER", "tabletLeaders": 6, "tabletFollowers": 12 },
        "redis": { "role": "MASTER", "sentinel": "UP" },
        "lastHeartbeat": "2026-10-24T04:57:00Z"
      }
    ]
  },
  "traceId": "...", "timestamp": "..."
}
```

`status`: `UP` | `DOWN` | `SIMULATED_DOWN`. `POST /api/cluster/nodes/{nodeId}/simulate-failure` request: `{ "down": true }`.

### 3.5 Analytics (`/analytics` page)

`GET /api/analytics/stats` → `data`: `{ "pageViewsToday": 1250, "uniqueVisitorsToday": 87, "cacheHits": 900, "cacheMisses": 100, "hitRatio": 0.9 }`

`GET /api/analytics/online` → `data`: `{ "count": 12, "users": ["SV01001", "GV002"] }`

`GET /api/analytics/leaderboard?top=10` → `data`: `{ "items": [ { "rank": 1, "studentId": "SV01001", "fullName": "Nguyễn Văn An", "gpa": 3.9 } ] }`

## 4. Implementation rules (backend)

1. Controllers return DTO records only, never JPA entities. Request/response DTOs live in `web/dto/`, named `XxxRequest` / `XxxResponse`.
2. A single `ApiResponse<T>` and `ApiError` type produce the envelope; controllers never hand-build envelopes.
3. A `ResponseBodyAdvice` fills `traceId` and `timestamp`; `GlobalExceptionHandler` maps exceptions to section 2.2.
4. Jackson config: `FAIL_ON_UNKNOWN_PROPERTIES=true`, `NON_NULL` inclusion, ISO dates (`WRITE_DATES_AS_TIMESTAMPS=false`).
5. Every new or changed endpoint updates this file in the same change.
