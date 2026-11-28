-- ============================================================
-- Thêm cột lưu nguồn quảng cáo (UTM) cho bảng orders — để biết đúng 1 đơn hàng đến từ
-- chiến dịch/nội dung quảng cáo nào (utm_source, utm_medium, utm_campaign, utm_content,
-- utm_term) thay vì chỉ biết chung chung "có đơn", đặc biệt hữu ích khi chạy nhiều mẫu
-- quảng cáo (content) cùng lúc trong 1 chiến dịch và cần biết mẫu nào ra đơn nhiều nhất.
-- Chạy 1 lần: wrangler d1 execute <TÊN_DB> --remote --file=migration-add-utm.sql
-- ============================================================
ALTER TABLE orders ADD COLUMN utmSource   TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN utmMedium   TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN utmCampaign TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN utmContent  TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN utmTerm     TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN fbclid      TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN gclid       TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN landingPage TEXT DEFAULT '';
