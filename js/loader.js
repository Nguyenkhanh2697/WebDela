/* ============ MÀN HÌNH CHỜ (LOADER) — giao diện xem css/loader.css ============
   Nạp NGAY SAU khối <div id="dlLoader"> ở đầu <body> (không defer) để chạy sớm nhất.
   Thanh tiến trình chạy theo tiến độ THẬT, không phải chạy giả:
     - Trang dựng xong khung HTML   → 35%
     - Font chữ thương hiệu tải xong → 60%  (tránh chữ nháy đổi font khi màn mở)
     - Danh sách sản phẩm từ API về  → 90%  (sự kiện 'dela:data' bắn từ js/data.js)
     - Xong hết                       → 100% rồi kéo màn lên
   Lần đầu vào web: giữ tối thiểu 1,6 giây cho trọn hiệu ứng. Các lần sau trong cùng phiên
   (sessionStorage): mở ngay khi sẵn sàng, không bắt khách chờ thêm. Tối đa 6 giây dù mạng
   chậm hay API lỗi — không bao giờ kẹt khách ở màn hình chờ. */
/* Máy cấu hình yếu (RAM ≤ 2GB — chỉ Android/Chrome báo được RAM): gắn class "lite" lên <html> để tắt bớt
   hiệu ứng chạy liên tục (tuyết rơi trên banner, icon Noel động, tuyết trong menu). Video banner vẫn phát
   trên MỌI máy. KHÔNG dùng số nhân CPU: Safari/iPhone luôn báo thấp giả (bảo mật) nên iPhone đời mới cũng
   bị nhận nhầm là máy yếu. */
(function(){
  try{
    var mem = navigator.deviceMemory;
    if(mem && mem <= 2) document.documentElement.classList.add('lite');
  }catch(e){}
})();
(function(){
  var el = document.getElementById('dlLoader');
  if(!el) return;
  var root = document.documentElement;
  root.classList.add('dl-lock');

  var seen = false;
  try{ seen = sessionStorage.getItem('dlSeen') === '1'; }catch(e){}
  var start = Date.now();
  var MIN = seen ? 300 : 1600, MAX = 6000;
  var bar = el.querySelector('.dl-bar i');
  var tip = el.querySelector('.dl-tip');
  var shown = 0, target = 0.08, finished = false;
  var steps = {dom:false, fonts:false, data:false};
  var raf = window.requestAnimationFrame || function(f){ return setTimeout(f, 16); };

  // Thanh tiến trình đuổi mượt theo mốc thật, tự nhích chậm để không đứng im khi mạng yếu
  (function tick(){
    if(target < 0.86) target += 0.0012;
    shown += (target - shown) * 0.09;
    if(bar) bar.style.transform = 'scaleX(' + shown.toFixed(4) + ')';
    if(!finished || shown < 0.995) raf(tick);
  })();

  // Câu chữ đổi luân phiên bên dưới
  // Câu chữ riêng từng trang: data-tips="câu 1|câu 2|…" trên #dlLoader (vd. admin.html)
  var tips = el.getAttribute('data-tips') ? el.getAttribute('data-tips').split('|') : ['Đang chuẩn bị bộ sưu tập mới…', 'Chất liệu chọn lọc, form tôn dáng', 'Kiểm tra hàng trước khi thanh toán'];
  var ti = 0;
  if(tip){
    tip.textContent = tips[0];
    var tipTimer = setInterval(function(){
      tip.classList.add('is-out');
      setTimeout(function(){ ti = (ti + 1) % tips.length; tip.textContent = tips[ti]; tip.classList.remove('is-out'); }, 350);
    }, 1800);
  }

  function mark(k, pct){
    if(steps[k]) return;
    steps[k] = true;
    target = Math.max(target, pct);
    if(steps.dom && steps.fonts && steps.data) finish();
  }

  // Logo đích trên trang (data-target trên #dlLoader). Chỉ dùng khi logo đang hiện thật trên màn
  // hình — không bị che (vd. admin chưa đăng nhập bị màn khoá che) và không nằm ngoài khung nhìn.
  function findTarget(){
    var sel = el.getAttribute('data-target');
    var t = sel && document.querySelector(sel);
    if(!t) return null;
    var r = t.getBoundingClientRect();
    if(!r.width || !r.height || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return null;
    el.style.pointerEvents = 'none';   // bỏ qua chính màn chờ khi dò xem điểm đó thuộc phần tử nào
    var hit = document.elementFromPoint(r.left + r.width/2, r.top + r.height/2);
    el.style.pointerEvents = '';
    return hit && (hit === t || t.contains(hit) || hit.contains(t)) ? t : null;
  }

  function cleanup(delay){
    setTimeout(function(){ if(el.parentNode) el.parentNode.removeChild(el); }, delay);
  }

  function exit(){
    if(tipTimer) clearInterval(tipTimer);
    try{ sessionStorage.setItem('dlSeen', '1'); }catch(e){}
    var word = el.querySelector('.dl-word');
    var t = !matchMedia('(prefers-reduced-motion: reduce)').matches && word ? findTarget() : null;
    root.classList.remove('dl-lock');
    if(!t){ el.classList.add('is-done'); cleanup(1000); return; }

    // Logo đích là ẢNH (trang chủ): chữ "Déla" hoá thành đúng logo chữ ký ngay tại chỗ, rồi logo bay
    // lên header và đổi dần sang đúng màu logo thật (vd. trắng khi menu trong suốt trên banner).
    if(t.tagName === 'IMG' && (t.currentSrc || t.src)){ flyLogo(word, t); return; }

    // Bay chữ "Déla" về giữa logo, thu nhỏ theo chiều cao logo; logo thật ẩn trong lúc bay rồi hiện lại
    var a = word.getBoundingClientRect(), b = t.getBoundingClientRect();
    var scale = Math.min(1, (b.height * 1.15) / a.height);
    var dx = (b.left + b.width/2) - (a.left + a.width/2);
    var dy = (b.top + b.height/2) - (a.top + a.height/2);
    var prevOpacity = t.style.opacity, prevTransition = t.style.transition;
    t.style.transition = 'opacity .45s ease';
    t.style.opacity = '0';
    el.classList.add('is-handoff');
    word.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + scale.toFixed(3) + ')';
    setTimeout(function(){
      t.style.opacity = prevOpacity || '';        // logo thật hiện lên đúng lúc chữ hạ cánh
      el.classList.add('is-landed');              // chữ bay mờ đi → hoà vào logo
      setTimeout(function(){ t.style.transition = prevTransition; }, 500);
    }, 820);
    cleanup(1300);
  }

  function flyLogo(word, t){
    var a = word.getBoundingClientRect(), b = t.getBoundingClientRect();
    var endFilter = getComputedStyle(t).filter;              // màu logo thật lúc hạ cánh (trắng/đen/đảo màu)
    var startH = Math.min(a.height * 1.25, 64);              // logo lúc mới hiện: cao cỡ chữ "Déla"
    var s0 = startH / b.height;
    var dx = (a.left + a.width/2) - (b.left + b.width/2);
    var dy = (a.top + a.height/2) - (b.top + b.height/2);
    var img = document.createElement('img');
    img.src = t.currentSrc || t.src; img.alt = ''; img.className = 'dl-logo';
    img.style.cssText = 'left:' + b.left + 'px;top:' + b.top + 'px;width:' + b.width + 'px;height:' + b.height + 'px;' +
      'transform:translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + s0.toFixed(3) + ');';
    el.appendChild(img);
    var prevOpacity = t.style.opacity, prevTransition = t.style.transition;
    t.style.transition = 'none'; t.style.opacity = '0';
    // 1) chữ mờ đi, logo hiện ra đúng chỗ chữ (nền màn chờ vẫn còn → logo đen)
    word.classList.add('is-morph');
    raf(function(){ img.classList.add('is-in'); });
    setTimeout(function(){
      // 2) nền tan ra lộ trang, logo bay lên header + đổi sang màu logo thật
      el.classList.add('is-handoff');
      img.classList.add('is-fly');
      img.style.transform = 'none';
      img.style.filter = endFilter && endFilter !== 'none' ? endFilter : '';
    }, 380);
    setTimeout(function(){
      // 3) hạ cánh: logo thật hiện lại, bản bay biến mất (cùng vị trí, cùng màu → không chớp)
      t.style.opacity = prevOpacity || '';
      img.style.opacity = '0';
      setTimeout(function(){ t.style.transition = prevTransition; }, 50);
    }, 380 + 1000);
    cleanup(380 + 1300);
  }

  function finish(){
    if(finished) return;
    finished = true;
    var wait = Math.max(0, MIN - (Date.now() - start));
    setTimeout(function(){
      target = 1;
      // Đợi thanh chạy tới cuối rồi mới chuyển cảnh
      setTimeout(exit, 300);
    }, wait);
  }

  if(document.readyState !== 'loading') mark('dom', .35);
  else document.addEventListener('DOMContentLoaded', function(){ mark('dom', .35); });

  if(document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ mark('fonts', .6); }, function(){ mark('fonts', .6); });
  else mark('fonts', .6);

  document.addEventListener('dela:data', function(){ mark('data', .9); });
  // Trang không gọi API sản phẩm (vd. 404) hoặc sự kiện đã lỡ: dựa vào window load
  window.addEventListener('load', function(){ setTimeout(function(){ mark('data', .9); }, 1200); });

  setTimeout(finish, MAX);
})();
