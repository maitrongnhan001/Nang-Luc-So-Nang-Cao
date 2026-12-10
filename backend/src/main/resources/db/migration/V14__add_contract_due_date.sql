-- TuitionContract.dueDate maps to hop_dong_hoc_phi.han_nop.
-- Older DBs (e.g. nhan_db after V1-V3 only) never received this column,
-- so SELECT on contracts fails and is surfaced as DB_UNAVAILABLE.

ALTER TABLE hop_dong_hoc_phi
    ADD COLUMN IF NOT EXISTS han_nop DATE;
