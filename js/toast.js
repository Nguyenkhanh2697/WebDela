/* ============ THÔNG BÁO NHỎ (TOAST) — giao diện xem css/toast.css ============
   Dùng chung cho trang bán hàng (theme "shop", đen trắng) và admin (theme "admin", tông tím).
   showToast(msg) cũ ở 2 nơi giữ nguyên cách gọi, chỉ chuyển sang DelaToast():
     DelaToast(msg, {type, title, duration})
   type tự đoán theo nội dung nếu không truyền: lỗi / nhắc nhở / đơn mới / yêu thích / thành công.
   - Trượt vào có độ nảy nhẹ, tự tắt (thanh thời gian chạy lùi), rê chuột/chạm giữ thì dừng
   - Bấm × để tắt; tối đa 4 thông báo cùng lúc, cái cũ nhất tự đóng
   - Đọc được bằng trình đọc màn hình (lỗi dùng role="alert") */
(function(){
  var ICONS = {
    success:'<path d="M5 12.5l4.2 4.2L19 7"/>',
    error:'<path d="M12 7v6M12 16.5v.5"/>',
    warn:'<path d="M12 7v6M12 16.5v.5"/>',
    info:'<path d="M12 11v6M12 7.5v.5"/>',
    order:'<path d="M6 8h12l-1 12H7L6 8z"/><path d="M9 8V6.5a3 3 0 016 0V8"/>',
    heart:'<path d="M12 19s-7-4.4-7-9.2A3.8 3.8 0 0112 7.6a3.8 3.8 0 017 2.2C19 14.6 12 19 12 19z"/>'
  };
  var TITLES = {
    vi:{success:'Thành công', error:'Có lỗi xảy ra', warn:'Lưu ý', info:'Thông báo', order:'Đơn hàng mới', heart:'Yêu thích'},
    en:{success:'Done', error:'Something went wrong', warn:'Heads up', info:'Notice', order:'New order', heart:'Wishlist'}
  };
  // Đoán loại thông báo theo nội dung (tiếng Việt + tiếng Anh)
  function guess(msg){
    var m = String(msg).toLowerCase();
    if(/^🛍|đơn mới|new order/.test(m)) return 'order';
    if(/lỗi|thất bại|không (tải|lưu|thể|tạo|gửi)|went wrong|could not|failed|error/.test(m)) return 'error';
    if(/^(vui lòng|hãy|chọn |chưa |please|select )/.test(m)) return 'warn';
    if(/yêu thích|wishlist/.test(m)) return /xóa|xoá|removed/.test(m) ? 'info' : 'heart';
    if(/^(đã xoá|đã xóa|removed)/.test(m)) return 'info';
    return 'success';
  }
  // Bỏ emoji/ký hiệu ở đầu câu (đã có icon riêng) và chữ "Lỗi:" (đã có tiêu đề)
  function clean(msg){
    return String(msg)
      .replace(/^(?:[\u2190-\u2BFF\u2700-\u27BF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|\uD83E[\uDD00-\uDFFF])\uFE0F?\s*/, '')
      .replace(/^lỗi:\s*/i, '')
      .replace(/\s*♥$/, '');
  }

  var wrap;
  function container(theme){
    if(wrap && document.body.contains(wrap)) return wrap;
    wrap = document.createElement('div');
    wrap.className = 'dt-wrap dt-' + theme;
    wrap.setAttribute('aria-live', 'polite');
    document.body.appendChild(wrap);
    return wrap;
  }

  function dismiss(t){
    if(t._gone) return;
    t._gone = true;
    clearTimeout(t._timer);
    t.classList.add('dt-out');
    setTimeout(function(){ if(t.parentNode) t.parentNode.removeChild(t); }, 420);
  }

  window.DelaToast = function(msg, opt){
    opt = opt || {};
    var theme = opt.theme || window.DELA_TOAST_THEME || 'shop';
    var type = opt.type || guess(msg);
    var lang = (typeof currentLang !== 'undefined' && currentLang === 'en') ? 'en' : 'vi';
    var duration = opt.duration || (type === 'error' ? 6000 : type === 'order' ? 7000 : 3600);
    var box = container(theme);

    var live = box.querySelectorAll('.dt:not(.dt-out)');
    if(live.length >= 4) dismiss(live[0]);

    var t = document.createElement('div');
    t.className = 'dt dt-' + type;
    t.setAttribute('role', type === 'error' ? 'alert' : 'status');
    t.style.setProperty('--dt-dur', duration + 'ms');
    t.innerHTML =
      '<div class="dt-in">' +
        '<span class="dt-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[type] + '</svg></span>' +
        '<div class="dt-body">' + (theme === 'admin' || opt.title ? '<b class="dt-title"></b>' : '') + '<p class="dt-msg"></p></div>' +
        '<button type="button" class="dt-x" aria-label="' + (lang === 'en' ? 'Close' : 'Đóng') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>' +
        '<i class="dt-bar"></i>' +
      '</div>';
    var title = t.querySelector('.dt-title');
    if(title) title.textContent = opt.title || TITLES[lang][type];
    t.querySelector('.dt-msg').textContent = clean(msg);
    t.querySelector('.dt-x').onclick = function(){ dismiss(t); };

    // Rê chuột / chạm giữ: dừng đếm ngược để kịp đọc
    var left = duration, startAt;
    function run(){ clearTimeout(t._timer); startAt = Date.now(); t._timer = setTimeout(function(){ dismiss(t); }, left); t.classList.remove('dt-paused'); }
    function pause(){ clearTimeout(t._timer); left -= Date.now() - startAt; t.classList.add('dt-paused'); }
    t.addEventListener('mouseenter', pause);
    t.addEventListener('mouseleave', run);
    t.addEventListener('touchstart', pause, {passive:true});
    t.addEventListener('touchend', run);

    box.appendChild(t);
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ t.classList.add('dt-show'); }); });
    run();
    return t;
  };
})();
