-- =============================================================================
-- Migration V8: Standalone Teacher Table (giang_vien) without foreign keys
-- =============================================================================

CREATE TABLE IF NOT EXISTS giang_vien (
    id BIGSERIAL PRIMARY KEY,
    ho_ten VARCHAR(120) NOT NULL UNIQUE,
    email VARCHAR(120),
    so_dien_thoai VARCHAR(30),
    hoc_vi VARCHAR(60),
    ngay_tao TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Backfill distinct existing lecturer names from hoc_ky_hoc_phan and hoc_phan
INSERT INTO giang_vien (ho_ten)
SELECT DISTINCT TRIM(giang_vien)
FROM hoc_ky_hoc_phan
WHERE giang_vien IS NOT NULL
  AND TRIM(giang_vien) <> ''
  AND LOWER(TRIM(giang_vien)) <> 'chưa phân công'
ON CONFLICT (ho_ten) DO NOTHING;

INSERT INTO giang_vien (ho_ten)
SELECT DISTINCT TRIM(ten_giang_vien)
FROM hoc_phan
WHERE ten_giang_vien IS NOT NULL
  AND TRIM(ten_giang_vien) <> ''
  AND LOWER(TRIM(ten_giang_vien)) <> 'chưa phân công'
ON CONFLICT (ho_ten) DO NOTHING;
