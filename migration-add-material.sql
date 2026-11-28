-- ============================================================
-- MIGRATION: thêm cột "Chất liệu & bảo quản" riêng cho từng sản phẩm.
-- Chỉ cần chạy 1 LẦN DUY NHẤT nếu bạn đã tạo database dela-db từ trước
-- (đã chạy schema.sql rồi). Nếu bạn tạo database MỚI từ đầu, không cần
-- chạy file này — schema.sql đã có sẵn 2 cột này rồi.
--
-- Cách chạy:
--   wrangler d1 execute dela-db --remote --file=./migration-add-material.sql
-- ============================================================

ALTER TABLE products ADD COLUMN material TEXT;
ALTER TABLE products ADD COLUMN materialEn TEXT;
