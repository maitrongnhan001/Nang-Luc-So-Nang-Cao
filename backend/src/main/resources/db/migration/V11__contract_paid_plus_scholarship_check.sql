-- Prevent paid_amount + scholarship_deduction from exceeding tuition_amount.
-- Equivalent: so_tien_da_dong + mien_giam_hoc_bong <= so_tien_hoc_phi

ALTER TABLE hop_dong_hoc_phi
    DROP CONSTRAINT IF EXISTS chk_hdhp_paid_plus_scholarship_lte_tuition;

ALTER TABLE hop_dong_hoc_phi
    ADD CONSTRAINT chk_hdhp_paid_plus_scholarship_lte_tuition
    CHECK (so_tien_da_dong + mien_giam_hoc_bong <= so_tien_hoc_phi);
