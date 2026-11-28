-- ============================================================
-- MIGRATION: thêm cột "sortOrder" (thứ tự hiển thị sản phẩm do admin tự sắp xếp
-- bằng nút ▲▼ trong trang quản trị). Áp dụng cho TẤT CẢ nơi hiển thị danh sách
-- sản phẩm theo thứ tự mặc định: trang Tổng hợp sản phẩm (danh mục/collection)
-- và các mục "Mới về / Xu hướng" ở trang chủ. Số càng NHỎ càng hiện trước.
-- Chỉ cần chạy 1 LẦN nếu database đã tồn tại từ trước.
--   wrangler d1 execute dela-db --remote --file=./migration-add-sort-order.sql
-- ============================================================
ALTER TABLE products ADD COLUMN sortOrder INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_products_sortOrder ON products(sortOrder);
