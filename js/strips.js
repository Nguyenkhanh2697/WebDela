/* ============ DẢI CHUYỂN ĐỘNG "ATELIER" (chủ đề may đo — vẽ bằng code, sắc nét mọi màn hình) ============
   Nền vải lanh kem (ảnh tĩnh images/fest/linen.png lặp lại — vẽ 1 lần, không tính lại mỗi khung hình),
   thước dây may đo trôi ngang (chạy bằng CSS transform → card đồ hoạ lo, không làm giật trang),
   đường chỉ đang được khâu + cây kim kéo chỉ (SVG SMIL, nhẹ), nét phấn may, chữ "DÉLA ATELIER".
   Chỉ chạy khi dải đang trong màn hình; "giảm chuyển động" thì đứng yên. */
(function(){
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function buildAtelier(el){
    var CM = 46, LEN = 60, period = CM * LEN; // 1 vòng thước = 60cm, vẽ 2 vòng để lặp liền mạch
    var ticks = '', nums = '';
    for(var c = 0; c <= LEN * 2; c++){
      var x = c * CM;
      ticks += 'M' + x + ' 0v26';
      if(c < LEN * 2){
        ticks += 'M' + (x + CM / 2) + ' 0v17';
        for(var m = 1; m < 10; m++) if(m !== 5) ticks += 'M' + (x + m * CM / 10).toFixed(1) + ' 0v9';
      }
      nums += '<text x="' + (x + 4) + '" y="44">' + ((c % LEN) || LEN) + '</text>';
    }
    var tickPath = '<path d="' + ticks + '" stroke="#2B2118" stroke-width="1.4"/>';
    var stitch = 'M-40 232 C 300 196, 520 262, 820 228 S 1360 190, 1620 236 S 1880 252, 1980 226';
    var spline = 'calcMode="spline" keySplines=".45 0 .55 1;0 0 1 1;.4 0 .6 1"';
    el.innerHTML =
      '<div class="at-tape-wrap"><svg class="at-tape" width="' + (period * 2) + '" height="66" viewBox="0 0 ' + (period * 2) + ' 66" style="--p:-' + period + 'px">' +
        '<defs><linearGradient id="atTape" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6ECD2"/><stop offset=".5" stop-color="#F1E3C2"/><stop offset="1" stop-color="#E4D1A8"/></linearGradient></defs>' +
        '<rect width="100%" height="66" fill="url(#atTape)"/>' + tickPath +
        '<g transform="translate(0 66) scale(1 -1)">' + tickPath + '</g>' +
        '<g fill="#8A6A3C" font-family="League Spartan, Inter, sans-serif" font-size="15" font-weight="500">' + nums + '</g>' +
      '</svg></div>' +
      '<svg class="at-art" viewBox="0 0 1920 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
        '<defs><linearGradient id="atNeedle" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8E9196"/><stop offset=".45" stop-color="#F4F5F7"/><stop offset="1" stop-color="#7A7D82"/></linearGradient>' +
        '<mask id="atReveal"><path d="' + stitch + '" pathLength="1" fill="none" stroke="#fff" stroke-width="14" stroke-dasharray="1" stroke-dashoffset="1"><animate attributeName="stroke-dashoffset" dur="8s" repeatCount="indefinite" values="1;0;0;1" keyTimes="0;.78;.92;1" ' + spline + '/></path></mask></defs>' +
        '<path d="M-20 168 C 400 146, 900 190, 1940 158" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2.4" stroke-dasharray="2 9" stroke-linecap="round"/>' +
        '<path d="M1460 110 l50 0 M1485 85 l0 50" stroke="#9C7B4E" stroke-opacity=".35" stroke-width="1.6"/>' +
        '<path d="' + stitch + '" fill="none" stroke="#8C6B3F" stroke-opacity=".18" stroke-width="2" stroke-dasharray="1 15" stroke-linecap="round"/>' +
        '<path d="' + stitch + '" fill="none" stroke="#7A5A30" stroke-width="3.2" stroke-dasharray="15 10" stroke-linecap="round" mask="url(#atReveal)"/>' +
        '<g><animateMotion dur="8s" repeatCount="indefinite" rotate="auto" keyPoints="0;1;1;0" keyTimes="0;.78;.92;1" ' + spline + ' path="' + stitch + '"/>' +
          '<animate attributeName="opacity" dur="8s" repeatCount="indefinite" values="1;1;0;0" keyTimes="0;.8;.86;1"/>' +
          '<path d="M-6 -2 C -60 -40, -110 -20, -150 -60" fill="none" stroke="#7A5A30" stroke-width="1.6"/>' +
          '<path d="M-8 -2 L 70 -1.2 L 78 0 L 70 1.2 L -8 2 Z" fill="url(#atNeedle)" stroke="#6b6e73" stroke-width=".5"/>' +
          '<ellipse cx="-1" cy="0" rx="4.5" ry="1" fill="#E6DCCB"/></g>' +
      '</svg>' +
      '<span class="at-label at-l">DÉLA ATELIER</span><span class="at-label at-r">May đo thủ công</span>';
  }
  [].forEach.call(document.querySelectorAll('.lv-strip[data-strip="atelier"]'), function(el){
    buildAtelier(el);
    var svg = el.querySelector('.at-art');
    if(reduce){ el.classList.add('is-still'); el.querySelectorAll('animate, animateMotion').forEach(function(a){ a.remove(); }); return; }
    function set(on){ el.classList.toggle('is-paused', !on); if(svg.pauseAnimations) on ? svg.unpauseAnimations() : svg.pauseAnimations(); }
    set(false);
    if('IntersectionObserver' in window){
      new IntersectionObserver(function(es){ set(es[0].isIntersecting && !document.hidden); }, {rootMargin:'80px 0px'}).observe(el);
    } else set(true);
  });
})();
