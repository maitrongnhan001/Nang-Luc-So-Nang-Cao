-- =============================================================================
-- Migration V5: Independent Subject Catalog (mon_hoc) & Immutable Versions (phien_ban_mon_hoc)
-- =============================================================================

CREATE TABLE IF NOT EXISTS mon_hoc (
    ma_mon_hoc VARCHAR(20) PRIMARY KEY,
    current_version INT NOT NULL DEFAULT 1,
    ngay_tao TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS phien_ban_mon_hoc (
    id BIGSERIAL PRIMARY KEY,
    ma_mon_hoc VARCHAR(20) NOT NULL REFERENCES mon_hoc(ma_mon_hoc) ON DELETE CASCADE,
    ma_hoc_phan VARCHAR(20) NOT NULL UNIQUE,
    version INT NOT NULL,
    ten_mon_hoc VARCHAR(150) NOT NULL,
    so_tin_chi INT NOT NULL CHECK (so_tin_chi > 0),
    id_khoa INT REFERENCES khoa(id_khoa) ON DELETE SET NULL,
    ti_le_qt INT NOT NULL DEFAULT 40 CHECK (ti_le_qt >= 0 AND ti_le_qt <= 60),
    ti_le_thi INT NOT NULL DEFAULT 60 CHECK (ti_le_thi >= 40 AND ti_le_thi <= 100),
    mo_ta TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    ngay_tao TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (ma_mon_hoc, version)
);

CREATE INDEX IF NOT EXISTS idx_phien_ban_mon_hoc_active
    ON phien_ban_mon_hoc (ma_mon_hoc, is_active);

ALTER TABLE hoc_phan
    ADD COLUMN IF NOT EXISTS subject_version_id BIGINT REFERENCES phien_ban_mon_hoc(id) ON DELETE RESTRICT;

INSERT INTO mon_hoc (ma_mon_hoc, current_version)
SELECT hp.ma_hoc_phan, 1
FROM hoc_phan hp
ON CONFLICT (ma_mon_hoc) DO NOTHING;

INSERT INTO phien_ban_mon_hoc (
    ma_mon_hoc, ma_hoc_phan, version, ten_mon_hoc, so_tin_chi, id_khoa, ti_le_qt, ti_le_thi, is_active
)
SELECT
    hp.ma_hoc_phan,
    hp.ma_hoc_phan,
    1,
    hp.ten_hoc_phan,
    hp.so_tin_chi,
    hp.id_khoa,
    COALESCE(hp.ti_le_qt, 40),
    COALESCE(hp.ti_le_thi, 60),
    TRUE
FROM hoc_phan hp
ON CONFLICT (ma_hoc_phan) DO NOTHING;

UPDATE hoc_phan hp
SET subject_version_id = pb.id
FROM phien_ban_mon_hoc pb
WHERE pb.ma_hoc_phan = hp.ma_hoc_phan
  AND hp.subject_version_id IS NULL;
