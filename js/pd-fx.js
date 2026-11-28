/* ============================================================
   HIỆU ỨNG TRANG CHI TIẾT SẢN PHẨM (đi cùng css/pd-fx.css)
   Nạp SAU js/product-detail.js. Không thay đổi logic — chỉ "bọc" openProduct() và
   renderPdGallery() để chạy thêm hiệu ứng sau khi chúng làm xong việc của mình.
============================================================ */
(function(){
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const view = ()=>document.getElementById('view-product');

  // 1) Mở sản phẩm → chạy hiệu ứng xuất hiện (chỉ khi MỞ, không chạy lại khi bấm đổi màu/size)
  function playOpenAnim(){
    const v = view(); if(!v || reduce) return;
        v.classList.remove('pd-anim'); void v.offsetWidth; v.classList.add('pd-anim');
    clearTimeout(v._pdT); v._pdT = setTimeout(()=>v.classList.remove('pd-anim'), 1600);
    setupPolicyReveal();
  }
  if(typeof openProduct === 'function'){
    const _open = openProduct;
    openProduct = function(){ const r = _open.apply(this, arguments); playOpenAnim(); return r; };
  }

  // 2) Phóng to ảnh theo con trỏ (chỉ máy tính có chuột, chỉ khi đang xem ảnh — không áp cho video)
  const main = document.querySelector('.pd-gallery-main');
  if(main && window.matchMedia('(hover:hover)').matches){
    main.classList.add('pd-zoomable');
    main.addEventListener('mousemove', e=>{
      if(e.target.closest('.pd-gallery-arrows')) return;
      const r = main.getBoundingClientRect();
      main.style.setProperty('--zx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      main.style.setProperty('--zy', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    });
  }
  // Video đang hiện thì tắt phóng to (ảnh đang bị ẩn)
  if(typeof renderPdGallery === 'function'){
    const _rg = renderPdGallery;
    renderPdGallery = function(){
      const r = _rg.apply(this, arguments);
      const m = document.querySelector('.pd-gallery-main'), img = document.getElementById('pdMainImg');
      if(m && img && window.matchMedia('(hover:hover)').matches) m.classList.toggle('pd-zoomable', img.style.display !== 'none');
      return r;
    };
  }
  // 3) Thẻ chính sách hiện lần lượt khi cuộn tới — luôn có đường lùi để KHÔNG BAO GIỜ bị ẩn mãi
  function setupPolicyReveal(){
    if(reduce) return;
    const cards = Array.from(document.querySelectorAll('#view-product .pd-policy-card'));
    if(!cards.length) return;
    const show = c=>c.classList.add('in');
    cards.forEach((c,i)=>{ c.classList.add('pd-rv'); c.classList.remove('in'); c.style.transitionDelay = (i*120)+'ms'; });
    const check = ()=>cards.forEach(c=>{ if(!c.classList.contains('in') && c.getBoundingClientRect().top < innerHeight*0.95) show(c); });
    if('IntersectionObserver' in window){
      const io = new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ show(e.target); io.unobserve(e.target); } }), {threshold:.2});
      cards.forEach(c=>io.observe(c));
    }
    addEventListener('scroll', check, {passive:true});
    setTimeout(check, 300);
    setTimeout(()=>cards.forEach(show), 4000); // chốt an toàn
  }

  // Mở thẳng bằng link ?sp=... (sản phẩm đã render trước khi file này chạy)
  document.addEventListener('DOMContentLoaded', ()=>{ if(view() && view().classList.contains('active')) playOpenAnim(); });
  setTimeout(()=>{ if(view() && view().classList.contains('active') && !view().classList.contains('pd-anim')) { setupPolicyReveal(); } }, 1500);
})();
