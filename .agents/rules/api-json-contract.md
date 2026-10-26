---
trigger: always_on
description: REST request/response JSON contract for the Spring Boot backend
---

# API JSON Contract Rule

Full spec: `project/docs/API_JSON_CONTRACT.md` (read it before creating or changing any REST endpoint).

- Every response uses the envelope: success `{success:true, data, meta?, traceId, timestamp}`; error `{success:false, error:{code, message, details[]}, traceId, timestamp}`.
- JSON fields are `camelCase`; dates ISO-8601; money is integer VND; enums are UPPER_SNAKE_CASE; omit nulls, lists are never null.
- Lists are paged: `data:{items,page,size,totalItems,totalPages}` (page 0-based, max size 100).
- Controllers return DTO records (`XxxRequest`/`XxxResponse`) only, never JPA entities, via `ApiResponse<T>`; errors via `GlobalExceptionHandler`.
- Cache-aware endpoints add `meta:{source: REDIS|YUGABYTE, latencyMs, servedByNode}`. `/api/contracts/**` never exposes cache info.
- Server-computed fields (`totalScore`, `letterGrade`, `amountDue`, `gpa`) are never accepted in requests.
- Any endpoint change must update `project/docs/API_JSON_CONTRACT.md` in the same change.
