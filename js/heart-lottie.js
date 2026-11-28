/* ============ NÚT TIM DẠNG LOTTIE ============
   Thay icon SVG tĩnh của .card-wish bằng animation Lottie (lottie-web, nạp từ CDN ở index.html).
   - Chưa thích: tim viền rỗng (frame 0). Bấm thích: tim nảy + tô đầy (frame 0 → 30).
   - Bỏ thích: chạy ngược về viền rỗng.
   - Màu tim #19110B nằm trên nền nút trắng nên đọc rõ cả ở chế độ sáng lẫn tối.
   - Nếu thư viện không tải được thì giữ nguyên icon SVG cũ (không hỏng gì).
   Thẻ sản phẩm được dựng lại ở nhiều nơi, nên dùng MutationObserver để gắn animation cho mọi
   .card-wish mới xuất hiện, thay vì sửa từng chỗ render. */
(function(){
  var LAST = 30;
  var INK = [0.098, 0.067, 0.043, 1];
  var heartPath = {
    ty:'sh', nm:'path', ks:{ a:0, k:{ c:true,
      v:[[50,30],[12,40],[50,88],[88,40]],
      i:[[6,-20],[0,-24],[-18,-14],[0,18]],
      o:[[-6,-20],[0,18],[18,-14],[0,-24]]
    }}
  };
  function ease(n){ var a=[],b=[],c=[],d=[]; for(var k=0;k<n;k++){a.push(0.3);b.push(1);c.push(0.7);d.push(0);} return {i:{x:a,y:b},o:{x:c,y:d}}; }
  function kf3(t,s){ var e=ease(3); return {t:t,s:s,i:e.i,o:e.o}; }
  function kf1(t,s){ var e=ease(1); return {t:t,s:s,i:e.i,o:e.o}; }
  var DATA = {
    v:'5.7.0', fr:30, ip:0, op:LAST, w:100, h:100, nm:'heart', ddd:0, assets:[],
    layers:[{
      ddd:0, ind:1, ty:4, nm:'heart', sr:1, ao:0, ip:0, op:LAST, st:0, bm:0,
      ks:{
        o:{a:0,k:100}, r:{a:0,k:0}, p:{a:0,k:[50,50,0]}, a:{a:0,k:[50,50,0]},
        s:{a:1,k:[ kf3(0,[100,100,100]), kf3(8,[72,72,100]), kf3(18,[128,128,100]), {t:LAST,s:[100,100,100]} ]}
      },
      shapes:[{
        ty:'gr', nm:'g',
        it:[
          heartPath,
          {ty:'fl', nm:'fill', c:{a:0,k:INK}, r:1, o:{a:1,k:[ kf1(0,[0]), {t:10,s:[100]} ]}},
          {ty:'st', nm:'stroke', c:{a:0,k:INK}, o:{a:0,k:100}, w:{a:0,k:7}, lc:2, lj:2},
          {ty:'tr', p:{a:0,k:[0,0]}, a:{a:0,k:[0,0]}, s:{a:0,k:[100,100]}, r:{a:0,k:0}, o:{a:0,k:100}, sk:{a:0,k:0}, sa:{a:0,k:0}}
        ]
      }]
    }]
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
      h.anim.setSpeed(now ? 1 : 2);
      if(now) h.anim.playSegments([0,LAST], true);
      else h.anim.playSegments([LAST,0], true);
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
