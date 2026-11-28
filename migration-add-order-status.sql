-- ============================================================
-- Theo dõi xử lý đơn hàng trong trang admin (tab Đơn hàng):
--   status    : new (Chờ gọi) · noanswer (Không nghe máy) · confirmed (Đã xác nhận)
--               · shipping (Đang giao) · done (Đã nhận hàng) · returned (Hoàn hàng) · cancelled (Huỷ)
--   staffNote : ghi chú gần nhất của shop (khách không thấy)
--   statusAt  : lúc đổi trạng thái gần nhất
--   callCount : số lần gọi mà khách không nghe máy
--   history   : JSON mảng lịch sử [{s, from, note, at}] — ai làm gì lúc nào
-- Đơn cũ tự nhận trạng thái "Chờ gọi". Chỉ THÊM cột, không xoá dữ liệu gì.
-- Chạy 1 lần: wrangler d1 execute dela-db --remote --file=migration-add-order-status.sql
-- ============================================================
ALTER TABLE orders ADD COLUMN status    TEXT DEFAULT 'new';
ALTER TABLE orders ADD COLUMN staffNote TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN statusAt  TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN callCount INTEGER DEFAULT 0;
ALTER TABLE orders ADD COLUMN history   TEXT DEFAULT '[]';
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
