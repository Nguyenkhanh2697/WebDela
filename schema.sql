-- ============================================================
-- SCHEMA D1 — chạy lệnh này 1 lần để tạo bảng (xem hướng dẫn trong
-- CLOUDFLARE-SETUP.md). Thay thế 2 collection "products" và "orders"
-- của Firestore.
-- ============================================================

CREATE TABLE IF NOT EXISTS products (
  id            TEXT PRIMARY KEY,
  code          TEXT,                         -- Mã sản phẩm/SKU do shop tự đặt (hiện trong Google Sheet đơn hàng)
  name          TEXT NOT NULL,
  nameEn        TEXT,
  description   TEXT,
  descriptionEn TEXT,
  material      TEXT,
  materialEn    TEXT,
  cat           TEXT,                          -- nhiều danh mục cách nhau bởi dấu phẩy, VD: "dam,vay"
  collection    TEXT,                          -- bộ sưu tập theo mùa/kiểu dáng (đồ ngắn/dài/hè/đông), cách nhau bởi dấu phẩy
  pattern       TEXT,                          -- họa tiết (trơn/hoa nhí/da báo/kẻ sọc/caro/chấm bi), cách nhau bởi dấu phẩy
  price         INTEGER NOT NULL DEFAULT 0,
  oldPrice      INTEGER,
  badge         TEXT,
  colors        TEXT NOT NULL DEFAULT '[]',   -- JSON array, vd: ["den","trang"]
  sizes         TEXT NOT NULL DEFAULT '[]',
  soldOut       TEXT NOT NULL DEFAULT '[]',
  stock         INTEGER NOT NULL DEFAULT 0,
  rating        REAL NOT NULL DEFAULT 5.0,
  reviews       INTEGER NOT NULL DEFAULT 0,
  best          INTEGER NOT NULL DEFAULT 0,   -- 0/1 (SQLite không có boolean riêng)
  trend         INTEGER NOT NULL DEFAULT 0,
  isNew         INTEGER NOT NULL DEFAULT 0,
  isPreOrder    INTEGER NOT NULL DEFAULT 0,  -- nhãn "Pre-order" — hàng đặt trước, chưa có sẵn giao ngay
  isHidden      INTEGER NOT NULL DEFAULT 0,  -- ẩn khỏi trang Tổng hợp sản phẩm/trang chủ — chỉ truy cập qua link riêng /?sp={id}
  reviewSourceId TEXT,                        -- id sản phẩm "gốc" cùng liên kết đánh giá (tự gán khi Nhân bản) — cùng 1 món hàng
                                               -- thật bán giá khác nhau (landing/thường) sẽ HIỂN THỊ CHUNG đánh giá 2 chiều, không
                                               -- phải thêm 2 lần
  featured      INTEGER NOT NULL DEFAULT 0,   -- admin ghim thủ công vào mục "Sản phẩm nổi bật"
  featuredOrder INTEGER NOT NULL DEFAULT 0,   -- thứ tự hiển thị trong mục "Sản phẩm nổi bật" (số nhỏ hơn hiện trước)
  bestSeller    INTEGER NOT NULL DEFAULT 0,   -- admin ghim thủ công vào mục "Được nhiều người mua"
  bestSellerOrder INTEGER NOT NULL DEFAULT 0, -- thứ tự hiển thị trong mục "Được nhiều người mua"
  sortOrder     INTEGER NOT NULL DEFAULT 0,   -- thứ tự hiển thị mặc định (trang Tổng hợp sản phẩm, Mới về...) — số nhỏ hơn hiện trước
  images        TEXT NOT NULL DEFAULT '[]',   -- JSON array các URL /media/...
  videos        TEXT NOT NULL DEFAULT '[]',
  createdAt     TEXT NOT NULL,
  updatedAt     TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_products_cat ON products(cat);
CREATE INDEX IF NOT EXISTS idx_products_code ON products(code);

CREATE TABLE IF NOT EXISTS orders (
  id         TEXT PRIMARY KEY,
  orderNo    TEXT,
  name       TEXT,
  phone      TEXT,
  address    TEXT,
  note       TEXT,
  items      TEXT NOT NULL DEFAULT '[]',      -- JSON array
  subtotal   INTEGER NOT NULL DEFAULT 0,
  lang       TEXT DEFAULT 'vi',
  createdAt  TEXT NOT NULL,
  -- Nguồn quảng cáo (UTM) dẫn tới đơn này — xem js/utm.js. Cột này thêm sau qua
  -- migration-add-utm.sql; nếu tạo DB mới từ đầu bằng file schema.sql này thì đã có sẵn luôn.
  utmSource   TEXT DEFAULT '',
  utmMedium   TEXT DEFAULT '',
  utmCampaign TEXT DEFAULT '',
  utmContent  TEXT DEFAULT '',
  utmTerm     TEXT DEFAULT '',
  fbclid      TEXT DEFAULT '',
  gclid       TEXT DEFAULT '',
  landingPage TEXT DEFAULT '',
  -- Trạng thái xử lý đơn (migration-add-order-status.sql)
  status      TEXT DEFAULT 'new',
  staffNote   TEXT DEFAULT '',
  statusAt    TEXT DEFAULT '',
  callCount   INTEGER DEFAULT 0,
  history     TEXT DEFAULT '[]'
);

CREATE INDEX IF NOT EXISTS idx_orders_createdAt ON orders(createdAt);

CREATE TABLE IF NOT EXISTS reviews (
  id           TEXT PRIMARY KEY,
  productId    TEXT NOT NULL,
  reviewerName TEXT NOT NULL,
  avatarUrl    TEXT,
  rating       INTEGER NOT NULL DEFAULT 5,
  variant      TEXT,                        -- vd: "Đen, Size L"
  content      TEXT,
  images       TEXT NOT NULL DEFAULT '[]',   -- JSON array các URL /media/...
  sellerReply  TEXT,
  likes        INTEGER NOT NULL DEFAULT 0,
  createdAt    TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reviews_productId ON reviews(productId);

-- Nội dung trang chủ admin chỉnh sửa được (ảnh banner, danh mục, câu chuyện thương hiệu...)
CREATE TABLE IF NOT EXISTS site_content (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

-- Tài khoản quản trị (xem migration-add-admins.sql)
CREATE TABLE IF NOT EXISTS admins (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  email      TEXT NOT NULL UNIQUE,
  pass_hash  TEXT NOT NULL,
  salt       TEXT NOT NULL,
  role       TEXT NOT NULL DEFAULT 'staff',
  created_at TEXT NOT NULL DEFAULT ''
);
