/* ============================================================
   HIỆU ỨNG TRANG CHỦ — TIẾT CHẾ (đi cùng css/home-fx.css)
   Chỉ thêm chuyển động — không đụng tới menu/bố cục. Nạp sau js/effects.js, trước js/main.js.
============================================================ */
function initEditorialFx(){
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1) Đầu trang: thêm đường kẻ mảnh khi đã cuộn
  const header = document.querySelector('header.site');
  const onScroll = ()=>{ if(header) header.classList.toggle('fx-scrolled', scrollY > 30); };
  addEventListener('scroll', onScroll, {passive:true}); onScroll();

  // 2) Ảnh bộ sưu tập / danh mục / câu chuyện thương hiệu hiện mờ dần khi cuộn tới.
  //    AN TOÀN: ngoài IntersectionObserver còn tự kiểm tra vị trí khi cuộn, và sau 3 giây hiện
  //    luôn mọi ảnh trong màn hình — không bao giờ để khách thấy khoảng trắng.
  if(!reduce){
    const items = Array.from(document.querySelectorAll('.split-banner-tile, .cat-tile-img, .brand-story-img'));
    const reveal = el=>el.classList.add('in-view');
    const check = ()=>items.forEach(el=>{
      if(el.classList.contains('in-view')) return;
      const r = el.getBoundingClientRect();
      if(r.top < innerHeight*0.92 && r.bottom > 0) reveal(el);
    });
    items.forEach((el,i)=>{ el.classList.add('fx-fade'); el.style.transitionDelay = (i%4)*150+'ms'; });
    if('IntersectionObserver' in window){
      const io = new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ reveal(e.target); io.unobserve(e.target); } }), {threshold:.12});
      items.forEach(el=>io.observe(el));
    }
    addEventListener('scroll', check, {passive:true});
    addEventListener('resize', check);
    addEventListener('pageshow', check);
    requestAnimationFrame(check);
    setTimeout(check, 1200);
    setTimeout(()=>items.forEach(el=>{ if(el.getBoundingClientRect().top < innerHeight) reveal(el); }), 3000);
  }

  // 3) Thẻ sản phẩm hiện lần lượt, cách nhau rất ngắn
  const stagger = root=>root.querySelectorAll('.card').forEach((c,i)=>c.style.setProperty('--fx-d', (i%4)*80+'ms'));
  document.querySelectorAll('.grid, .auto-scroll-track').forEach(g=>{
    stagger(g);
    new MutationObserver(()=>stagger(g)).observe(g, {childList:true});
  });
}
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initEditorialFx);
else initEditorialFx();
