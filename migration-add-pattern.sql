-- ============================================================
-- MIGRATION: thêm cột "pattern" (Họa tiết: Trơn / Hoa nhí / Da báo / Kẻ sọc / Caro / Chấm bi).
-- Độc lập với Danh mục/Bộ sưu tập/Màu sắc — 1 sản phẩm có thể vừa "Da báo" vừa thuộc bộ sưu
-- tập "Đồ hè", 2 cách phân loại không liên quan nhau. Nhiều họa tiết cách nhau bởi dấu phẩy.
-- Chỉ cần chạy 1 LẦN nếu database đã tồn tại từ trước.
--   wrangler d1 execute dela-db --remote --file=./migration-add-pattern.sql
-- ============================================================
ALTER TABLE products ADD COLUMN pattern TEXT;
