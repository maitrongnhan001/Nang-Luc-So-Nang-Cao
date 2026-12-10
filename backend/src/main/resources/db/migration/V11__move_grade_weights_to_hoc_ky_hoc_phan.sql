-- =============================================================================
-- Migration V6: Move Grade Weights (ti_le_qt, ti_le_thi) from hoc_phan to hoc_ky_hoc_phan
-- =============================================================================

ALTER TABLE hoc_ky_hoc_phan ADD COLUMN IF NOT EXISTS ti_le_qt INT NOT NULL DEFAULT 40;
ALTER TABLE hoc_ky_hoc_phan ADD COLUMN IF NOT EXISTS ti_le_thi INT NOT NULL DEFAULT 60;

UPDATE hoc_ky_hoc_phan SET ti_le_qt = 40 WHERE ti_le_qt IS NULL;
UPDATE hoc_ky_hoc_phan SET ti_le_thi = 60 WHERE ti_le_thi IS NULL;

-- Ensure every existing hoc_phan row has a corresponding hoc_ky_hoc_phan row
INSERT INTO hoc_ky_hoc_phan (id_hoc_ky, ma_hoc_phan, giang_vien, so_luong_dang_ky, don_gia_tin_chi, ti_le_qt, ti_le_thi)
SELECT
    COALESCE(
        (SELECT hk.id_hoc_ky FROM hoc_ky hk WHERE hk.ma_hoc_ky = hp.hoc_ky OR hk.ten_hoc_ky ILIKE '%' || hp.hoc_ky || '%' LIMIT 1),
        1
    ),
    hp.ma_hoc_phan,
    hp.ten_giang_vien,
    COALESCE(hp.so_luong_dang_ky, 0),
    2000000,
    40,
    60
FROM hoc_phan hp
ON CONFLICT (id_hoc_ky, ma_hoc_phan) DO NOTHING;

-- Copy existing weights from hoc_phan into hoc_ky_hoc_phan if legacy columns still exist
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'hoc_phan'
          AND column_name = 'ti_le_qt'
    ) THEN
        UPDATE hoc_ky_hoc_phan hkhp
        SET ti_le_qt = COALESCE(hp.ti_le_qt, 40),
            ti_le_thi = COALESCE(hp.ti_le_thi, 60)
        FROM hoc_phan hp
        WHERE hp.ma_hoc_phan = hkhp.ma_hoc_phan;
    END IF;
END $$;

-- Add check constraints on hoc_ky_hoc_phan idempotently
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hkhp_ti_le_qt') THEN
        ALTER TABLE hoc_ky_hoc_phan
            ADD CONSTRAINT chk_hkhp_ti_le_qt CHECK (ti_le_qt >= 0 AND ti_le_qt <= 60);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hkhp_ti_le_thi') THEN
        ALTER TABLE hoc_ky_hoc_phan
            ADD CONSTRAINT chk_hkhp_ti_le_thi CHECK (ti_le_thi >= 40 AND ti_le_thi <= 100);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hkhp_ti_le_sum') THEN
        ALTER TABLE hoc_ky_hoc_phan
            ADD CONSTRAINT chk_hkhp_ti_le_sum CHECK (ti_le_qt + ti_le_thi = 100);
    END IF;
END $$;

ALTER TABLE hoc_phan DROP COLUMN IF EXISTS ti_le_qt;
ALTER TABLE hoc_phan DROP COLUMN IF EXISTS ti_le_thi;
