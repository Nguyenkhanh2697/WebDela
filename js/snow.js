/* ============ TUYẾT RƠI KIỂU ĐIỆN ẢNH — CHỈ TRONG BANNER ĐẦU TRANG ============
   Tham khảo cách các nhà mốt dùng tuyết trong phim chiến dịch: không có bông tinh thể "hoạt hình",
   chỉ là hạt tuyết tròn mềm ở 3 độ sâu, rơi chậm và hơi nghiêng theo gió:
   - xa: hạt nhỏ, rõ nét        - giữa: hạt vừa, hơi mềm        - gần ống kính: hạt to, nhoè, rất mờ
   Khoảng 30 hạt, nằm dưới lớp chữ của banner; cuộn khỏi banner / chuyển tab thì dừng hẳn;
   người dùng bật "giảm chuyển động" thì không chạy. Muốn tắt: xoá dòng <script src="js/snow.js">. */
(function(){
  if(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if(document.documentElement.classList.contains('lite')) return; // máy yếu: bỏ tuyết (xem js/loader.js)
  var hero = document.getElementById('heroCarousel');
  if(!hero) return;
  var cv = document.createElement('canvas');
  cv.className = 'hero-snow';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3;';
  hero.appendChild(cv);
  var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = 1, flakes = [], running = false, inView = true, last = 0;

  // Hạt tuyết vẽ sẵn: tâm sáng, viền mềm (độ mềm tăng dần theo độ sâu)
  function sprite(soft){
    var R = 32, c = document.createElement('canvas'); c.width = c.height = R * 2;
    var g = c.getContext('2d'), gr = g.createRadialGradient(R, R, 0, R, R, R);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(Math.max(.05, .55 - soft * .45), 'rgba(255,255,255,.92)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, R * 2, R * 2);
    return c;
  }
  var SP = [sprite(0), sprite(.5), sprite(1)];
  var LAYERS = [ // tỉ lệ, bán kính, tốc độ rơi, độ mờ
    {p:.56, r:[.9, 1.7],  v:[.28, .5], a:[.45, .75], s:0},
    {p:.34, r:[1.8, 3.2], v:[.6, .95], a:[.55, .85], s:1},
    {p:.10, r:[7, 14],    v:[1.3, 2],  a:[.12, .24], s:2}
  ];
  function rnd(a){ return a[0] + Math.random() * (a[1] - a[0]); }
  function make(anyY){
    var u = Math.random(), L = u < LAYERS[0].p ? LAYERS[0] : u < LAYERS[0].p + LAYERS[1].p ? LAYERS[1] : LAYERS[2];
    var r = rnd(L.r);
    return {x: Math.random() * (W + 120) - 60, y: anyY ? Math.random() * H : -r * 2, r: r, vy: rnd(L.v), a: rnd(L.a), s: L.s,
            ph: Math.random() * 6.28, sw: .15 + Math.random() * .35};
  }
  function resize(){
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = hero.clientWidth; H = hero.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(Math.min(34, Math.max(16, W * H / 32000)));
    while(flakes.length < n) flakes.push(make(true));
    flakes.length = n;
  }
  function tick(now){
    if(!running) return;
    requestAnimationFrame(tick);
    var k = last ? Math.min((now - last) / 16.7, 3) : 1; last = now;
    ctx.clearRect(0, 0, W, H);
    for(var i = 0; i < flakes.length; i++){
      var f = flakes[i];
      f.ph += .009 * k;
      f.y += f.vy * k;
      f.x += (.22 * f.vy + Math.sin(f.ph) * f.sw) * k;   // gió nghiêng nhẹ sang phải + đung đưa
      if(f.y > H + f.r * 2 || f.x > W + 60){ flakes[i] = make(false); continue; }
      ctx.globalAlpha = f.a;
      ctx.drawImage(SP[f.s], f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
    }
    ctx.globalAlpha = 1;
  }
  function sync(){
    var go = inView && !document.hidden && !document.documentElement.classList.contains('dl-lock') && !document.documentElement.classList.contains('is-zoomed');
    if(go && !running){ running = true; last = 0; requestAnimationFrame(tick); }
    else if(!go) running = false;
  }
  resize();
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  new MutationObserver(sync).observe(document.documentElement, {attributes:true, attributeFilter:['class']});
  if('IntersectionObserver' in window) new IntersectionObserver(function(e){ inView = e[0].isIntersecting; sync(); }, {threshold:0}).observe(hero);
  sync();
})();
