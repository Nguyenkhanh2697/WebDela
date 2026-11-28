/* ============================================================
   BẮT THAM SỐ UTM TỪ LINK QUẢNG CÁO — để biết chính xác 1 đơn hàng đến từ chiến dịch/nội
   dung quảng cáo nào (utm_source, utm_medium, utm_campaign, utm_content, utm_term), thay vì
   chỉ biết "có đơn" mà không rõ đến từ mẫu quảng cáo (content) nào đang chạy.

   CÁCH DÙNG KHI CHẠY QUẢNG CÁO: gắn thêm các tham số vào cuối link quảng cáo, ví dụ:
   https://delastudio.com.vn/?sp=123&utm_source=facebook&utm_medium=cpc&utm_campaign=thu10&utm_content=video1
   → utm_content=video1 giúp phân biệt được ĐÚNG mẫu quảng cáo/content nào ra đơn, khi chạy
   nhiều mẫu quảng cáo (video1, video2, anh1...) cùng lúc trong 1 chiến dịch.

   Lưu vào LOCALSTORAGE (không phải sessionStorage) — để giữ được ngay cả khi khách bấm quảng
   cáo, tắt trình duyệt, vài ngày sau MỚI quay lại đặt hàng (rất thường gặp) — tối đa 30 ngày,
   quá hạn thì coi như hết hiệu lực gán nguồn (tránh gán nhầm đơn cho 1 lượt click quá cũ,
   không còn phản ánh đúng hành vi gần đây). Mỗi lần khách vào lại kèm UTM mới sẽ GHI ĐÈ lên
   UTM cũ (mô hình "last-click" — quy về đúng lượt click quảng cáo GẦN NHẤT dẫn tới đơn hàng).
============================================================ */
(function(){
  const KEY = 'dela_utm_v1';
  const MAX_AGE_DAYS = 30;
  const FIELDS = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term'];

  try{
    const params = new URLSearchParams(location.search);
    const hasAny = FIELDS.some(f=>params.get(f)) || params.get('fbclid') || params.get('gclid');
    if(hasAny){
      const data = {};
      FIELDS.forEach(f=>{ data[f] = params.get(f) || ''; });
      data.fbclid = params.get('fbclid') || '';
      data.gclid = params.get('gclid') || '';
      data.landingPage = location.pathname + location.search;
      data.savedAt = Date.now();
      localStorage.setItem(KEY, JSON.stringify(data));
    }
  }catch(e){ /* localStorage có thể bị chặn (chế độ ẩn danh khắt khe) — bỏ qua, không chặn trang chạy tiếp */ }

  /* Hàm dùng ở nơi khác (js/order.js) để lấy lại UTM đã lưu khi khách đặt hàng — trả về {}
     nếu chưa từng có UTM nào hoặc đã quá 30 ngày kể từ lượt click quảng cáo gần nhất. */
  window.getStoredUTM = function(){
    try{
      const raw = localStorage.getItem(KEY);
      if(!raw) return {};
      const data = JSON.parse(raw);
      const ageDays = (Date.now() - (data.savedAt || 0)) / 86400000;
      if(ageDays > MAX_AGE_DAYS) return {};
      return data;
    }catch(e){ return {}; }
  };
})();
