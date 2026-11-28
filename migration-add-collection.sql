-- ============================================================
-- MIGRATION: thêm cột "collection" (Bộ sưu tập: Đồ ngắn / Đồ dài / Đồ hè / Đồ đông).
-- Khác với "cat" (Danh mục: Đầm/Áo/Quần...) — 1 sản phẩm có thể vừa thuộc danh mục "Đầm"
-- vừa thuộc bộ sưu tập "Đồ hè", 2 cách phân loại độc lập, không thay thế nhau.
-- Nhiều bộ sưu tập cách nhau bởi dấu phẩy, VD: "he,ngan".
-- Chỉ cần chạy 1 LẦN nếu database đã tồn tại từ trước.
--   wrangler d1 execute dela-db --remote --file=./migration-add-collection.sql
-- ============================================================
ALTER TABLE products ADD COLUMN collection TEXT;
