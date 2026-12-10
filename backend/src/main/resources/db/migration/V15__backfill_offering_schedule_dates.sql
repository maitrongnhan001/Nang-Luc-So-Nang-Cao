-- Backfill missing offering start/end dates from academic year + semester number.
-- V3 seeded 2026-2027 HK2 offerings (CS502, IT501, ...) without ngay_bat_dau/ngay_ket_thuc.
-- V7/V8 only moved weights / teachers — they did NOT fill schedules.
-- Manual script project/sql/04_fill_offering_schedule_and_contract_due.sql was never a Flyway step.
--
-- Convention (SemesterCalendar / App.tsx):
--   Academic year Y-(Y+1) runs inside calendar year Y
--   HK1: 15 Jan Y .. 30 May Y
--   HK2: 15 Jun Y .. 15 Dec Y

UPDATE hoc_ky_hoc_phan AS o
SET
    ngay_bat_dau = COALESCE(
        o.ngay_bat_dau,
        CASE
            WHEN hk.hoc_ky_so = 1 THEN make_date(nh.nam_bat_dau, 1, 15)
            ELSE make_date(nh.nam_bat_dau, 6, 15)
        END
    ),
    ngay_ket_thuc = COALESCE(
        o.ngay_ket_thuc,
        CASE
            WHEN hk.hoc_ky_so = 1 THEN make_date(nh.nam_bat_dau, 5, 30)
            ELSE make_date(nh.nam_bat_dau, 12, 15)
        END
    )
FROM hoc_ky hk
JOIN nam_hoc nh ON nh.id_nam_hoc = hk.id_nam_hoc
WHERE o.id_hoc_ky = hk.id_hoc_ky
  AND (
      o.ngay_bat_dau IS NULL
      OR o.ngay_ket_thuc IS NULL
  );

-- Recompute status when dates become available (keep CANCELLED sticky).
UPDATE hoc_ky_hoc_phan AS o
SET trang_thai = CASE
    WHEN UPPER(COALESCE(o.trang_thai, '')) = 'CANCELLED' THEN 'CANCELLED'
    WHEN o.ngay_ket_thuc IS NOT NULL AND CURRENT_DATE >= o.ngay_ket_thuc THEN 'COMPLETED'
    WHEN o.ngay_bat_dau IS NOT NULL
         AND CURRENT_DATE >= o.ngay_bat_dau
         AND (
             o.giang_vien IS NULL
             OR btrim(o.giang_vien) = ''
             OR lower(btrim(o.giang_vien)) = lower('Chưa phân công')
         )
        THEN 'CANCELLED'
    WHEN o.ngay_bat_dau IS NOT NULL
         AND CURRENT_DATE > (o.ngay_bat_dau + INTERVAL '14 days')::date
         AND COALESCE(o.so_luong_dang_ky, 0) < 5
        THEN 'CANCELLED'
    WHEN o.ngay_bat_dau IS NOT NULL AND CURRENT_DATE >= o.ngay_bat_dau THEN 'STARTED'
    ELSE 'REGISTRATION'
END
WHERE o.ngay_bat_dau IS NOT NULL
   OR o.ngay_ket_thuc IS NOT NULL
   OR o.trang_thai IS NULL;
