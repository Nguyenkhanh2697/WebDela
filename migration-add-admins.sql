-- ============================================================
-- Tài khoản quản trị (nhiều người, có phân quyền) — giống maylanhoto:
--   manager = Quản lý  (toàn quyền, thêm / xoá / đổi quyền tài khoản)
--   staff   = Nhân viên (mọi việc trừ quản lý tài khoản)
--   sales   = Bán hàng  (chỉ Tổng quan + Đơn hàng)
-- Tài khoản chính (ADMIN_EMAIL / ADMIN_PASSWORD trong Cloudflare secrets) KHÔNG nằm trong bảng này,
-- luôn là Quản lý và không xoá được — để không bao giờ bị khoá ngoài trang quản trị.
-- Mật khẩu lưu dạng băm PBKDF2-SHA256 + salt (functions/_lib/auth.js), không lưu mật khẩu thật.
-- Chạy 1 lần: wrangler d1 execute dela-db --remote --file=./migration-add-admins.sql
-- ============================================================
CREATE TABLE IF NOT EXISTS admins (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  email      TEXT NOT NULL UNIQUE,
  pass_hash  TEXT NOT NULL,
  salt       TEXT NOT NULL,
  role       TEXT NOT NULL DEFAULT 'staff',
  created_at TEXT NOT NULL DEFAULT ''
);
