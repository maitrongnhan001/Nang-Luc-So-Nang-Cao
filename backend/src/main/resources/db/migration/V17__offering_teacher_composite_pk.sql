-- Allow the same course to open multiple times in one semester when lecturers differ.
-- Primary key of hoc_ky_hoc_phan becomes (id_hoc_ky, id_giang_vien, ma_hoc_phan).
-- Replaces any earlier surrogate id_hoc_ky_hoc_phan experiment on local DBs.

-- Sentinel teacher for unassigned offerings (PK cannot be NULL)
INSERT INTO giang_vien (ho_ten)
VALUES ('Chưa phân công')
ON CONFLICT (ho_ten) DO NOTHING;

ALTER TABLE hoc_ky_hoc_phan
    ADD COLUMN IF NOT EXISTS id_giang_vien BIGINT;

-- Backfill teacher id from legacy name column
UPDATE hoc_ky_hoc_phan h
SET id_giang_vien = g.id
FROM giang_vien g
WHERE h.id_giang_vien IS NULL
  AND h.giang_vien IS NOT NULL
  AND TRIM(h.giang_vien) <> ''
  AND LOWER(TRIM(h.giang_vien)) <> LOWER('Chưa phân công')
  AND TRIM(h.giang_vien) = TRIM(g.ho_ten);

UPDATE hoc_ky_hoc_phan
SET id_giang_vien = (SELECT id FROM giang_vien WHERE ho_ten = 'Chưa phân công' LIMIT 1)
WHERE id_giang_vien IS NULL;

ALTER TABLE hoc_ky_hoc_phan
    ALTER COLUMN id_giang_vien SET NOT NULL;

-- Tear down surrogate-PK experiment (no-op if never applied)
ALTER TABLE diem_so DROP CONSTRAINT IF EXISTS fk_diem_so_hoc_ky_hoc_phan;
ALTER TABLE diem_so DROP CONSTRAINT IF EXISTS uq_diem_so_sv_offering;
ALTER TABLE diem_so DROP CONSTRAINT IF EXISTS diem_so_ma_sinh_vien_ma_hoc_phan_id_hoc_ky_key;
ALTER TABLE diem_so DROP CONSTRAINT IF EXISTS diem_so_id_sinhvien_ma_hp_id_hk_key;

ALTER TABLE diem_so ADD COLUMN IF NOT EXISTS id_giang_vien BIGINT;

-- Prefer link via surrogate offering id when present
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'diem_so' AND column_name = 'id_hoc_ky_hoc_phan'
    ) AND EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'hoc_ky_hoc_phan' AND column_name = 'id_hoc_ky_hoc_phan'
    ) THEN
        UPDATE diem_so d
        SET id_giang_vien = h.id_giang_vien
        FROM hoc_ky_hoc_phan h
        WHERE d.id_giang_vien IS NULL
          AND d.id_hoc_ky_hoc_phan = h.id_hoc_ky_hoc_phan;
    END IF;
END $$;

-- Fallback: match by semester + course (single opening)
UPDATE diem_so d
SET id_giang_vien = h.id_giang_vien
FROM hoc_ky_hoc_phan h
WHERE d.id_giang_vien IS NULL
  AND d.ma_hoc_phan = h.ma_hoc_phan
  AND d.id_hoc_ky = h.id_hoc_ky;

UPDATE diem_so
SET id_giang_vien = (SELECT id FROM giang_vien WHERE ho_ten = 'Chưa phân công' LIMIT 1)
WHERE id_giang_vien IS NULL;

ALTER TABLE hoc_ky_hoc_phan DROP CONSTRAINT IF EXISTS hoc_ky_hoc_phan_pkey;
ALTER TABLE hoc_ky_hoc_phan DROP CONSTRAINT IF EXISTS hk_hoc_phan_pkey;

ALTER TABLE diem_so DROP COLUMN IF EXISTS id_hoc_ky_hoc_phan;
ALTER TABLE hoc_ky_hoc_phan DROP COLUMN IF EXISTS id_hoc_ky_hoc_phan;
DROP SEQUENCE IF EXISTS hoc_ky_hoc_phan_id_hoc_ky_hoc_phan_seq;

-- Collapse accidental duplicate openings that share the same teacher in one term
CREATE TABLE IF NOT EXISTS tmp_hkhp_dedup AS
SELECT DISTINCT ON (id_hoc_ky, id_giang_vien, ma_hoc_phan) *
FROM hoc_ky_hoc_phan
ORDER BY id_hoc_ky, id_giang_vien, ma_hoc_phan, so_luong_dang_ky DESC NULLS LAST;

TRUNCATE TABLE hoc_ky_hoc_phan;

INSERT INTO hoc_ky_hoc_phan (
    id_hoc_ky, ma_hoc_phan, giang_vien, so_luong_dang_ky, don_gia_tin_chi,
    ti_le_qt, ti_le_thi, ngay_bat_dau, ngay_ket_thuc, ngay_huy, trang_thai, id_giang_vien
)
SELECT
    id_hoc_ky, ma_hoc_phan, giang_vien, so_luong_dang_ky, don_gia_tin_chi,
    ti_le_qt, ti_le_thi, ngay_bat_dau, ngay_ket_thuc, ngay_huy, trang_thai, id_giang_vien
FROM tmp_hkhp_dedup;

DROP TABLE IF EXISTS tmp_hkhp_dedup;

ALTER TABLE hoc_ky_hoc_phan
    ADD CONSTRAINT hoc_ky_hoc_phan_pkey
    PRIMARY KEY (id_hoc_ky, id_giang_vien, ma_hoc_phan);

ALTER TABLE hoc_ky_hoc_phan
    DROP CONSTRAINT IF EXISTS fk_hkhp_giang_vien;

ALTER TABLE hoc_ky_hoc_phan
    ADD CONSTRAINT fk_hkhp_giang_vien
    FOREIGN KEY (id_giang_vien) REFERENCES giang_vien (id);

ALTER TABLE diem_so
    ALTER COLUMN id_giang_vien SET NOT NULL;

ALTER TABLE diem_so
    ADD CONSTRAINT diem_so_id_sinhvien_ma_hp_id_hk_key
    UNIQUE (ma_sinh_vien, ma_hoc_phan, id_hoc_ky);

ALTER TABLE diem_so
    DROP CONSTRAINT IF EXISTS fk_diem_so_offering;

ALTER TABLE diem_so
    ADD CONSTRAINT fk_diem_so_offering
    FOREIGN KEY (id_hoc_ky, id_giang_vien, ma_hoc_phan)
    REFERENCES hoc_ky_hoc_phan (id_hoc_ky, id_giang_vien, ma_hoc_phan)
    ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_diem_so_offering_teacher
    ON diem_so (id_hoc_ky, id_giang_vien, ma_hoc_phan);
