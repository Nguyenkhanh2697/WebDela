-- ============================================================
-- Bảng lưu nội dung trang chủ do admin chỉnh sửa được (ảnh banner, ảnh danh mục,
-- câu chuyện thương hiệu...) — dùng key-value đơn giản để dễ mở rộng thêm mục mới
-- sau này mà không cần đổi cấu trúc bảng lại.
-- Chạy 1 lần: wrangler d1 execute dela-db --remote --file=./migration-add-site-content.sql
-- ============================================================
CREATE TABLE IF NOT EXISTS site_content (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);
