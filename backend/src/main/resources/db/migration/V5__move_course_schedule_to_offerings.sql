-- Schedule/lifecycle belongs to (id_hoc_ky, ma_hoc_phan), not to the course catalogue.
-- YugabyteDB normally runs DDL outside transaction blocks. Stop application writers first.
-- Copy data before the final DROP statement; earlier failures leave the source columns intact.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM hoc_phan hp
        LEFT JOIN hoc_ky hk ON hk.ma_hoc_ky = hp.hoc_ky
        WHERE hk.id_hoc_ky IS NULL
    ) THEN
        RAISE EXCEPTION 'Cannot move course schedule: a hoc_phan.hoc_ky has no matching hoc_ky.ma_hoc_ky';
    END IF;
END;
$$;

ALTER TABLE hoc_ky_hoc_phan
    ADD COLUMN IF NOT EXISTS ngay_bat_dau_dang_ky DATE,
    ADD COLUMN IF NOT EXISTS ngay_bat_dau DATE,
    ADD COLUMN IF NOT EXISTS ngay_ket_thuc DATE,
    ADD COLUMN IF NOT EXISTS ngay_huy DATE,
    ADD COLUMN IF NOT EXISTS trang_thai VARCHAR(20);

-- Materialize a missing current-term offering before copying the old schedule.
INSERT INTO hoc_ky_hoc_phan (id_hoc_ky, ma_hoc_phan, giang_vien, so_luong_dang_ky)
SELECT hk.id_hoc_ky, hp.ma_hoc_phan, hp.ten_giang_vien, COALESCE(hp.so_luong_dang_ky, 0)
FROM hoc_phan hp
JOIN hoc_ky hk ON hk.ma_hoc_ky = hp.hoc_ky
ON CONFLICT (id_hoc_ky, ma_hoc_phan) DO NOTHING;

-- Do not apply one term's calendar/cancellation to other offerings of the same course.
-- Preserve any term-specific values already present in the destination.
UPDATE hoc_ky_hoc_phan offering
SET ngay_bat_dau_dang_ky = COALESCE(offering.ngay_bat_dau_dang_ky, hp.ngay_bat_dau_dang_ky),
    ngay_bat_dau = COALESCE(offering.ngay_bat_dau, hp.ngay_bat_dau),
    ngay_ket_thuc = COALESCE(offering.ngay_ket_thuc, hp.ngay_ket_thuc),
    ngay_huy = COALESCE(offering.ngay_huy, hp.ngay_huy),
    trang_thai = COALESCE(offering.trang_thai, hp.trang_thai, 'REGISTRATION')
FROM hoc_phan hp, hoc_ky hk
WHERE offering.ma_hoc_phan = hp.ma_hoc_phan
  AND offering.id_hoc_ky = hk.id_hoc_ky
  AND hk.ma_hoc_ky = hp.hoc_ky;

UPDATE hoc_ky_hoc_phan SET trang_thai = 'REGISTRATION' WHERE trang_thai IS NULL;
ALTER TABLE hoc_ky_hoc_phan ALTER COLUMN trang_thai SET DEFAULT 'REGISTRATION';

-- No CASCADE: unexpected database dependencies must be resolved instead of silently deleted.
ALTER TABLE hoc_phan
    DROP COLUMN ngay_bat_dau_dang_ky,
    DROP COLUMN ngay_bat_dau,
    DROP COLUMN ngay_ket_thuc,
    DROP COLUMN ngay_huy,
    DROP COLUMN trang_thai;
