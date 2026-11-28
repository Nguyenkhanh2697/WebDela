/* ============================================================
   CONFIG — ĐIỀN THÔNG TIN THẬT CỦA SHOP VÀO ĐÂY
============================================================ */
const CONFIG = {
  pixelId: '2328515591228114',
  hotline: '0981410897',
  shopName: 'Déla',
  shippingFee: 30000, // Phí vận chuyển đồng giá, cộng vào MỌI đơn hàng — đổi số này nếu sau muốn thay đổi mức phí
  // Google Analytics 4 — điền Mã đo lường dạng "G-XXXXXXXXXX" (Google Analytics → Quản trị →
  // Luồng dữ liệu → chọn luồng web → "Mã đo lường"). Để trống '' thì js/ga4.js tự động không
  // chạy gì cả — không lỗi, không tải script thừa cho tới khi bạn điền ID thật vào đây.
  ga4Id: 'G-8JH6W8YV38'
};
// Nút hotline đã bỏ khỏi header (cả desktop lẫn mobile) theo yêu cầu — không còn phần tử nào
// để gán số điện thoại vào nữa. Giữ nguyên CONFIG.hotline (vẫn có thể dùng ở chỗ khác sau này
// nếu cần, ví dụ trong tin nhắn đặt hàng) nhưng bỏ hẳn đoạn gán DOM gây lỗi "phần tử không tồn
// tại" trên Console mỗi lần tải trang.

