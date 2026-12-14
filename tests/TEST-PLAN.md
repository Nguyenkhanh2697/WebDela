# Test case toàn app Déla

Tài liệu này chia làm hai phần:

- **Tự động** (`npm test`): chạy trong vài giây, không cần trình duyệt. Mục 1.
- **Thủ công**: những thứ chỉ thấy được khi mở trang thật (giao diện, kéo thả, dark mode, điện thoại, Gemini). Mục 3 trở đi.

Mỗi test case có **ID**, bước làm, kết quả mong đợi và **mức ưu tiên**:
**P0** = lỗi này là mất đơn/mất dữ liệu/lộ dữ liệu, phải sửa ngay · **P1** = hỏng tính năng chính · **P2** = lỗi nhỏ, thẩm mỹ.

---

## 0. Chuẩn bị

| Việc | Cách làm |
|---|---|
| Môi trường thử | **Không thử tấn công trên shop thật.** Deploy nhánh thử: `wrangler pages deploy . --project-name dela-web --branch test` (có link preview riêng). Lưu ý preview dùng chung D1/R2 nếu không tách binding, nên đặt tên dữ liệu thử có tiền tố `TEST-` để xoá sau. |
| Tài khoản | 1 tài khoản chính (`ADMIN_EMAIL`), 1 tài khoản **manager**, 1 **staff**, 1 **sales** (tạo trong mục Tài khoản). |
| Sản phẩm mẫu | `TEST-V01` (có 5 ảnh, 1 video, giá 500.000, giá gốc 650.000, đủ size), `TEST-V02` (hết hàng một size), `TEST-V03` (ẩn `isHidden`), `TEST-V04` (Pre-order), `TEST-V05` (không ảnh). |
| Trình duyệt | Chrome, Safari (macOS), Safari iPhone, Chrome Android, Firefox. Màn 360px, 390px, 768px, 1440px. |
| Công cụ | DevTools (Console, Network, Application → Cookies), chế độ Offline, giới hạn mạng "Slow 3G". |
| File thử | ảnh 3MB `.jpg`, ảnh `.heic` (iPhone), ảnh PNG trong suốt, ảnh 6000×4000, ảnh 200×200, video `.mp4` 20MB, video `.mov`, video 70MB, file `.svg`, file `.html` đổi tên `.jpg`. |
| Khi thấy lỗi | Ghi: ID test · bước làm · kết quả thực tế · ảnh/video màn hình · trình duyệt + kích thước màn · thông báo ở Console (F12). |

---

## 1. Test tự động (`npm test`)

Cần Node ≥ 20. Không cần cài thêm gì.

```
npm test              # chạy tất cả
npm run test:unit     # hàm thuần: guard, auth, escape
npm run test:api      # handler API với DB/R2 giả: login, orders, upload, media, middleware
npm run test:static   # quét toàn dự án: tham chiếu hỏng, id trùng, i18n, SQL↔schema, quyền, bí mật
```

| File | Phủ những gì |
|---|---|
| `tests/unit/guard.test.mjs` | so sánh hằng thời gian, làm sạch chữ, nhận diện ảnh/video theo byte (JPEG/PNG/GIF/WEBP/HEIC/MP4/MOV/WEBM, từ chối HTML/SVG/PHP/EXE), kiểm tra Origin, giới hạn tần suất (có cả khi D1 sập) |
| `tests/unit/auth.test.mjs` | cookie phiên: giả mạo email/hạn/dấu, hết hạn 7 ngày, đổi mật khẩu/secret làm mất phiên, cookie hỏng, phân quyền sales/staff/manager, băm mật khẩu |
| `tests/unit/frontend-escape.test.mjs` | `dlEsc`, `dlJs` (chạy lại chuỗi sau escape phải ra đúng nguyên văn), `dlSafeURL` với 17 payload |
| `tests/api/login.test.mjs` | đăng nhập đúng/sai, không lộ email tồn tại, khoá sau 6 lần sai (email) / 8 lần (IP), body xấu |
| `tests/api/orders.test.mjs` | đơn hợp lệ, **giá do server tính** (bỏ qua giá khách gửi), giảm 5% + freeship từ 3 món, 25 kiểu đơn xấu, chống spam theo IP/số điện thoại, trùng mã đơn, quyền GET/PATCH |
| `tests/api/upload-media.test.mjs` | upload thật/giả (HTML đội lốt .jpg, SVG, .js, .php, .exe), path traversal, quyền, CSRF; `/media` Range 206 (Safari), header an toàn |
| `tests/api/middleware.test.mjs` | chặn `.sql`/`backups`/`wrangler.toml`/`.git`… (cả dạng mã hoá `%2E`), CSRF, `%xx` hỏng, header no-store |
| `tests/static/static.test.mjs` | file nhắc trong HTML có tồn tại; id trùng; hàm `onclick` chưa định nghĩa; thiếu bản dịch EN; khoá `t('…')` không có; id `$('…')` không có trong giao diện; handler quên kiểm tra đăng nhập; SQL nối chuỗi; cột code dùng mà migration chưa tạo; tên biến môi trường gõ sai; `_routes.json`/`_headers`; lộ khoá API |

Hai test được đánh dấu **todo** (hiện là "chưa đạt có chủ đích", không làm đỏ kết quả): URL webhook Google Sheet còn trong code, script CDN chưa có SRI. Xử lý xong thì bỏ `todo`.

Khi một test tự động đỏ: tên test + dòng lỗi cho biết file và dòng. Sửa code chứ đừng sửa test, trừ khi hành vi đã đổi có chủ đích.

**Chưa tự động hoá được** (cần DOM/trình duyệt thật): `dlSanitizeHTML`, trình chỉnh ảnh (canvas), Lottie, kéo thả, Gemini thật, in PDF. Các mục dưới đây phủ phần đó.

---

## 2. Smoke test sau MỖI lần deploy (10 phút)

| ID | Việc | Mong đợi |
|---|---|---|
| SM-1 | Mở trang chủ (cache sạch, `Ctrl+Shift+R`) | Không lỗi đỏ ở Console, ảnh hiện, màn chờ tự tắt |
| SM-2 | Mở 1 sản phẩm → chọn size → bấm đặt | Form mở, tổng tiền đúng |
| SM-3 | Gửi 1 đơn thử (`TEST-`) | Màn cảm ơn; đơn hiện ở admin; Telegram/Sheet nhận |
| SM-4 | Đăng nhập admin | Vào được, số đơn đúng |
| SM-5 | Sửa giá 1 sản phẩm thử, lưu | Trang bán hàng thấy giá mới sau ≤ 20 giây |
| SM-6 | Mở `/migration-add-admins.sql`, `/wrangler.toml`, `/README.md` | Cả ba **404** |
| SM-7 | Bật dark mode, lướt trang chủ + 1 sản phẩm | Không có chữ/icon chìm vào nền |
| SM-8 | `npm test` | Xanh |

---

## 3. Trang bán hàng

### 3.1 Trang chủ & điều hướng
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| HOME-01 | Tải trang lần đầu, mạng chậm (Slow 3G) | Màn chờ hiện rồi tự tắt trong ≤ 8 giây dù mạng lỗi | P1 |
| HOME-02 | Hero banner: chờ vài giây / bấm mũi tên / vuốt (điện thoại) | Đổi slide mượt, chấm trang đúng | P2 |
| HOME-03 | Hero có video (`hero_video`) và không có | Có video: phát tự động, tắt tiếng; không có: chiếu ảnh lookbook | P2 |
| HOME-04 | Thanh thông báo trên cùng chạy chữ | Đổi thông điệp, nút đóng hoạt động, nhớ trạng thái đã đóng | P2 |
| HOME-05 | Mọi liên kết menu (Trang chủ, Nữ, Mới về, Bán chạy, Sale, Yêu thích) | Đúng danh sách, URL/nút Back của trình duyệt chạy đúng | P1 |
| HOME-06 | Menu hamburger điện thoại: mở, đóng, bấm nền | Đóng đúng, không cuộn được trang phía sau khi mở | P1 |
| HOME-07 | Mục "Mùa lễ hội": chữ, khoảng cách, 2 ảnh bộ sưu tập (đồ ngắn / đồ dài) | Cỡ chữ gọn, bấm ảnh mở đúng bộ sưu tập | P2 |
| HOME-08 | Cuộn xuống hết trang, bấm nút "↑" | Về đầu trang mượt; nút chỉ hiện khi đã cuộn | P2 |
| HOME-09 | Dải sản phẩm nổi bật (kéo ngang, mũi tên) | Kéo được, mũi tên ẩn ở đầu/cuối | P2 |
| HOME-10 | Admin bật/tắt mục "ghim nổi bật" | Trang chủ đổi theo thứ tự đã đặt | P1 |
| HOME-11 | Footer: link chính sách, Fanpage; **không còn nút Zalo** | Đúng link, 3 cột (không còn cột Liên hệ) | P2 |

### 3.2 Danh mục & bộ lọc
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| COL-01 | Vào "Tất cả sản phẩm" | Lưới 4/3/2 cột theo màn; ảnh nạp dần (lazy) | P1 |
| COL-02 | Lọc theo danh mục, màu, size, bộ sưu tập, hoạ tiết (tick nhiều) | Kết quả đúng, số đếm bộ lọc đúng | P1 |
| COL-03 | Lọc ra 0 kết quả | Hiện thông báo trống + nút xoá lọc | P2 |
| COL-04 | Sắp xếp (mới, giá tăng/giảm, bán chạy) | Thứ tự đúng | P1 |
| COL-05 | Nút nổi "Bộ lọc & Sắp xếp" (điện thoại) | Ngăn trượt từ phải; đóng bằng nút/nền; không cuộn nền | P1 |
| COL-06 | Sản phẩm `isHidden` | **Không** hiện ở danh sách/tìm kiếm; vẫn vào được bằng link riêng | P0 |
| COL-07 | Sản phẩm hết hàng mọi size | Ảnh mờ, nhãn hết hàng, không đặt được | P1 |
| COL-08 | Phân trang / "xem thêm" với > 40 sản phẩm | Không mất/trùng sản phẩm | P1 |

### 3.3 Chi tiết sản phẩm
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| PD-01 | Mở sản phẩm có 5 ảnh + video | Gallery đúng thứ tự admin đã sắp; ảnh đầu = ảnh bìa; video phát | P1 |
| PD-02 | Mũi tên gallery, thumbnail, vuốt (điện thoại), phóng to | Chuyển ảnh đúng | P1 |
| PD-03 | Chọn màu → ảnh/tên màu đổi | Đúng | P2 |
| PD-04 | Chọn size hết hàng | Ô bị gạch, không chọn được | P0 |
| PD-05 | Bấm đặt khi chưa chọn size | Báo "chọn size", không mở form | P0 |
| PD-06 | Giá gốc + giá bán | Hiện giá gạch, % giảm đúng (làm tròn hợp lý) | P1 |
| PD-07 | Số lượng +/− (tối thiểu 1) | Giá tạm tính đổi theo | P1 |
| PD-08 | Mô tả có emoji/xuống dòng/HTML (`<b>`) | Hiển thị đúng; **thẻ `<script>` bị loại** | P0 |
| PD-09 | Đánh giá: ảnh khách, trả lời của shop, sắp xếp, ngăn xem tất cả | Đúng; tên có ký tự `<` hiện nguyên chữ chứ không thành thẻ | P0 |
| PD-10 | Thanh mua dính (điện thoại) + nút tim | Không đè nội dung; hiện đúng giá | P1 |
| PD-11 | Sản phẩm Pre-order | Nhãn, thông báo thời gian chờ | P1 |
| PD-12 | Đồng hồ đếm ngược ưu đãi | Đếm đúng, hết giờ không hiện số âm | P2 |
| PD-13 | Vào bằng link `/?sp=<id>` và `/p/V38` | Mở đúng sản phẩm (`/p/` chuyển hướng) | P1 |
| PD-14 | Sản phẩm không có ảnh | Hiện khung trống, không vỡ layout | P2 |
| PD-15 | Gợi ý "Có thể bạn cũng thích" | Không gồm chính nó, không gồm sản phẩm ẩn | P1 |

### 3.4 Yêu thích (tim Lottie)
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| WL-01 | Bấm tim ở thẻ sản phẩm | Animation nảy + tô đầy; số ở header tăng; header tim đầy | P1 |
| WL-02 | Bấm lần nữa | Animation chạy ngược; số giảm | P1 |
| WL-03 | Bấm tim ở trang chi tiết và thanh dính | Hai nút cùng đồng bộ trạng thái | P1 |
| WL-04 | Tải lại trang | Trạng thái tim được giữ | P1 |
| WL-05 | Mở trang Yêu thích; bỏ tim 1 sản phẩm | Thẻ biến mất ngay; trang rỗng có nút quay về | P1 |
| WL-06 | Chặn mạng tới cdnjs (thư viện Lottie không tải được) | Vẫn bấm được, hiện tim SVG cũ | P1 |
| WL-07 | Dark mode: tim ở header/chi tiết | Tim sáng, nhìn rõ; tim trên ảnh vẫn đen trên nút trắng | P1 |
| WL-08 | Lướt nhanh 100 thẻ | Không giật; Console không báo lỗi | P2 |

### 3.5 Giỏ hàng / danh sách tư vấn
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| CART-01 | Thêm 2 sản phẩm khác nhau | Badge = tổng số lượng | P1 |
| CART-02 | Thêm cùng sản phẩm + màu + size 2 lần | Gộp dòng, số lượng +1 | P1 |
| CART-03 | Đổi số lượng, xoá dòng, xoá hết | Tổng tiền đúng, giỏ trống có thông báo | P1 |
| CART-04 | Từ 3 món | Hiện "giảm 5%" và "miễn phí ship" đúng điều kiện | P0 |
| CART-05 | Tải lại trang | Giỏ được giữ (nếu thiết kế lưu) hoặc rõ ràng là mất | P1 |
| CART-06 | Admin đổi giá sản phẩm khi khách đang có giỏ | Đặt hàng dùng **giá mới**; hiển thị khớp với tiền server tính | P0 |
| CART-07 | Admin xoá sản phẩm khi khách đang có trong giỏ | Báo "không còn bán, tải lại trang", không treo | P0 |
| CART-08 | Admin tắt giỏ hàng / chuyển chế độ đặt qua Messenger | Nút và luồng đổi đúng | P1 |

### 3.6 Đặt hàng
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| ORD-01 | Đặt hợp lệ (đủ tên, SĐT, tỉnh, phường, địa chỉ) | Màn cảm ơn; mã đơn; hoá đơn đúng; đơn có ở admin; Telegram + Sheet nhận **đúng 1 lần** | P0 |
| ORD-02 | Bỏ trống từng ô | Báo lỗi đỏ đúng ô, focus vào ô đầu tiên sai | P0 |
| ORD-03 | SĐT: `0901234567`, `+84901234567`, `090 123 4567`, `090.123.4567` | Hợp lệ | P0 |
| ORD-04 | SĐT: `12345`, `abcdefghij`, `+14155550123`, `0901234` | Báo sai | P0 |
| ORD-05 | Tên có dấu, dấu nháy `O'Brien`, emoji, `<b>x</b>` | Lưu và hiện nguyên chữ ở admin/Telegram/Excel, không vỡ định dạng | P0 |
| ORD-06 | Bấm "Xác nhận" 5 lần liên tiếp rất nhanh | Chỉ **1 đơn** | P0 |
| ORD-07 | Tắt mạng rồi đặt | Báo lỗi, nút bật lại, **không** hiện màn cảm ơn, **không** bắn Pixel Purchase | P0 |
| ORD-08 | Mạng chập chờn: gửi lại cùng mã đơn | Không có đơn thứ 2 ở admin/Sheet | P0 |
| ORD-09 | Sửa giá trên DevTools (Network → chỉnh payload) rồi gửi | Tiền ở admin theo **giá server** | P0 |
| ORD-10 | Đặt 9 đơn liên tiếp từ 1 mạng | Đơn thứ 9 bị 429, khách thấy thông báo nhẹ nhàng | P1 |
| ORD-11 | Ghi chú rất dài (5.000 ký tự) | Bị cắt 500, không lỗi | P2 |
| ORD-12 | Đặt từ link quảng cáo `?utm_source=facebook&utm_content=abc&fbclid=x` | Admin thấy đúng nguồn/chiến dịch | P1 |
| ORD-13 | Đặt bằng tiếng Anh | Đơn lưu `lang=en`, chữ EN trên hoá đơn | P2 |
| ORD-14 | Đặt hàng sản phẩm Pre-order | Ghi nhận bình thường, hiện nhãn | P1 |
| ORD-15 | Trang `/cam-on` mở thẳng (không có đơn) | Hiện lời cảm ơn chung, ẩn khối hoá đơn | P2 |

### 3.7 Mua nhanh (`quickbuy`) và tìm kiếm
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| QB-01 | Bấm biểu tượng giỏ trên thẻ sản phẩm | Mở trang/popup mua nhanh; chọn màu, size, số lượng | P1 |
| QB-02 | Đặt từ mua nhanh xong | Dòng giỏ tạm bị xoá, không trùng | P1 |
| QB-03 | Dark mode: icon giỏ trên nền tròn trắng | Icon **tối**, nhìn rõ | P1 |
| SRCH-01 | Gõ `dam`, `đầm`, `DAM`, mã `V38` | Tìm đúng (không phân biệt hoa/thường, có/không dấu nếu hỗ trợ) | P1 |
| SRCH-02 | Gõ `<script>alert(1)</script>` | Hiện chữ nguyên văn, không chạy mã | P0 |
| SRCH-03 | Không có kết quả | Thông báo trống | P2 |
| SRCH-04 | Gõ nhanh, xoá nhanh | Không hiện kết quả của lần gõ cũ | P2 |

### 3.8 Ngôn ngữ & dark mode
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| I18N-01 | Đổi VI ↔ EN ở mọi trang | Không còn chữ Việt lẫn trong bản EN (xem cả popup, footer, lỗi form, toast) | P1 |
| I18N-02 | Giá, ngày tháng, số lượng | Định dạng đúng ngôn ngữ | P2 |
| DARK-01 | Bật dark mode ở từng trang: chủ, danh mục, chi tiết, giỏ, đặt hàng, cảm ơn, tìm kiếm, yêu thích, chính sách | Chữ/icon/nút đều đọc rõ; không còn nền trắng chói không chủ đích | P1 |
| DARK-02 | Nút `.btn-solid` (về trang chủ, đặt hàng) | Nền kem, chữ tối | P1 |
| DARK-03 | Mũi tên hero, mũi tên băng chuyền, "+" hotspot, mũi tên gallery | Icon tối trên nền tròn trắng | P1 |
| DARK-04 | Ngăn bộ lọc, ngăn đánh giá, popup khuyến mãi | Nền/chữ đúng tối | P1 |
| DARK-05 | Đổi chế độ khi đang mở popup | Cập nhật ngay, không cần tải lại | P2 |
| DARK-06 | Tải lại trang | Nhớ lựa chọn | P2 |

### 3.9 Chính sách, SEO, chia sẻ
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| POL-01 | Mở: bảo mật, vận chuyển, đổi trả, điều khoản, hướng dẫn size | Nội dung đúng; phí ship khớp cài đặt admin | P1 |
| POL-02 | Câu liên hệ ở các trang chính sách | Khớp việc đã ẩn Zalo (không dẫn tới nút không còn) | P2 |
| SEO-01 | `/sitemap.xml` | XML hợp lệ, có trang chủ + sản phẩm hiển thị, **không** có sản phẩm ẩn | P1 |
| SEO-02 | `/robots.txt` | Chặn `/admin.html` và `/api/` | P2 |
| SEO-03 | Dán `/p/V38` vào Messenger/Zalo | Hiện thẻ xem trước có ảnh + tên + giá | P1 |
| SEO-04 | `/p/` + mã không tồn tại | Chuyển về trang chủ | P2 |
| SEO-05 | Dữ liệu JSON-LD sản phẩm | Hợp lệ ở công cụ kiểm tra của Google | P2 |
| SEO-06 | Mở URL không tồn tại | Trang 404 đúng giao diện shop | P2 |

---

## 4. Trang quản trị

### 4.1 Đăng nhập, tài khoản, phân quyền
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| LOG-01 | Đăng nhập đúng | Vào được; hiện email + vai trò | P0 |
| LOG-02 | Sai mật khẩu | Báo lỗi chung chung, không nói email có tồn tại hay không | P0 |
| LOG-03 | Sai 7 lần liên tiếp | Lần 7 báo "thao tác quá nhanh"; đúng mật khẩu lúc đó vẫn bị khoá tới hết thời gian chờ | P0 |
| LOG-04 | Đăng xuất | Về màn khoá; nút Back không xem lại được dữ liệu admin | P0 |
| LOG-05 | Mở `/admin.html` ở tab ẩn danh | Hiện màn đăng nhập, **không** tải dữ liệu đơn/khách | P0 |
| LOG-06 | Sửa/xoá cookie `dela_session` trong DevTools | Bị đăng xuất | P0 |
| LOG-07 | Đổi `ADMIN_PASSWORD` trong Cloudflare | Mọi phiên cũ bị đăng xuất | P1 |
| ACC-01 | Manager tạo tài khoản mới (email lạ, mật khẩu < 8 ký tự) | Từ chối | P1 |
| ACC-02 | Tạo tài khoản trùng email (kể cả hoa/thường) | Từ chối | P1 |
| ACC-03 | Đổi quyền, xoá tài khoản khác | Có hiệu lực ngay ở lần gọi API kế tiếp | P1 |
| ACC-04 | Tự xoá/tự hạ quyền mình | Bị từ chối | P0 |
| ACC-05 | Đổi mật khẩu (sai mật khẩu cũ 7 lần) | Bị khoá tạm | P1 |
| ACC-06 | **sales**: chỉ thấy Tổng quan + Đơn hàng; gõ thẳng `switchView('products')` ở Console | API trả 403, không sửa được | P0 |
| ACC-07 | **staff**: thấy mọi mục trừ quản lý tài khoản | Đúng | P0 |
| ACC-08 | **sales** gọi `POST /api/products` bằng curl với cookie của mình | 403 | P0 |

### 4.2 Sản phẩm
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| PROD-01 | Thêm mới đủ trường | Lưu; hiện ở danh sách admin và trang bán hàng | P0 |
| PROD-02 | Để trống tên / giá âm / giá chữ / giá `1e12` | Báo lỗi rõ, không lưu | P0 |
| PROD-03 | Sửa rồi lưu; mở lại | Mọi trường giữ nguyên (nhất là màu, size, danh mục nhiều lựa chọn) | P0 |
| PROD-04 | Xoá sản phẩm | Hỏi xác nhận; biến mất khỏi web | P0 |
| PROD-05 | Nhân bản | Bản sao có mã mới, đánh giá liên kết đúng | P1 |
| PROD-06 | Tên có `<`, `"`, `'`, emoji, tiếng Việt | Lưu nguyên; web hiển thị không vỡ | P0 |
| PROD-07 | Mô tả có `<script>`/`onerror=` | Web **không** chạy mã | P0 |
| PROD-08 | Bản xem trước bên phải form | Cập nhật khi gõ; giá sale tính % đúng | P2 |
| PROD-09 | Đánh dấu hết hàng từng size | Web gạch đúng size đó | P0 |
| PROD-10 | Ghim nổi bật + thứ tự; ▲▼ sắp xếp | Thứ tự trên web đúng | P1 |
| PROD-11 | Đóng form khi đang sửa dở | Hỏi có bỏ thay đổi không (hoặc ghi rõ hành vi) | P1 |
| PROD-12 | Hai nhân viên cùng sửa một sản phẩm | Người lưu sau ghi đè; không lỗi 500 | P1 |
| PROD-13 | Nút "AI viết mô tả", "Chèn khung mẫu" | Điền đúng ô; sửa tay được | P2 |
| PROD-14 | Tự dịch EN khi gõ VI | Điền vào ô EN, sửa tay thì không bị ghi đè lại | P2 |

### 4.3 Ảnh & video sản phẩm
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| IMG-01 | Bấm chọn nhiều ảnh cùng lúc | Thêm đủ, đếm `n/10` | P1 |
| IMG-02 | **Kéo ảnh từ máy thả vào khung** | Thêm như chọn file; khung đổi màu khi kéo qua | P1 |
| IMG-03 | Thả file không phải ảnh | Báo bỏ qua, không lỗi | P1 |
| IMG-04 | Thêm tới ảnh thứ 11 | Báo đủ 10, không thêm | P1 |
| IMG-05 | **Kéo ảnh đổi thứ tự**; kéo vào ô đầu | Ảnh thành ảnh bìa; số thứ tự cập nhật; lưu xong web đúng thứ tự | P0 |
| IMG-06 | Kéo ảnh ra ngoài lưới rồi thả | Không đổi gì, không kẹt trạng thái kéo | P1 |
| IMG-07 | Bấm ✕ rồi lưu | Ảnh biến khỏi sản phẩm | P1 |
| IMG-08 | Ảnh `.heic` iPhone | Hiện xem trước (hoặc báo rõ không hỗ trợ) | P1 |
| IMG-09 | Ảnh PNG trong suốt | Giữ trong suốt (WebP), không thành nền đen | P2 |
| IMG-10 | Ảnh 6000×4000 | Nén còn ≤ 2400px, nét, tải nhanh | P1 |
| IMG-11 | Ảnh `.html` đổi tên `.jpg` | Server từ chối (415), báo lỗi dễ hiểu | P0 |
| IMG-12 | Upload khi mất mạng giữa chừng | Báo lỗi, không lưu sản phẩm nửa vời | P0 |
| VID-01 | Thêm video `.mp4` 20MB | Có xem trước, lưu được | P1 |
| VID-02 | Video 70MB | Báo quá 50MB, bỏ qua | P1 |
| VID-03 | Dán link YouTube/.mp4 | Hiện như video "Link" | P1 |
| VID-04 | Trang bán hàng phát video **trên iPhone Safari**, tua giữa chừng | Tua được (Range 206) | P0 |

### 4.4 Trình chỉnh ảnh (Photoshop-style)
Mở bằng nút **🖌 Chỉnh ảnh** trên ảnh sản phẩm, hoặc mục **Chỉnh ảnh** ở menu.

| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| PE-01 | Mở ảnh 3MB | Hiện trong ≤ 2 giây, vừa khung | P1 |
| PE-02 | Mở ảnh 6000×4000 | Không treo trình duyệt; tự thu về ≤ 4096px | P0 |
| PE-03 | Mở ảnh nhỏ 200×200 | Hiện được, tab Nét HD hỏi/báo phóng to | P2 |
| PE-04 | Bộ lọc: bấm từng bộ | Xem trước ngay trên ảnh; kéo cường độ 0–100 mượt | P1 |
| PE-05 | Chỉnh màu: kéo từng thanh; **nháy đúp thanh** | Đổi theo thời gian thực; nháy đúp về 0 | P1 |
| PE-06 | "Tự động làm đẹp" trên ảnh tối, ảnh sáng, ảnh đã đẹp | Cải thiện, không cháy/nhợt | P1 |
| PE-07 | Nét HD: độ nét/clarity/khử nhiễu; "Tăng nét HD tự động" | Rõ vải; không viền sáng quá đà | P1 |
| PE-08 | Nét HD: phóng to ×2 | Áp dụng được; ảnh lớn hơn nhưng không quá 4096px | P1 |
| PE-09 | Bấm giữ **👁 Ảnh gốc** | Thấy ảnh gốc, thả ra quay lại | P1 |
| PE-10 | Cắt: chọn từng tỉ lệ, kéo khung, 4 góc | Khung giữ tỉ lệ, không vượt ảnh | P1 |
| PE-11 | Nghiêng ±30° rồi áp dụng | Không để lại góc trống | P1 |
| PE-12 | Xoay trái/phải, lật ngang/dọc | Đúng hướng | P1 |
| PE-13 | Xoá vật thể: tô → xoá (lần đầu tải model 28MB) | Có % tiến độ; vùng tô được vẽ lại, **phần còn lại không đổi** | P1 |
| PE-14 | Xoá vật thể khi model chưa có trên R2 | Báo lỗi rõ, editor vẫn dùng được | P1 |
| PE-15 | Chữ: thêm nhãn SALE/NEW/-20%, chữ tự gõ, emoji | Hiện; kéo di chuyển; đổi cỡ/xoay/màu/viền/bóng | P1 |
| PE-16 | Chữ tiếng Việt có dấu, xuống dòng, **nháy đúp để sửa** | Đúng | P1 |
| PE-17 | Chọn chữ rồi nhấn Delete/Backspace (không đang gõ trong ô) | Xoá chữ | P2 |
| PE-18 | Khung & nền: 3:4 với nền trắng/màu/mờ theo ảnh, viền 10% | Ảnh nằm giữa, không méo | P1 |
| PE-19 | Hoàn tác/làm lại 14+ lần; `Ctrl+Z`, `Ctrl+Shift+Z` | Đúng thứ tự; luôn giữ được ảnh gốc | P1 |
| PE-20 | Đổi tab công cụ khi đang có chỉnh màu/chữ chưa áp dụng | Được gộp vào ảnh, có thông báo, không mất | P0 |
| PE-21 | Lưu: 4 mức (Nhẹ web / HD / Gốc / PNG) | Kích thước và định dạng đúng như mô tả; dòng "Kết quả: W×H" khớp file | P0 |
| PE-22 | Lưu rồi mở lại ảnh trong sản phẩm | Ảnh đã thay; bấm Lưu sản phẩm thì lên web | P0 |
| PE-23 | Bấm Huỷ khi đã chỉnh | Hỏi xác nhận; không đổi ảnh gốc | P0 |
| PE-24 | Phím `Esc` | Đóng hộp lưu, hoặc huỷ | P2 |
| PE-25 | Điện thoại 390px: thanh công cụ trượt ngang ở đáy, bảng tuỳ chọn cuộn | Dùng được bằng ngón tay (kéo cọ, kéo khung, kéo chữ) | P1 |
| PE-26 | Rê/zoom bằng `Ctrl+cuộn`, nút ± | Mượt | P2 |
| PE-27 | Mở/đóng editor 20 lần liên tiếp | Bộ nhớ không phình mãi (xem tab Memory) | P2 |

### 4.5 Ghép ảnh
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| COLL-01 | Từ form sản phẩm bấm "Ghép các ảnh này thành 1 ảnh" | Mở tab Ghép ảnh với các ảnh hiện có; ảnh ghép được thêm vào cuối danh sách | P1 |
| COLL-02 | Từ mục Chỉnh ảnh: "Tạo ảnh ghép", "Ghép từ nhiều ảnh trên máy…" | Mở đúng; ảnh ghép vào danh sách để tải về | P1 |
| COLL-03 | Chọn từng bố cục (14 loại) | Ô sắp đúng, số ảnh khớp | P1 |
| COLL-04 | Thêm ảnh thứ 3, 5, 7 | Tự chuyển bố cục phù hợp | P2 |
| COLL-05 | Kéo ảnh trong ô; thanh thu phóng ô | Ảnh dịch/phóng, không hở nền | P1 |
| COLL-06 | Bấm ô trống → chọn ảnh | Ảnh vào đúng ô | P1 |
| COLL-07 | Hoán đổi ô; bấm ảnh ở khay | Đúng; ảnh đang ở ô khác thì hai ô đổi chỗ | P1 |
| COLL-08 | Khoảng cách/lề/bo góc/màu nền; từng tỉ lệ khung | Xem trước khớp ảnh cuối | P1 |
| COLL-09 | Kéo ảnh từ máy thả vào khung giữa | Thêm vào khay | P2 |
| COLL-10 | "Dùng ảnh ghép này" → chỉnh màu/thêm chữ → Lưu | Ảnh cuối có đủ mọi bước | P1 |
| COLL-11 | Xoá ảnh khỏi khay khi đang dùng trong ô | Ô thành trống, không lỗi | P1 |
| COLL-12 | Bấm Lưu khi chưa có ảnh nào | Báo "ghép ảnh trước", không tạo ảnh trắng | P1 |

### 4.6 Studio AI (cần `GEMINI_API_KEY`)
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| AI-00 | Mở Studio AI khi **chưa** có key | Thanh vàng hướng dẫn; tab Báo giá vẫn dùng được; nút AI báo thiếu key, không treo | P0 |
| AI-01 | Có key: thanh xanh, hiện tên model | Đúng | P1 |
| AI-02 | Tạo ảnh "Người mẫu mặc" với 1 ảnh sản phẩm | Ảnh ra ≤ 40s; **váy giữ đúng màu/hoạ tiết** | P1 |
| AI-03 | Từng kiểu: đường phố, studio, flatlay, cận chất liệu, banner, đổi nền, tự do | Ra ảnh đúng ý | P1 |
| AI-04 | Kiểu cần ảnh mà không có ảnh | Báo rõ, không gọi API | P1 |
| AI-05 | Khổ 3:4, 1:1, 4:5, 9:16, 16:9; 1K/2K/4K; 1–4 ảnh | Đúng tỉ lệ, đúng số ảnh | P1 |
| AI-06 | "✨ AI viết giúp" với ý tưởng tiếng Việt | Ra mô tả tiếng Anh chi tiết | P2 |
| AI-07 | Kết quả: Tải về / Chỉnh sửa / Làm tiếp từ ảnh này | Đúng; "Chỉnh sửa" mở trình chỉnh với ảnh đó | P1 |
| AI-08 | **Thêm vào sản phẩm…** | Tìm sản phẩm, chọn; ảnh vào cuối; sản phẩm giữ nguyên các trường khác | P0 |
| AI-09 | Thêm vào sản phẩm đã đủ 10 ảnh | Báo đủ, không thêm | P1 |
| AI-10 | Tạo video 8 giây 9:16 từ 1 ảnh | Xong trong ≤ 3 phút; xem được; có tiếng | P1 |
| AI-11 | Video dài 15 giây; khổ 16:9 | Đúng thông số | P1 |
| AI-12 | Video: đóng/đổi tab khi đang tạo | Quay lại vẫn còn kết quả hoặc báo rõ | P1 |
| AI-13 | Video quá 100 giây | Không bị Cloudflare 524 (server giữ kết nối) | P0 |
| AI-14 | Thêm video vào sản phẩm | Tải lên R2, hiện ở trang sản phẩm | P0 |
| AI-15 | Nội dung bị Gemini từ chối (vi phạm chính sách) | Báo tiếng Việt dễ hiểu | P1 |
| AI-16 | Key sai / hết tiền / free tier | Báo đúng nguyên nhân | P1 |
| AI-17 | Gọi 31 ảnh/10 phút | Bị 429 | P1 |
| AI-18 | Tài khoản **sales** thử gọi `/api/gemini` | 403 | P0 |
| AI-19 | Tab "🤖 Sửa bằng AI" trong trình chỉnh ảnh: từng gợi ý | Ảnh đổi; hoàn tác được; so sánh bằng nút Ảnh gốc | P1 |

### 4.7 Báo giá
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| Q-01 | Tìm sản phẩm theo tên/mã, thêm vào | Xuất hiện ở bảng; thêm lần nữa thì +1 | P1 |
| Q-02 | Sửa SL, đơn giá từng dòng, ghi chú dòng | Tổng tiền tính lại ngay | P0 |
| Q-03 | Giảm 10% / giảm 50.000₫ / giảm quá tổng | % giới hạn 0–100; số tiền không vượt tạm tính | P0 |
| Q-04 | Phí ship 0 | Hiện "Miễn phí" | P2 |
| Q-05 | Kiểm tra số học: 3 dòng khác giá, giảm %, ship | Tổng = tạm tính − giảm + ship (tự tính tay đối chiếu) | P0 |
| Q-06 | "✨ AI viết lời" (khách lẻ / sỉ) | Điền lời chào/điều khoản/lời kết; **không có con số tiền lạ**; sửa tay được | P1 |
| Q-07 | Tên khách có `<script>`, ký tự `&` | Hiện nguyên chữ ở xem trước, in, PNG | P0 |
| Q-08 | **Tải ảnh báo giá** (PNG) với 1, 10, 30 dòng | Không cắt chữ, ảnh sản phẩm hiện, đọc rõ trên điện thoại | P1 |
| Q-09 | PNG khi ảnh sản phẩm lỗi/không tải được | Vẫn ra ảnh (không có ảnh sản phẩm) + thông báo | P1 |
| Q-10 | **In / lưu PDF** | Mở cửa sổ in, bố cục 1 trang A4 gọn, không có thanh công cụ | P1 |
| Q-11 | In khi trình duyệt chặn pop-up | Báo hướng dẫn | P2 |
| Q-12 | **Copy gửi Zalo/Messenger** → dán | Văn bản đủ: số, khách, dòng hàng, tổng, điều khoản | P1 |
| Q-13 | "Báo giá mới" | Xoá sạch, mã báo giá mới | P2 |
| Q-14 | Đổi thông tin shop (tên, hotline, web) rồi tải lại trang | Được nhớ | P2 |
| Q-15 | Báo giá trống rồi bấm Tải/In/Copy | Báo "chưa có sản phẩm" | P1 |

### 4.8 Đơn hàng (admin)
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| AORD-01 | Có đơn mới khi đang mở admin | Chuông + thông báo + dấu chấm; danh sách tự cập nhật ≤ 15s | P1 |
| AORD-02 | Đổi trạng thái 1 đơn; đổi hàng loạt (chọn nhiều) | Đúng; lịch sử ghi đủ; "không nghe máy" tăng số lần gọi | P0 |
| AORD-03 | Thêm ghi chú nhân viên | Hiện ở lịch sử | P1 |
| AORD-04 | Chọn > 90 đơn rồi đổi trạng thái | Chỉ 90 đơn đầu được xử lý — **kiểm tra giao diện có báo hay âm thầm bỏ qua** | P1 |
| AORD-05 | Bộ lọc theo trạng thái/ngày/nguồn, tìm theo tên/SĐT/mã | Đúng | P1 |
| AORD-06 | Đơn chờ gọi > 2 giờ | Viền đỏ cảnh báo | P2 |
| AORD-07 | Xuất Excel; tên khách `=HYPERLINK("http://x","a")`, `+cmd`, `@SUM(1)` | Mở Excel: hiện chữ nguyên, **không chạy công thức** | P0 |
| AORD-08 | Xuất Excel với 5.000 đơn | Không treo | P2 |
| AORD-09 | Xoá đơn | Hỏi xác nhận; biến mất | P0 |
| AORD-10 | Nút gọi/Zalo của khách trong chi tiết đơn | Mở đúng số | P2 |
| AORD-11 | Đơn có tên/địa chỉ chứa `<img src=x onerror=alert(1)>` | Hiện chữ, **không chạy mã** ở danh sách, chi tiết, thông báo | P0 |
| AORD-12 | Biểu đồ Tổng quan: 0 đơn, 1 đơn, nhiều đơn | Không lỗi, số khớp | P1 |

### 4.9 Đánh giá, trang chủ, ưu đãi, chữ & trang
| ID | Kịch bản | Kết quả mong đợi | Ưu tiên |
|---|---|---|---|
| REV-01 | Thêm/sửa/xoá/sao chép đánh giá có ảnh, avatar, trả lời | Hiện đúng ở web; sao chép sang SP khác không đổi bản gốc | P1 |
| REV-02 | Đánh giá chứa `<script>`, `"><img onerror=…>` | Web + admin hiện chữ nguyên, **không chạy mã**; server bỏ `<` `>` | P0 |
| REV-03 | Sao 0, 6, chữ; lượt thích âm | Server chuẩn hoá về khoảng hợp lệ | P1 |
| REV-04 | Link ảnh `javascript:alert(1)` ở avatar | Bị bỏ | P0 |
| HP-01 | Đổi banner, ảnh, chữ, link trang chủ rồi lưu | Web đổi sau ≤ 20s | P1 |
| HP-02 | Nhập HTML có `<script>` vào ô tiêu đề hero / trang chính sách | Web loại thẻ script/onerror, giữ định dạng cơ bản | P0 |
| SHOP-01 | Đổi phí ship, mốc miễn phí, % giảm, số món | Web và **server** dùng số mới (đặt 1 đơn thử đối chiếu) | P0 |
| SHOP-02 | Tắt giỏ hàng / chọn đặt qua Messenger | Luồng web đổi đúng | P1 |
| TXT-01 | Sửa chữ VI → EN tự dịch; sửa tay EN | Không bị ghi đè lại | P2 |
| TXT-02 | Khôi phục chữ mặc định | Đúng | P2 |

---

## 5. Test API & bảo mật thủ công

> **Chỉ chạy trên môi trường thử.** Thay `$H` bằng domain thử. `$C` = cookie admin lấy từ DevTools (Application → Cookies) khi cần.
> Mỗi lệnh nói rõ mã HTTP mong đợi. Test tự động ở mục 1 đã phủ nhiều dòng dưới đây; làm lại bằng tay để chắc chắn trên bản **đã deploy** (Cloudflare có thể cấu hình khác máy bạn).

```bash
H=https://TEN-MIEN-THU
```

| ID | Lệnh | Mong đợi |
|---|---|---|
| SEC-01 | `curl -i $H/migration-add-admins.sql` | 404 |
| SEC-02 | `curl -i $H/wrangler.toml` · `/package.json` · `/backups/x.json` · `/.git/config` · `/README.md` | 404 hết |
| SEC-03 | `curl -i "$H/migration-add-admins%2Esql"` | 404 |
| SEC-04 | `curl -i $H/api/orders` (không cookie) | 401 |
| SEC-05 | `curl -i -X POST $H/api/products -H 'Content-Type: application/json' -d '{"name":"x","price":1}'` | 401 hoặc 403 |
| SEC-06 | `curl -i -X POST $H/api/upload -F file=@evil.html` | 401 |
| SEC-07 | `curl -i -X POST $H/api/orders -H 'Content-Type: application/json' -d '{}'` (không Origin) | 403 |
| SEC-08 | `curl -i -X POST $H/api/orders -H "Origin: $H" -H 'Content-Type: application/json' -d '{"name":"A","phone":"0901234567","address":"12 Nguyen Trai Ha Noi","items":[{"pid":"V38","qty":1,"price":1}],"subtotal":1}'` | 200; admin thấy giá thật |
| SEC-09 | lặp lệnh SEC-08 9 lần | từ lần 9: 429 + `Retry-After` |
| SEC-10 | lặp 9 lần: `curl -s -o /dev/null -w "%{http_code}\n" -X POST $H/api/login -H "Origin: $H" -H 'Content-Type: application/json' -d '{"email":"a@b.vn","password":"x"}'` | 401 … rồi 429 từ lần thứ 9 (giới hạn 8 lần/IP) |
| SEC-11 | `curl -i -X POST $H/api/login -H "Origin: $H" -d 'null'` | 400 (không 500) |
| SEC-12 | `curl -i -H 'Cookie: dela_session=%E0%A4%A' $H/api/me` | 200 `{"loggedIn":false}` (không 500) |
| SEC-13 | `curl -i "$H/%E0%A4%A"` | 400 |
| SEC-14 | `curl -i -X POST $H/api/orders -H 'Origin: https://evil.example' -d '{}'` | 403 |
| SEC-15 | `curl -I $H/` | có `x-frame-options: DENY`, `x-content-type-options: nosniff`, `content-security-policy: frame-ancestors 'none'…`, `referrer-policy`, `strict-transport-security` |
| SEC-16 | `curl -I $H/admin.html` | có `x-robots-tag: noindex` |
| SEC-17 | `curl -i -H 'Range: bytes=0-99' $H/media/products/videos/<tên>.mp4` | 206 + `content-range` |
| SEC-18 | `curl -I $H/media/products/images/<tên>` | `content-security-policy: … sandbox`, `x-content-type-options: nosniff` |
| SEC-19 | Mở `<iframe src="$H/admin.html">` trong 1 trang HTML ở máy khác | Bị chặn (clickjacking) |
| SEC-20 | Đăng nhập admin ở tab A; ở trang `evil.html` (máy bạn) có form POST tới `$H/api/products` | Không thực hiện được (SameSite=Strict + kiểm tra Origin) |
| SEC-21 | Cookie `dela_session` trong DevTools | Có HttpOnly, Secure, SameSite=Strict; JS `document.cookie` không đọc được |
| SEC-22 | Với cookie **sales**: `curl -X DELETE $H/api/orders/<id> -H "Cookie: $C"` | 403 |
| SEC-23 | `curl "$H/api/products"` rồi tìm `"isHidden":true` trong kết quả | **Hiện còn trả sản phẩm ẩn** (rủi ro đã biết, ghi nhận) |
| SEC-24 | Payload XSS (phụ lục A) vào: tên khách ở form đặt, tên/mô tả sản phẩm, đánh giá, ô tìm kiếm | Không `alert` nào bật lên ở trang bán hàng, admin, Telegram, Excel |

### 5.1 Hỏng hóc & tải
| ID | Kịch bản | Mong đợi | Ưu tiên |
|---|---|---|---|
| ERR-01 | D1 tạm lỗi (ngắt binding ở bản thử) khi đặt hàng | Khách thấy lỗi lịch sự; không có đơn nửa vời | P0 |
| ERR-02 | Telegram/Google Sheet sập | Đơn vẫn lưu và khách vẫn thấy cảm ơn | P0 |
| ERR-03 | Google Sheet trả chậm 30 giây | Khách không phải chờ (gửi nền, tối đa 8 giây) | P1 |
| ERR-04 | R2 lỗi khi upload | Báo lỗi, không lưu sản phẩm với ảnh hỏng | P0 |
| ERR-05 | Hết hạn mức Gemini | Báo tiếng Việt, không treo giao diện | P1 |
| ERR-06 | 50 khách đặt cùng lúc (k6/ab trên môi trường thử, IP khác nhau) | Không mất/trùng đơn; thời gian phản hồi < 2s | P1 |

---

## 6. Hiệu năng, trình duyệt, trợ năng

| ID | Kịch bản | Mong đợi | Ưu tiên |
|---|---|---|---|
| PERF-01 | Lighthouse (di động) trang chủ & 1 sản phẩm | Performance ≥ 70; không có cảnh báo CLS lớn | P2 |
| PERF-02 | Tải trang chủ 4G: tổng dữ liệu | < 3MB trước khi cuộn; ảnh dưới màn hình tải lười | P1 |
| PERF-03 | Mỗi lần deploy | Tệp CSS/JS có `?v=` mới, trình duyệt lấy bản mới sau tải lại thường | P1 |
| PERF-04 | Ảnh `/media` | Có `cache-control: immutable` | P2 |
| BR-01 | Chạy SM-1…SM-5 trên Chrome, Firefox, Safari macOS, Safari iPhone, Chrome Android | Giống nhau | P1 |
| BR-02 | Safari iPhone: bấm nút lần đầu (không cần bấm 2 lần), thanh địa chỉ co giãn không làm nhảy bố cục | Đúng | P1 |
| BR-03 | Xoay ngang điện thoại | Không vỡ | P2 |
| BR-04 | Trình chỉnh ảnh trên iPad/điện thoại | Dùng được cảm ứng | P1 |
| A11Y-01 | Dùng bàn phím: Tab qua menu, nút, form đặt hàng; Enter/Space kích hoạt | Có viền focus rõ, không bị kẹt | P1 |
| A11Y-02 | Trình đọc màn hình (VoiceOver) trên nút icon (tim, giỏ, tìm kiếm) | Có tên đọc được (`title`/`aria-label`) | P2 |
| A11Y-03 | Độ tương phản chữ ở dark mode và light mode | ≥ 4.5:1 cho chữ thường | P2 |
| A11Y-04 | Bật "giảm chuyển động" của hệ điều hành | Hiệu ứng nhảy/tuyết/phim giảm hoặc tắt | P2 |

---

## 7. Những chỗ nên soi kỹ nhất (rủi ro cao theo đọc code)

Sắp theo khả năng có lỗi × mức thiệt hại. Hãy test các mục này đầu tiên.

1. **Đặt hàng + giá do server tính** (ORD-06…09, CART-06/07). Khách có giỏ cũ (giá/sản phẩm đã đổi) là kịch bản ít người thử.
2. **Lưu sản phẩm từ Studio AI** (AI-08): gửi lại cả đối tượng sản phẩm để ghi đè; nếu có trường mới ở form sản phẩm mà `rowToProduct` chưa trả, trường đó có thể bị mất khi thêm ảnh.
3. **Video AI qua Cloudflare** (AI-13): kết nối giữ bằng dấu cách; chưa kiểm chứng thực tế với thời gian ≥ 100 giây và kích thước video lớn.
4. **Trình chỉnh ảnh trên ảnh lớn** (PE-02, PE-27): vòng lặp từng điểm ảnh (hạt film, viền tối, lọc) có thể làm đơ tab khi áp dụng lên ảnh 4096px, nhất là điện thoại.
5. **Cột DB** (`static.test.mjs` phần "khớp giữa code và cơ sở dữ liệu"): quên chạy migration trên D1 thật là nguyên nhân lỗi 500 hay gặp nhất sau mỗi lần thêm tính năng.
6. **Thông báo thiếu bản dịch EN** (I18N-01): khách quốc tế thấy chữ Việt lẫn.
7. **Quyền** (ACC-06/08, AI-18): luôn thử bằng **curl với cookie của tài khoản thấp quyền**, đừng chỉ tin vào việc giao diện ẩn nút.
8. **Dark mode** sau mỗi lần thêm nút/icon mới (DARK-01…04).
9. **Giới hạn 90 đơn** khi đổi trạng thái hàng loạt (AORD-04): giao diện có thể tưởng đã xử lý hết.
10. **Danh sách sản phẩm ẩn vẫn lộ qua `/api/products`** (SEC-23).

---

## Phụ lục A — Payload thử XSS / injection

Dán vào mọi ô nhập chữ (tên, địa chỉ, ghi chú, tên sản phẩm, mô tả, đánh giá, tìm kiếm, tên khách báo giá). Kết quả đúng: **hiện nguyên chữ, không có cửa sổ `alert`, không có ảnh vỡ chạy mã.**

```
<script>alert(1)</script>
"><img src=x onerror=alert(1)>
'><svg/onload=alert(1)>
javascript:alert(1)
');alert(1);//
</script><script>alert(1)</script>
<iframe src="javascript:alert(1)"></iframe>
${alert(1)}  {{7*7}}
=HYPERLINK("http://evil.example","bấm vào đây")
+cmd|' /C calc'!A0
@SUM(1+1)*cmd|' /C calc'!A0
'; DROP TABLE orders;--
' OR '1'='1
🧨 emoji ‮đảo-chiều‬ \u0000 null byte
(chuỗi 10.000 ký tự "A")
```

## Phụ lục B — Mẫu ghi lỗi

```
ID test:        ORD-06
Mức độ:         P0
Môi trường:     test branch, Chrome 130 / iPhone 15 Safari
Các bước:       1) … 2) … 3) …
Thực tế:        có 3 đơn trùng ở admin
Mong đợi:       chỉ 1 đơn
Bằng chứng:     video/ảnh + log Console + Network (HAR)
```
