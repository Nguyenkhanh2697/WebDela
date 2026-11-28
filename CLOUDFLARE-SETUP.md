# Hướng dẫn chuyển từ Firebase sang Cloudflare (R2 + D1 + Pages Functions)

Toàn bộ backend (database sản phẩm/đơn hàng + lưu trữ ảnh/video + đăng nhập admin)
giờ chạy trên hạ tầng Cloudflare, **miễn phí** cho quy mô shop nhỏ, không có kiểu
"ngủ sau 7 ngày" như Supabase, và không tính phí băng thông ra (egress) cho R2 —
rất hợp để lưu video sản phẩm.

## Kiến trúc mới

| Trước (Firebase) | Giờ (Cloudflare) |
|---|---|
| Firestore (database sản phẩm/đơn hàng) | **D1** — SQLite serverless |
| Storage (ảnh/video) | **R2** — object storage, không phí egress |
| Authentication (đăng nhập admin) | Cookie phiên tự ký (HMAC), kiểm tra qua Pages Functions |
| Hosting tĩnh (index.html, admin.html...) | **Cloudflare Pages** |
| Không có server riêng | **Pages Functions** (thư mục `/functions`) — API tự động chạy cùng domain với web |

## Bước 1 — Cài Wrangler CLI & đăng nhập

```bash
npm install -g wrangler
wrangler login
```

## Bước 2 — Tạo D1 database

```bash
wrangler d1 create dela-db
```

Lệnh này in ra một `database_id` — copy giá trị đó, dán vào file `wrangler.toml`
ở dòng `database_id = "DÁN_DATABASE_ID_CỦA_BẠN_VÀO_ĐÂY"`.

Sau đó tạo bảng (chạy 1 lần):

```bash
wrangler d1 execute dela-db --remote --file=./schema.sql
```

## Bước 3 — Tạo R2 bucket (lưu ảnh/video)

```bash
wrangler r2 bucket create dela-media
```

Bucket name mặc định trong `wrangler.toml` đã là `dela-media` — nếu bạn đặt tên
khác thì sửa lại dòng `bucket_name` cho khớp.

## Bước 4 — Đặt mật khẩu đăng nhập admin (Cloudflare secrets)

Vì chỉ có 1 tài khoản admin nên không cần cả hệ thống Auth phức tạp — chỉ cần
3 secret sau (không được để lộ, không nằm trong code):

```bash
wrangler pages secret put ADMIN_EMAIL --project-name dela-web
# nhập email bạn muốn dùng để đăng nhập trang admin.html

wrangler pages secret put ADMIN_PASSWORD --project-name dela-web
# nhập mật khẩu admin

wrangler pages secret put ADMIN_SESSION_SECRET --project-name dela-web
# nhập một chuỗi ngẫu nhiên dài, bí mật (dùng để ký cookie đăng nhập) —
# có thể tự tạo nhanh bằng lệnh: openssl rand -hex 32
```

## Bước 5 — Deploy

```bash
wrangler pages deploy . --project-name dela-web
```

Lần đầu chạy, Wrangler sẽ hỏi tạo project mới — chọn "Create a new project".
Từ lần sau, chỉ cần chạy lại đúng lệnh `wrangler pages deploy .` để cập nhật.

Wrangler sẽ tự động phát hiện thư mục `/functions` và deploy làm API, tự gắn
binding D1 (`DB`) + R2 (`MEDIA`) theo cấu hình trong `wrangler.toml`.

## Bước 6 — Kiểm tra

1. Mở `https://dela-web.pages.dev` (hoặc domain riêng nếu đã gắn) → trang chủ tải
   sản phẩm mẫu bình thường (không đổi gì so với trước).
2. Mở `https://dela-web.pages.dev/admin.html` → đăng nhập bằng
   `ADMIN_EMAIL` / `ADMIN_PASSWORD` vừa đặt ở Bước 4.
3. Thử thêm 1 sản phẩm mới có ảnh/video → sau khi lưu, quay lại trang chủ (đợi
   tối đa 20 giây do cơ chế polling, xem ghi chú bên dưới) sẽ thấy sản phẩm hiện lên.

## Vì sao sản phẩm mới không hiện NGAY LẬP TỨC như trước?

Firestore có tính năng đẩy dữ liệu realtime (`onSnapshot`) miễn phí. D1 (SQLite)
không có cơ chế tương đương miễn phí, nên trang web giờ **tự tải lại danh sách
sản phẩm mỗi 20 giây** (`js/data.js`, hàm `syncApiProducts`). Khách đang mở trang
sẽ thấy sản phẩm mới trong vòng tối đa 20 giây mà không cần bấm F5 — đủ nhanh cho
một shop nhỏ, và không tốn nhiều tài nguyên. Nếu muốn nhanh hơn, giảm số `20000`
(mili-giây) trong `js/data.js` xuống, ví dụ `10000` (10 giây) — nhưng đừng quá
thấp vì mỗi lần poll là 1 request tới D1.

## Video sản phẩm

Video tải lên qua admin.html giờ lưu trong R2 và phục vụ qua đường dẫn
`/media/<key>`, hoàn toàn miễn phí băng thông (khác Firebase Storage vốn tính
phí egress). Ô dán link YouTube trong admin.html vẫn hoạt động bình thường —
nếu có thể, ưu tiên dùng YouTube (ở chế độ "Không công khai") cho video dài để
tiết kiệm dung lượng R2.

## Giới hạn cần biết (Cloudflare free tier, tính đến giữa 2026)

- **D1**: 5GB dữ liệu, 5 triệu hàng đọc/ngày, 100.000 hàng ghi/ngày — dư sức cho
  vài trăm sản phẩm và hàng nghìn đơn/tháng.
- **R2**: 10GB lưu trữ miễn phí/tháng, **không tính phí egress** (điểm mạnh nhất
  so với Firebase/Supabase khi có video).
- **Pages Functions**: 100.000 request/ngày miễn phí.
- Không có kiểu "tạm ngưng dự án sau X ngày không hoạt động" như Supabase free tier.

## Khôi phục dữ liệu cũ từ Firebase (nếu cần)

Nếu bạn đã có sản phẩm/đơn hàng thật trong Firestore trước đây, xuất dữ liệu đó
ra JSON (Firebase Console → Firestore → xuất dữ liệu, hoặc dùng `firebase
firestore:export`), rồi viết 1 script nhỏ đọc file JSON đó và gọi lần lượt
`POST /api/products` cho từng sản phẩm để nạp vào D1. Nếu bạn có file export đó,
gửi mình xem qua, mình viết script import giúp.
