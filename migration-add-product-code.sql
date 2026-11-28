-- ============================================================
-- MIGRATION: thêm cột "code" (Mã sản phẩm / SKU do shop tự đặt) vào bảng products.
-- Mã này được admin nhập tay khi thêm/sửa sản phẩm, và sẽ tự động hiện trong
-- cột "Mã sản phẩm" của Google Sheet mỗi khi khách đặt hàng — thay vì mã UUID
-- hệ thống dài khó đọc.
-- Chỉ cần chạy 1 LẦN nếu database đã tồn tại từ trước.
--   wrangler d1 execute dela-db --remote --file=./migration-add-product-code.sql
-- ============================================================
ALTER TABLE products ADD COLUMN code TEXT;
CREATE INDEX IF NOT EXISTS idx_products_code ON products(code);
