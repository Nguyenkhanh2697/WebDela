-- ============================================================
-- MIGRATION: thêm cột "isHidden" (Ẩn khỏi trang Tổng hợp sản phẩm/trang chủ).
-- Dùng cho sản phẩm chỉ muốn bán qua đúng 1 link riêng (VD: giá riêng cho quảng cáo Chuyển
-- đổi, khác giá bán thường trên web) — sản phẩm vẫn truy cập được bình thường qua link
-- /?sp={id}, chỉ là KHÔNG hiện ra khi khách duyệt web/tìm kiếm/lọc sản phẩm thông thường.
-- Chỉ cần chạy 1 LẦN nếu database đã tồn tại từ trước.
--   wrangler d1 execute dela-db --remote --file=./migration-add-hidden.sql
-- ============================================================
ALTER TABLE products ADD COLUMN isHidden INTEGER NOT NULL DEFAULT 0;
