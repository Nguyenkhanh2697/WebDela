-- ============================================================
-- MIGRATION: thêm cột "featured" (ghim sản phẩm vào mục "Sản phẩm nổi bật" trang chủ).
-- Chỉ cần chạy 1 LẦN nếu database đã tồn tại từ trước.
--   wrangler d1 execute dela-db --remote --file=./migration-add-featured.sql
-- ============================================================
ALTER TABLE products ADD COLUMN featured INTEGER NOT NULL DEFAULT 0;
