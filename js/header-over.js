/* Menu trong suốt trên banner trang chủ — xem css/header-over.css */
(function(){
  var root = document.documentElement, hdr = document.querySelector('header.site'),
      home = document.getElementById('view-home'), hero = document.getElementById('heroCarousel'),
      ann = document.getElementById('announceBar');
  if(!hdr || !home || !hero) return;
  var hover = false, raf = 0;
  function sync(){
    raf = 0;
    var onHome = home.classList.contains('active');
    /* banner kéo lên nằm dưới header (thanh đen trên cùng là nền đặc nên đứng riêng phía trên) */
    root.style.setProperty('--hdr-row-h', hdr.offsetHeight + 'px');
    root.classList.toggle('hdr-home', onHome);
    root.classList.toggle('hdr-clear', onHome && !hover && scrollY <= 8);
    root.classList.toggle('past-hero', !onHome || hero.getBoundingClientRect().bottom < 0);
  }
  function req(){ if(!raf) raf = requestAnimationFrame(sync); }
  addEventListener('scroll', req, {passive:true});
  addEventListener('resize', req);
  if(window.matchMedia && matchMedia('(hover:hover)').matches){
    hdr.addEventListener('mouseenter', function(){ hover = true; sync(); });
    hdr.addEventListener('mouseleave', function(){ hover = false; sync(); });
  }
  new MutationObserver(req).observe(home, {attributes:true, attributeFilter:['class']});
  if(ann) new MutationObserver(req).observe(ann, {attributes:true, attributeFilter:['class']});
  sync();
})();
