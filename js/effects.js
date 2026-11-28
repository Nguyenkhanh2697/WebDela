/* ============================================================
   HIỆU ỨNG SANG TRỌNG — điều khiển bằng JS (kết hợp với css/effects.css)
   File này PHẢI nạp sau các file render (home.js, product-card.js...) nhưng
   TRƯỚC main.js, vì initLuxuryEffects() được main.js gọi sau init().
============================================================ */

// Observer dùng chung để "hiện dần khi cuộn tới"
const _revealObserver = new IntersectionObserver((entries)=>{
  entries.forEach(entry=>{
    if(entry.isIntersecting){
      entry.target.classList.add('in-view');
      _revealObserver.unobserve(entry.target);
    }
  });
}, {threshold:0.12, rootMargin:'0px 0px -60px 0px'});

function _markAndObserve(el){
  if(!el || el.classList.contains('reveal')) return;
  el.classList.add('reveal');
  _revealObserver.observe(el);
}

function initLuxuryEffects(){
  // 1) Đánh dấu các khối tĩnh có sẵn trong trang để hiện dần khi cuộn tới
  document.querySelectorAll('.section-head, .trustbar, .footer-grid > div, .split-banner-text').forEach(_markAndObserve);

  // 2) Đánh dấu các thẻ sản phẩm đã render sẵn lúc tải trang (home grid ban đầu)
  document.querySelectorAll('.grid .card').forEach(_markAndObserve);

  // 3) Theo dõi các lưới sản phẩm — mỗi khi nội dung được render lại (đổi tab,
  //    lọc, chuyển trang...) tự động gắn hiệu ứng cho thẻ sản phẩm mới
  const gridObserver = new MutationObserver(mutations=>{
    mutations.forEach(m=>{
      m.addedNodes.forEach(node=>{
        if(node.nodeType !== 1) return;
        if(node.classList && node.classList.contains('card')) _markAndObserve(node);
        node.querySelectorAll && node.querySelectorAll('.card').forEach(_markAndObserve);
      });
    });
  });
  document.querySelectorAll('.grid').forEach(g=> gridObserver.observe(g, {childList:true}));

  // 4) Hiệu ứng parallax nhẹ cho ảnh hero khi cuộn trang
  const heroImg = document.querySelector('.hero img');
  if(heroImg){
    window.addEventListener('scroll', ()=>{
      const y = window.scrollY;
      if(y < window.innerHeight){
        heroImg.style.transform = `translateY(${y*0.22}px) scale(1.06)`;
      }
    }, {passive:true});
  }

  // 5) Quầng sáng mềm theo con trỏ chuột, chỉ trong vùng hero (desktop)
  const hero = document.querySelector('.hero');
  if(hero && window.matchMedia('(hover:hover)').matches){
    const glow = document.createElement('div');
    glow.className = 'hero-cursor-glow';
    hero.appendChild(glow);
    hero.addEventListener('mousemove', (e)=>{
      const rect = hero.getBoundingClientRect();
      glow.style.left = (e.clientX - rect.left) + 'px';
      glow.style.top = (e.clientY - rect.top) + 'px';
      glow.style.opacity = '1';
    });
    hero.addEventListener('mouseleave', ()=>{ glow.style.opacity = '0'; });
  }
}
