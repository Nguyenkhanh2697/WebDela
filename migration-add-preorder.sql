-- ============================================================
-- MIGRATION: thêm cột "isPreOrder" (nhãn "Pre-order" — hàng đặt trước, chưa có sẵn giao ngay).
-- Chỉ cần chạy 1 LẦN nếu database đã tồn tại từ trước.
--   wrangler d1 execute dela-db --remote --file=./migration-add-preorder.sql
-- ============================================================
ALTER TABLE products ADD COLUMN isPreOrder INTEGER NOT NULL DEFAULT 0;
