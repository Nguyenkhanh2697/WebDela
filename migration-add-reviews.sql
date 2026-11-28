-- ============================================================
-- MIGRATION: thêm bảng "reviews" (đánh giá khách hàng có ảnh, admin quản lý được).
-- Chỉ cần chạy 1 LẦN DUY NHẤT nếu bạn đã tạo database dela-db từ trước.
-- Nếu tạo database MỚI từ đầu thì không cần — schema.sql đã có sẵn bảng này.
--
-- Cách chạy:
--   wrangler d1 execute dela-db --remote --file=./migration-add-reviews.sql
-- ============================================================

CREATE TABLE IF NOT EXISTS reviews (
  id           TEXT PRIMARY KEY,
  productId    TEXT NOT NULL,
  reviewerName TEXT NOT NULL,
  avatarUrl    TEXT,
  rating       INTEGER NOT NULL DEFAULT 5,
  variant      TEXT,
  content      TEXT,
  images       TEXT NOT NULL DEFAULT '[]',
  sellerReply  TEXT,
  likes        INTEGER NOT NULL DEFAULT 0,
  createdAt    TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reviews_productId ON reviews(productId);
