-- =============================================================================
-- Migration V9: System Users Table (nguoi_dung) for Authentication & Admin Management
-- =============================================================================

CREATE TABLE IF NOT EXISTS nguoi_dung (
    id BIGSERIAL PRIMARY KEY,
    ten_dang_nhap VARCHAR(60) NOT NULL UNIQUE,
    mat_khau_hash VARCHAR(255) NOT NULL,
    ho_ten VARCHAR(120) NOT NULL,
    email VARCHAR(120),
    vai_tro VARCHAR(30) NOT NULL DEFAULT 'ADMIN',
    trang_thai VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    ngay_tao TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO nguoi_dung (ten_dang_nhap, mat_khau_hash, ho_ten, email, vai_tro, trang_thai)
VALUES (
    'admin',
    'sha256:240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9',
    'Quản trị viên Hệ thống',
    'admin@ctu.edu.vn',
    'ADMIN',
    'ACTIVE'
)
ON CONFLICT (ten_dang_nhap) DO NOTHING;
