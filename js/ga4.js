/* ============================================================
   GOOGLE ANALYTICS 4 (GA4) — theo dõi hành vi khách SÂU hơn Facebook Pixel: bắt TOÀN BỘ lượt
   bấm (nút, link, ảnh, size/màu, mở FAQ...) trên trang, không chỉ vài sự kiện chuẩn như
   ViewContent/AddToCart/Purchase. Giúp xem trong Google Analytics khách bấm vào ĐÚNG chỗ nào
   trên trang landing trước khi rời đi/mua hàng — biết đoạn nào bị bỏ qua, nút nào ít ai bấm.

   CÁCH BẬT: điền GA4 Measurement ID (dạng "G-XXXXXXXXXX", lấy trong Google Analytics → Quản
   trị → Luồng dữ liệu → chọn luồng web → "Mã đo lường") vào CONFIG.ga4Id trong js/config.js.
   Để trống thì file này tự động KHÔNG chạy gì cả (không lỗi, không tải script thừa).
============================================================ */
(function(){
  if(!window.CONFIG || !CONFIG.ga4Id) return; // Chưa cấu hình GA4 -> bỏ qua toàn bộ, không tải gì

  // Nạp gtag.js đúng chuẩn Google (loader chính thức)
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(CONFIG.ga4Id);
  document.head.appendChild(s);

  window.dataLayer = window.dataLayer || [];
  function gtag(){ dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('config', CONFIG.ga4Id);

  /* ============ BẮT TOÀN BỘ LƯỢT BẤM TRÊN TRANG ============
     Gắn 1 listener DUY NHẤT trên toàn trang (event delegation) thay vì gắn riêng từng nút —
     nên tự động bắt được cả những nút/link sinh ra sau này (sản phẩm, đánh giá load bằng JS)
     mà không cần sửa lại chỗ nào khác. Mỗi lượt bấm gửi kèm: chữ hiển thị trên phần tử (rút
     gọn), id, class, và đường dẫn nếu là link — đủ để phân biệt "khách bấm đúng nút nào". */
  function describeTarget(el){
    const text = (el.textContent || '').trim().replace(/\s+/g,' ').slice(0, 60);
    return {
      click_text: text,
      click_id: el.id || '',
      click_class: (el.className && typeof el.className === 'string') ? el.className.slice(0,100) : '',
      click_tag: el.tagName ? el.tagName.toLowerCase() : '',
      click_href: el.href || ''
    };
  }
  document.addEventListener('click', function(e){
    // Chỉ bắt click vào phần tử "có ý nghĩa tương tác" (nút, link, hoặc bất kỳ gì có onclick) —
    // bỏ qua click ngẫu nhiên vào khoảng trắng/nền/chữ thường để không bắn rác quá nhiều.
    const el = e.target.closest('a, button, [onclick], [role="button"], input[type="submit"]');
    if(!el) return;
    gtag('event', 'click', describeTarget(el));
  }, true);

  /* ============ ĐỘ SÂU CUỘN TRANG (SCROLL DEPTH) ============
     Bắn mốc 25%/50%/75%/100% — biết khách cuộn tới đâu trước khi rời trang (landing quảng
     cáo dài, biết được đoạn nào khách còn đọc, đoạn nào bị bỏ ngang). Mỗi mốc chỉ bắn 1 lần
     duy nhất cho mỗi lượt tải trang, tránh bắn lặp lại liên tục khi khách cuộn lên xuống. */
  const firedMilestones = new Set();
  function checkScrollDepth(){
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if(docHeight <= 0) return;
    const pct = Math.round((scrollTop / docHeight) * 100);
    [25,50,75,100].forEach(m=>{
      if(pct >= m && !firedMilestones.has(m)){
        firedMilestones.add(m);
        gtag('event', 'scroll_depth', {percent: m});
      }
    });
  }
  let scrollTicking = false;
  window.addEventListener('scroll', function(){
    if(scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(()=>{ checkScrollDepth(); scrollTicking = false; });
  }, {passive:true});
})();
