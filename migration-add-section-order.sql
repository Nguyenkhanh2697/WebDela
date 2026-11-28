-- ============================================================
-- MIGRATION: thêm khả năng sắp xếp thứ tự + ghim thủ công cho mục
-- "Sản phẩm nổi bật" và "Được nhiều người mua" ở trang chủ.
-- Chỉ cần chạy 1 LẦN nếu database đã tồn tại từ trước:
--   wrangler d1 execute dela-db --remote --file=./migration-add-section-order.sql
-- ============================================================
ALTER TABLE products ADD COLUMN featuredOrder INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN bestSeller INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN bestSellerOrder INTEGER NOT NULL DEFAULT 0;
