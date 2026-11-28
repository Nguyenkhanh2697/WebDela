/* ============ BANNER "FASHION FILM" — giao diện xem css/hero-film.css ============
   - Lúc đầu: 3 khung ảnh, mỗi 4.2 giây cắt sang cảnh mới; 3 khung đổi lệch nhau một nhịp như dựng phim
   - Phim lookbook images/film/dela-film-wide-v4.mp4 (máy tính) / -tall-v4.mp4 (điện thoại): cảnh xưởng may
     miễn phí bản quyền (Mixkit) xen kẽ clip sản phẩm Déla. Tải sau khi màn chờ đóng; phát được thì
     mờ dần đè lên phim ảnh. Phát trên mọi máy, mọi loại mạng.
   - Mã thời gian (phút:giây:khung hình) và thanh tiến trình cảnh chạy theo
   - Chỉ chạy khi: màn hình chờ đã đóng, banner đang nằm trong màn hình, tab đang mở, không bấm dừng
   - DelaFilm.useVideo(url): video riêng do admin điền ("hero_video"), thay cho phim dựng sẵn */
(function(){
  var hero = document.getElementById('heroCarousel');
  if(!hero || !hero.classList.contains('hf')) return;
  var panels = [].slice.call(hero.querySelectorAll('.hf-panel'));
  var tc = document.getElementById('hfTc'), bar = document.getElementById('hfBar');
  var btn = document.getElementById('hfPlay'), video = document.getElementById('hfVideo');
  var SHOT = 4200, STAGGER = 380;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var conn = navigator.connection || {};
  var lowData = conn.saveData || /(^|-)2g|3g/.test(conn.effectiveType || '');

  var userPaused = false, inView = true, elapsed = 0, shotT = 0, last = 0, idx = 0;
  var filmStarted = false;

  function running(){ return !userPaused && inView && !document.hidden && !document.documentElement.classList.contains('dl-lock') && !document.documentElement.classList.contains('is-zoomed'); }
  function hasVideo(){ return video && video.src && !video.hidden; }

  function cut(){
    idx++;
    panels.forEach(function(p, i){
      setTimeout(function(){
        var shots = p.querySelectorAll('.hf-shot');
        shots.forEach(function(s){ s.classList.remove('is-on'); });
        shots[(idx + i) % shots.length].classList.add('is-on');
      }, i * STAGGER);
    });
  }
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function frame(now){
    requestAnimationFrame(frame);
    var dt = last ? Math.min(now - last, 100) : 0; last = now;
    if(!running()) return;
    elapsed += dt; shotT += dt;
    if(shotT >= SHOT){ shotT -= SHOT; if(!reduce && !hero.classList.contains('has-video')) cut(); }
    var t = hasVideo() ? video.currentTime * 1000 : elapsed;
    if(tc) tc.textContent = pad(Math.floor(t / 60000) % 60) + ':' + pad(Math.floor(t / 1000) % 60) + ':' + pad(Math.floor(t / 1000 * 24) % 24);
    var prog = hasVideo() && video.duration ? video.currentTime / video.duration : shotT / SHOT;
    if(bar) bar.style.transform = 'scaleX(' + prog.toFixed(4) + ')';
  }

  function show(url){
    video.addEventListener('playing', function(){ hero.classList.add('has-video'); }, {once:true});
    video.addEventListener('error', function(){ video.hidden = true; hero.classList.remove('has-video'); }, {once:true});
    video.preload = 'auto'; video.src = url; video.hidden = false;
    video.muted = true; video.setAttribute('muted', ''); video.playsInline = true;   // iPhone chỉ tự phát video đã tắt tiếng + playsinline
    if(running()) video.play().catch(retryOnTouch);
  }
  /* iPhone bật Chế độ nguồn điện thấp sẽ chặn video tự phát → phát ngay lần đầu khách chạm/cuộn màn hình */
  function retryOnTouch(){
    var go = function(){
      ['touchstart','click','scroll'].forEach(function(ev){ removeEventListener(ev, go, true); });
      if(running()) video.play().catch(function(){});
    };
    ['touchstart','click','scroll'].forEach(function(ev){ addEventListener(ev, go, {capture:true, passive:true}); });
  }
  function startFilm(){
    // Video banner phát trên MỌI máy (kể cả bật giảm chuyển động / mạng chậm) theo yêu cầu
    if(filmStarted || !video || !video.dataset.wide) return;
    filmStarted = true;
    var tall = window.matchMedia('(max-width:720px)').matches;
    video.poster = tall ? video.dataset.posterTall : video.dataset.posterWide;
    show(tall ? video.dataset.tall : video.dataset.wide);
  }

  function sync(){
    if(running()) startFilm();
    hero.classList.toggle('is-paused', userPaused);
    if(btn) btn.setAttribute('aria-label', userPaused ? 'Phát phim' : 'Tạm dừng phim');
    if(hasVideo()){ running() ? video.play().catch(function(){}) : video.pause(); }
  }
  if(btn) btn.addEventListener('click', function(){ userPaused = !userPaused; sync(); });
  document.addEventListener('visibilitychange', sync);
  if('IntersectionObserver' in window){
    new IntersectionObserver(function(e){ inView = e[0].isIntersecting; sync(); }, {threshold:.15}).observe(hero);
  }
  // Màn hình chờ đóng (bỏ class dl-lock) → bắt đầu chiếu
  new MutationObserver(sync).observe(document.documentElement, {attributes:true, attributeFilter:['class']});

  window.DelaFilm = {
    useVideo: function(url){ if(!video || !url) return; filmStarted = true; show(url); }
  };
  requestAnimationFrame(frame);
})();

/* ============ DẢI VIDEO PHÂN CÁCH (.lv-strip video[data-src]) ============
   Video lụa/satin lặp liền mạch giữa các cụm sản phẩm. Chỉ tải khi sắp cuộn tới, chỉ phát khi
   đang nằm trong màn hình; giảm chuyển động / tiết kiệm dữ liệu thì giữ ảnh tĩnh (poster). */
(function(){
  var vids = [].slice.call(document.querySelectorAll('.lv-strip video[data-src]'));
  if(!vids.length || !('IntersectionObserver' in window)) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var c = navigator.connection || {};
  if(reduce || c.saveData || /(^|-)2g/.test(c.effectiveType || '')) return;
  var io = new IntersectionObserver(function(es){
    es.forEach(function(e){
      var v = e.target;
      if(e.isIntersecting){
        if(!v.src){ v.src = v.dataset.src; v.preload = 'auto'; }
        if(!document.documentElement.classList.contains('is-zoomed')) v.play().catch(function(){});
      } else if(v.src){ v.pause(); }
    });
  }, {rootMargin:'300px 0px'});
  vids.forEach(function(v){ io.observe(v); });
  document.addEventListener('visibilitychange', function(){ if(document.hidden) vids.forEach(function(v){ v.pause(); }); });
})();

/* Dừng các hiệu ứng chạy liên tục của banner khi đã cuộn khỏi màn hình (đỡ nặng khi vuốt trang) */
(function(){
  var hero = document.getElementById('heroCarousel');
  if(!hero || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function(e){ hero.classList.toggle('hf-off', !e[0].isIntersecting); }).observe(hero);
})();
