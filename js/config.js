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
  ga4Id: 'G-8JH6W8YV38',
  // CÁCH ĐẶT HÀNG: 'chat' = web chỉ giới thiệu sản phẩm, khách đặt qua Messenger/hotline (dùng trong lúc
  // CHƯA thông báo website với Bộ Công Thương). Thông báo xong đổi thành 'form' để bật lại form
  // "Đăng ký mua hàng" trên web — nhớ đổi lại cả chữ nút trong js/i18n.js (ghi chú ở pd_buy_now).
  orderMode: 'form'
};
// Bật/tắt giỏ hàng + cách đặt hàng đổi được ở Trang quản trị → Chữ & trang → "Giỏ hàng & đặt hàng"
// (applyAdminOverrides trong js/home.js). Nhớ lần trước vào localStorage để áp NGAY khi tải trang, không chớp.
try{
  const f = JSON.parse(localStorage.getItem('dela_flags') || '{}');
  if(f.orderMode === 'form' || f.orderMode === 'chat') CONFIG.orderMode = f.orderMode;
  if(f.cartOff) document.documentElement.classList.add('cart-off');
}catch(e){}
if(CONFIG.orderMode === 'chat') document.documentElement.classList.add('order-chat');
// Ưu đãi "mua từ 3 sản phẩm: miễn phí vận chuyển" (popup ưu đãi, js/i18n.js promo_*) — tính theo
// TỔNG SỐ LƯỢNG trong đơn. Đổi số dưới nếu đổi điều kiện; đặt 0 để tắt freeship.
CONFIG.freeShipMinQty = 3;
function shipFeeFor(items){
  const qty = (items || []).reduce((s,l)=>s + (Number(l && l.qty) || 0), 0);
  return CONFIG.freeShipMinQty && qty >= CONFIG.freeShipMinQty ? 0 : CONFIG.shippingFee;
}
// Ưu đãi "mua từ 3 sản phẩm: giảm 5% toàn đơn" — tính trên tiền hàng (chưa gồm ship). Đặt 0 để tắt.
CONFIG.discountMinQty = 3;
CONFIG.discountPct = 5;
function discountFor(items, subtotal){
  const qty = (items || []).reduce((s,l)=>s + (Number(l && l.qty) || 0), 0);
  return CONFIG.discountPct && qty >= CONFIG.discountMinQty ? Math.round(subtotal * CONFIG.discountPct / 100) : 0;
}
function discountLabel(){ return t('order_discount') + ' ' + CONFIG.discountPct + '%'; }
function fmtShip(fee){ return fee ? fmtVND(fee) : (currentLang==='en' ? 'Free' : 'Miễn phí'); }
// Nút hotline đã bỏ khỏi header (cả desktop lẫn mobile) theo yêu cầu — không còn phần tử nào
// để gán số điện thoại vào nữa. Giữ nguyên CONFIG.hotline (vẫn có thể dùng ở chỗ khác sau này
// nếu cần, ví dụ trong tin nhắn đặt hàng) nhưng bỏ hẳn đoạn gán DOM gây lỗi "phần tử không tồn
// tại" trên Console mỗi lần tải trang.

