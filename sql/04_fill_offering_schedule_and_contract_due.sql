-- =============================================================================
-- Manual fill script (NOT a Flyway migration)
-- Backfill missing offering schedule/status + tuition due dates.
-- Safe to re-run: only fills NULL schedule fields / NULL han_nop.
-- Convention matches App.tsx / SemesterDates:
--   HK1 year Y-(Y+1): start=Dec 20 Y, end=May 30 (Y+1), reg=start-1 month
--   HK2 year Y-(Y+1): start=Jul 15 (Y+1), end=Dec 15 (Y+1), reg=start-1 month
-- =============================================================================

-- 1) Fill offering schedule dates from nam_hoc + hoc_ky_so
UPDATE hoc_ky_hoc_phan AS o
SET
    ngay_bat_dau = COALESCE(
        o.ngay_bat_dau,
        CASE
            WHEN hk.hoc_ky_so = 1 THEN make_date(nh.nam_bat_dau, 12, 20)
            ELSE make_date(nh.nam_ket_thuc, 7, 15)
        END
    ),
    ngay_ket_thuc = COALESCE(
        o.ngay_ket_thuc,
        CASE
            WHEN hk.hoc_ky_so = 1 THEN make_date(nh.nam_ket_thuc, 5, 30)
            ELSE make_date(nh.nam_ket_thuc, 12, 15)
        END
    ),
    ngay_bat_dau_dang_ky = COALESCE(
        o.ngay_bat_dau_dang_ky,
        (
            CASE
                WHEN hk.hoc_ky_so = 1 THEN make_date(nh.nam_bat_dau, 12, 20)
                ELSE make_date(nh.nam_ket_thuc, 7, 15)
            END
            - INTERVAL '1 month'
        )::date
    )
FROM hoc_ky hk
JOIN nam_hoc nh ON nh.id_nam_hoc = hk.id_nam_hoc
WHERE o.id_hoc_ky = hk.id_hoc_ky
  AND (
      o.ngay_bat_dau IS NULL
      OR o.ngay_ket_thuc IS NULL
      OR o.ngay_bat_dau_dang_ky IS NULL
  );

-- 2) Recompute offering status (CANCELLED sticky)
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

-- 3) Fill tuition contract due date = end of semester
UPDATE hop_dong_hoc_phi AS c
SET han_nop = CASE
    WHEN c.hoc_ky ~* 'HK1'
        THEN make_date(CAST(substring(c.hoc_ky from '(\d{4})\s*-\s*\d{4}') AS INT) + 1, 5, 30)
    WHEN c.hoc_ky ~* 'HK2'
        THEN make_date(CAST(substring(c.hoc_ky from '(\d{4})\s*-\s*\d{4}') AS INT) + 1, 12, 15)
    ELSE c.han_nop
END
WHERE c.han_nop IS NULL
  AND c.hoc_ky IS NOT NULL;

-- 4) Unpaid contracts past deadline become OVERDUE
UPDATE hop_dong_hoc_phi
SET trang_thai_thanh_toan = 'OVERDUE',
    ngay_cap_nhat = CURRENT_TIMESTAMP
WHERE han_nop IS NOT NULL
  AND CURRENT_DATE > han_nop
  AND so_tien_con_no > 0
  AND trang_thai_thanh_toan IN ('PENDING', 'PARTIAL');
