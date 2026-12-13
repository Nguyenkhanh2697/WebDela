/* ============ NÚT TIM DẠNG LOTTIE ============
   Thay icon SVG tĩnh của .card-wish bằng animation Lottie (lottie-web, nạp từ CDN ở index.html).
   - Chưa thích: tim viền rỗng (frame 0). Bấm thích: tim nảy + tô đầy (frame 0 → 30).
   - Bỏ thích: chạy ngược về viền rỗng.
   - Chưa thích: tim viền đen. Đã thích: tim đỏ #D9343B, nảy nhẹ + 6 chấm đỏ bung ra.
   - Nếu thư viện không tải được thì giữ nguyên icon SVG cũ (không hỏng gì).
   Thẻ sản phẩm được dựng lại ở nhiều nơi, nên dùng MutationObserver để gắn animation cho mọi
   .card-wish mới xuất hiện, thay vì sửa từng chỗ render. */
(function(){
  var LAST = 32;
  var C = 70;                                   // khung vẽ 140×140, tim ở giữa → chấm bung ra không bị cắt
  var INK = [0.098, 0.067, 0.043, 1];           // #19110B — viền tim khi chưa thích
  var RED = [0.851, 0.204, 0.231, 1];           // #D9343B — tim đỏ khi đã thích
  // Tim cân đối 2 thùy (toạ độ quanh tâm 0,0, rộng 80, cao 68) — nét vector sắc ở mọi cỡ
  // Tim chuẩn (Lucide heart, phóng ×3.4 quanh tâm) — đường cong mượt, chỗ lõm giữa tròn, không bị khấc
  var heartPath = { ty:'sh', nm:'path', ks:{ a:0, k:{ c:true,
    v:[[23.8,6.8],[34.0,-11.9],[15.3,-30.6],[0.0,-23.8],[-15.3,-30.6],[-34.0,-11.9],[-23.8,6.8],[0.0,30.6]],
    i:[[0.0,0.0],[0.0,7.79],[10.34,0.0],[5.1,-5.1],[5.98,0.0],[0.0,-10.34],[-5.1,-4.93],[0.0,0.0]],
    o:[[5.07,-4.96],[0.0,-10.34],[-5.98,0.0],[-5.1,-5.1],[-10.34,0.0],[0.0,7.82],[0.0,0.0],[0.0,0.0]]
  }}};
  function ez(n){ var a=[],b=[],c=[],d=[]; for(var k=0;k<n;k++){a.push(.3);b.push(1);c.push(.7);d.push(0);} return {i:{x:a,y:b},o:{x:c,y:d}}; }
  function kf(n,t,s){ var e=ez(n); return {t:t,s:s,i:e.i,o:e.o}; }
  function tr(){ return {ty:'tr', p:{a:0,k:[0,0]}, a:{a:0,k:[0,0]}, s:{a:0,k:[100,100]}, r:{a:0,k:0}, o:{a:0,k:100}, sk:{a:0,k:0}, sa:{a:0,k:0}}; }
  // 6 chấm đỏ nhỏ bung ra quanh tim khi bấm thích
  var dots = [];
  for(var d=0; d<6; d++){
    var ang = (d/6)*Math.PI*2 - Math.PI/2, R = 58;
    dots.push({ty:'gr', nm:'dot'+d, it:[
      {ty:'el', nm:'e', p:{a:0,k:[0,0]}, s:{a:1,k:[ kf(2,6,[0,0]), kf(2,12,[9,9]), {t:22,s:[0,0]} ]}},
      {ty:'fl', nm:'f', c:{a:0,k:RED}, r:1, o:{a:1,k:[ kf(1,6,[100]), kf(1,18,[100]), {t:23,s:[0]} ]}},
      {ty:'tr', p:{a:1,k:[ kf(2,6,[Math.cos(ang)*30, Math.sin(ang)*30]), {t:22,s:[Math.cos(ang)*R, Math.sin(ang)*R]} ]}, a:{a:0,k:[0,0]}, s:{a:0,k:[100,100]}, r:{a:0,k:0}, o:{a:0,k:100}, sk:{a:0,k:0}, sa:{a:0,k:0}}
    ]});
  }
  var DATA = {
    v:'5.7.0', fr:60, ip:0, op:LAST+1,   // op phải > LAST: khung LAST (tim đã thích) nằm ngoài đoạn vẽ thì tim biến mất
    w:140, h:140, nm:'heart', ddd:0, assets:[],
    layers:[
      { ddd:0, ind:1, ty:4, nm:'heart', sr:1, ao:0, ip:0, op:LAST+1, st:0, bm:0,
        ks:{ o:{a:0,k:100}, r:{a:0,k:0}, p:{a:0,k:[C,C,0]}, a:{a:0,k:[0,0,0]},
             s:{a:1,k:[ kf(3,0,[100,100,100]), kf(3,6,[78,78,100]), kf(3,16,[118,118,100]), kf(3,24,[96,96,100]), {t:LAST,s:[100,100,100]} ]} },
        shapes:[{ ty:'gr', nm:'g', it:[
          heartPath,
          {ty:'fl', nm:'fill', c:{a:0,k:RED}, r:1, o:{a:1,k:[ kf(1,0,[0]), {t:8,s:[100]} ]}},
          {ty:'st', nm:'stroke', c:{a:0,k:INK}, o:{a:1,k:[ kf(1,0,[100]), {t:7,s:[0]} ]}, w:{a:0,k:5}, lc:2, lj:2},
          tr()
        ]}] },
      { ddd:0, ind:2, ty:4, nm:'burst', sr:1, ao:0, ip:0, op:LAST+1, st:0, bm:0,
        ks:{ o:{a:0,k:100}, r:{a:0,k:0}, p:{a:0,k:[C,C,0]}, a:{a:0,k:[0,0,0]}, s:{a:0,k:[100,100,100]} },
        shapes:dots }
    ]
  };

  function mount(btn){
    if(btn.__heart || !window.lottie) return;
    var box = document.createElement('span');
    // Nút trên nền trang (header, trang chi tiết, thanh dính) cần tim đổi màu theo dark mode;
    // nút trên thẻ sản phẩm luôn nằm trên nền trắng nên giữ tim đen.
    box.className = 'heart-lottie' + (btn.classList.contains('card-wish') ? '' : ' heart-lottie--page');
    var anim = window.lottie.loadAnimation({
      container: box, renderer:'svg', loop:false, autoplay:false,
      animationData: JSON.parse(JSON.stringify(DATA)),
      rendererSettings:{ preserveAspectRatio:'xMidYMid meet' }
    });
    var on = btn.classList.contains('active');
    anim.goToAndStop(on ? LAST : 0, true);
    var svg = btn.querySelector('svg');
    if(svg) svg.style.display = 'none';
    btn.appendChild(box);
    btn.__heart = {anim:anim, on:on};
    new MutationObserver(function(){
      var now = btn.classList.contains('active'), h = btn.__heart;
      if(now === h.on) return;
      h.on = now;
      if(now){ h.anim.setSpeed(1); h.anim.playSegments([0,LAST], true); }
      else h.anim.goToAndStop(0, true);
    }).observe(btn, {attributes:true, attributeFilter:['class']});
  }

  function scan(root){
    var SEL = '.card-wish, #pdWishBtn, #stickyWishBtn, .js-heart';
    (root.querySelectorAll ? root.querySelectorAll(SEL) : []).forEach(mount);
    if(root.matches && root.matches(SEL)) mount(root);
  }
  function start(){
    if(!window.lottie) return;
    scan(document);
    new MutationObserver(function(list){
      list.forEach(function(m){ m.addedNodes.forEach(function(n){ if(n.nodeType===1) scan(n); }); });
    }).observe(document.body, {childList:true, subtree:true});
  }
  if(document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
