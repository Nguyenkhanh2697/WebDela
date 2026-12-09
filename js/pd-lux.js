/* ============ TRANG CHI TIẾT SẢN PHẨM — BỐ CỤC NHÀ MỐT (giao diện: css/pd-lux.css) ============
   Tham khảo Versace / Louis Vuitton, giữ nguyên toàn bộ chức năng bán hàng sẵn có:
   - Máy tính: ảnh xếp lưới 2 cột bên trái (video đứng đầu nếu có), cột thông tin bên phải dính theo khi cuộn
   - Mã sản phẩm + nhãn nhỏ "Mới / Pre-order / -x%" phía trên tên (giống LV)
   - Thanh mua dính dưới menu (máy tính) khi khách đã cuộn qua nút "Đăng ký tư vấn" — giữ nút chốt đơn luôn trong tầm mắt
   - Khối đánh giá chuyển xuống dưới, trải rộng; "Có thể bạn cũng thích" thành băng lướt ngang có mũi tên
   Bọc renderProductDetail() gốc — không sửa logic chọn màu/size/giỏ hàng/đặt đơn. */
(function(){
  if(typeof renderProductDetail !== 'function') return;
  var view = document.getElementById('view-product');
  var layout = view && view.querySelector('.pd-layout');
  if(!layout) return;
  var gallery = layout.children[0], info = layout.children[1];
  gallery.classList.add('pd-gallery-col'); info.classList.add('pd-info');

  // Lưới ảnh cho máy tính
  var grid = document.createElement('div'); grid.className = 'pd-grid'; grid.id = 'pdGrid';
  gallery.insertBefore(grid, gallery.firstChild);

  // Mã sản phẩm + nhãn nhỏ phía trên tên
  var title = document.getElementById('pdTitle');
  var meta = document.createElement('div'); meta.className = 'pd-meta';
  meta.innerHTML = '<span class="pd-code" id="pdCode"></span>';
  var tag = document.createElement('div'); tag.className = 'pd-tag'; tag.id = 'pdTag';
  title.parentNode.insertBefore(meta, title); title.parentNode.insertBefore(tag, title);

  // Chuyển khối đánh giá xuống dưới bố cục 2 cột, trải rộng
  var revHead = info.querySelector('#pdReviews') && info.querySelector('.review-toolbar');
  if(revHead){
    var box = document.createElement('section'); box.className = 'pd-reviews-wide';
    var start = revHead.previousElementSibling; // tiêu đề "Đánh giá khách hàng"
    var reviewsWrap = document.getElementById('pdReviews').parentElement;
    [start, revHead, reviewsWrap].forEach(function(n){ if(n) box.appendChild(n); });
    layout.parentNode.insertBefore(box, layout.nextSibling);
  }

  // "Có thể bạn cũng thích" dạng băng lướt (dùng chung giao diện cụm trang chủ)
  var rel = document.getElementById('pdRelatedSection'), relGrid = document.getElementById('relatedGrid');
  if(rel && relGrid){ rel.classList.add('lv-edit', 'pd-related'); relGrid.classList.add('lv-grid'); }

  // Thanh mua dính dưới menu (máy tính)
  var bar = document.createElement('div'); bar.className = 'pd-topbar'; bar.id = 'pdTopBar';
  bar.innerHTML = '<div class="pd-topbar-in"><img id="pdTbImg" alt=""><div class="pd-tb-txt"><b id="pdTbName"></b><span id="pdTbPrice"></span></div>' +
    '<button type="button" class="pd-tb-add cart-ui" onclick="addToCartFromPD()" data-i18n="pd_add_cart">+ Thêm vào danh sách</button>' +
    '<button type="button" class="pd-tb-buy" onclick="openOrderForm(\'single\')" data-i18n="pd_buy_now_short">Đăng ký mua hàng</button></div>';
  document.body.appendChild(bar);
  var actions = info.querySelector('.pd-actions'), hdr = document.querySelector('header.site');
  function syncBar(){
    var on = false;
    if(actions && view.classList.contains('active') && innerWidth >= 900){
      var hb = hdr ? Math.max(0, hdr.getBoundingClientRect().bottom) : 0, r = actions.getBoundingClientRect();
      on = r.bottom < hb + 8 || r.top > innerHeight;   // nút chính đã khuất khỏi màn hình
      bar.style.top = hb + 'px';
    }
    bar.classList.toggle('show', on);
  }
  addEventListener('scroll', syncBar, {passive:true});
  info.addEventListener('scroll', syncBar, {passive:true});
  new MutationObserver(syncBar).observe(view, {attributes:true, attributeFilter:['class']});
  addEventListener('resize', syncBar);

  function tagText(p){
    var out = [];
    if(p.badge === 'sale' && p.oldPrice) out.push('-' + Math.round((1 - p.price / p.oldPrice) * 100) + '%');
    else if(p.badge === 'new' || p.isNew) out.push(t('badge_new'));
    if(p.isPreOrder) out.push(t('badge_preorder'));
    return out.join(' · ');
  }
  var lastGridFor = null;
  var orig = renderProductDetail;
  window.renderProductDetail = renderProductDetail = function(){
    orig.apply(this, arguments);
    var p = pdState.product; if(!p) return;
    document.getElementById('pdCode').textContent = p.code || '';
    document.getElementById('pdTag').textContent = tagText(p);
    // Lưới ảnh: chỉ dựng lại khi đổi sản phẩm (đổi màu/size không cần tải lại ảnh)
    var key = p.id + '|' + (p.gallery || []).join(',');
    if(key !== lastGridFor){
      lastGridFor = key;
      var vids = (p.videoList || []).filter(function(v){ return !/youtube\.com|youtu\.be/.test(v); }).slice(0, 1);
      grid.innerHTML = vids.map(function(v){ return '<figure class="pd-cell pd-cell-video"><video src="' + v + '" muted loop playsinline autoplay preload="metadata"></video></figure>'; }).join('') +
        (p.gallery || []).map(function(g, i){ return '<figure class="pd-cell"><img src="' + g + '" alt="' + productName(p).replace(/"/g, '&quot;') + ', ' + (i + 1) + '" ' + (i < 2 ? '' : 'loading="lazy" ') + 'decoding="async"></figure>'; }).join('');
      grid.classList.toggle('is-odd', ((p.gallery || []).length + vids.length) % 2 === 1);
    }
    // Thanh mua dính
    document.getElementById('pdTbImg').src = p.img1 || (p.gallery || [])[0] || '';
    document.getElementById('pdTbName').textContent = productName(p);
    document.getElementById('pdTbPrice').textContent = fmtVND(p.price);
    // Có thể bạn cũng thích: ưu tiên cùng loại, gộp trùng, tối đa 8, xen kẽ màu
    if(relGrid && typeof lvCarousel === 'function'){
      var pool = (typeof uniqueProducts === 'function' ? uniqueProducts(visibleProducts()) : visibleProducts()).filter(function(x){ return x.id !== p.id && !(typeof isAllSoldOut === 'function' && isAllSoldOut(x)); });
      var kind = typeof productKind === 'function' ? productKind(p) : p.cat;
      var same = pool.filter(function(x){ return (typeof productKind === 'function' ? productKind(x) : x.cat) === kind; });
      var list = same.concat(pool.filter(function(x){ return same.indexOf(x) < 0; })).slice(0, 8);
      if(typeof spreadColors === 'function') list = spreadColors(list);
      relGrid.innerHTML = list.map(cardHTML).join('');
      lvCarousel(relGrid);
    }
  };
})();

/* ============ ĐÁNH GIÁ KHÁCH HÀNG — GỌN (phương án 1) ============
   Tóm tắt (điểm trung bình, số đánh giá, 5 thanh tỉ lệ sao, dải ảnh khách gửi) + 3 đánh giá tiêu biểu
   (ưu tiên có ảnh, nội dung dài cắt 3 dòng "Xem thêm") + nút "Xem tất cả N đánh giá" mở ngăn trượt bên phải
   (có sắp xếp Mới nhất / Hữu ích nhất). Bọc renderPdReviewsOnly() gốc, không đổi dữ liệu. */
(function(){
  if(typeof renderPdReviewsOnly !== 'function') return;
  var box = document.querySelector('.pd-reviews-wide');
  var listEl = document.getElementById('pdReviews');
  if(!box || !listEl) return;
  var en = function(){ return typeof currentLang !== 'undefined' && currentLang === 'en'; };
  var summary = document.createElement('div'); summary.className = 'rv-summary'; summary.id = 'rvSummary';
  var toolbar = box.querySelector('.review-toolbar');
  box.insertBefore(summary, toolbar || listEl.parentElement);
  var more = document.createElement('div'); more.className = 'rv-more';
  more.innerHTML = '<button type="button" class="lv-pill" id="rvAllBtn"></button>';
  box.appendChild(more);
  // Ngăn trượt "Tất cả đánh giá"
  var drawer = document.createElement('aside'); drawer.className = 'rv-drawer'; drawer.id = 'rvDrawer';
  drawer.setAttribute('aria-hidden', 'true');
  drawer.innerHTML = '<div class="rv-d-head"><b id="rvDTitle"></b><button type="button" class="fp-close" aria-label="Đóng" onclick="rvDrawer(false)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="20" height="20"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
    '<div class="rv-d-sort"><select id="rvDSort" onchange="pdSetReviewSort(this.value)"><option value="newest"></option><option value="helpful"></option></select></div><div class="rv-d-list" id="rvDList"></div>';
  var bg = document.createElement('div'); bg.className = 'rv-drawer-bg'; bg.onclick = function(){ rvDrawer(false); };
  document.body.appendChild(bg); document.body.appendChild(drawer);
  // Phóng to ảnh từ hàng tóm tắt: nút ‹ › chuyển qua TOÀN BỘ ảnh của mọi khách
  window.rvOpenPhoto = function(i){
    var imgs = window.__rvAllPhotos || []; if(!imgs.length) return;
    reviewLightboxState = {images: imgs, idx: Math.max(0, Math.min(i, imgs.length - 1))};
    renderReviewLightbox(); document.getElementById('reviewLightbox').classList.add('show');
  };
  window.rvDrawer = function(open){
    drawer.classList.toggle('open', open); bg.classList.toggle('open', open); drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
    document.documentElement.style.overflow = open ? 'hidden' : '';
  };
  document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && drawer.classList.contains('open')) rvDrawer(false); });
  document.getElementById('rvAllBtn').onclick = function(){ rvDrawer(true); };
  // "Xem thêm" cho nội dung dài
  document.addEventListener('click', function(e){
    var tx = e.target.closest && e.target.closest('.pd-reviews-wide .review-fb-text, .rv-drawer .review-fb-text');
    if(tx && tx.scrollHeight > tx.clientHeight + 2 || (tx && tx.classList.contains('open'))) tx.classList.toggle('open');
  });

  function esc(s){ return String(s || '').replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  var orig = renderPdReviewsOnly;
  window.renderPdReviewsOnly = renderPdReviewsOnly = function(){
    orig.apply(this, arguments);
    var p = pdState.product;
    var list = (pdState.realReviews && pdState.realReviews.length) ? pdState.realReviews.slice() : sampleReviews(p);
    if(pdReviewSort === 'helpful') list.sort(function(a, b){ return (b.likes || 0) - (a.likes || 0); });
    else list.sort(function(a, b){ return new Date(b.createdAt || 0) - new Date(a.createdAt || 0); });
    var n = list.length;
    // Tóm tắt
    var cnt = [0, 0, 0, 0, 0, 0], sum = 0;
    list.forEach(function(r){ var s = Math.max(1, Math.min(5, r.stars || 5)); cnt[s]++; sum += s; });
    var avg = n ? (sum / n) : 0;
    var photos = [];
    var totalPhotos = 0, allPhotos = [];
    list.forEach(function(r){ (r.images || []).forEach(function(img){ totalPhotos++; allPhotos.push(img); if(photos.length < 5) photos.push({id: r.id, img: img}); }); });
    window.__rvAllPhotos = allPhotos;
    var bars = '';
    for(var s = 5; s >= 1; s--){
      var pct = n ? Math.round(cnt[s] / n * 100) : 0;
      bars += '<div class="rv-bar"><span>' + s + ' ★</span><i><b style="width:' + pct + '%"></b></i><em>' + cnt[s] + '</em></div>';
    }
    summary.innerHTML = n ? (
      '<div class="rv-score"><b>' + avg.toFixed(1).replace('.', en() ? '.' : ',') + '</b><div><div class="rv-stars">' + '★★★★★'.slice(0, Math.round(avg)) + '<span>' + '★★★★★'.slice(Math.round(avg)) + '</span></div>' +
        '<span class="rv-count">' + n + ' ' + (en() ? (n === 1 ? 'review' : 'reviews') : 'đánh giá') + '</span></div></div>' +
      '<div class="rv-bars">' + bars + '</div>' +
      (photos.length ? '<div class="rv-photos">' + photos.slice(0, 5).map(function(ph, i){
          var last = i === 4 && totalPhotos > 5;
          return '<button type="button" ' + (last ? 'class="rv-more-ph" onclick="rvDrawer(true)" aria-label="' + (en() ? 'See all photos' : 'Xem tất cả ảnh') + '"' : 'onclick="rvOpenPhoto(' + i + ')"') + '><img src="' + esc(ph.img) + '" alt="" loading="lazy">' +
            (last ? '<span>+' + (totalPhotos - 4) + '<small>' + (en() ? 'photos' : 'ảnh') + '</small></span>' : '') + '</button>';
        }).join('') + '</div>' : '')
    ) : '';
    // 3 đánh giá tiêu biểu (ưu tiên có ảnh, rồi nội dung dài)
    var top = list.slice().sort(function(a, b){ return ((b.images || []).length ? 1 : 0) - ((a.images || []).length ? 1 : 0) || (String(b.text || '').length > 40) - (String(a.text || '').length > 40); }).slice(0, 3);
    listEl.innerHTML = top.map(reviewHTML).join('');
    more.style.display = n > 3 ? '' : 'none';
    document.getElementById('rvAllBtn').textContent = en() ? ('See all ' + n + ' reviews') : ('Xem tất cả ' + n + ' đánh giá');
    // Ngăn trượt: toàn bộ (đổi id dải ảnh để không trùng với khối chính)
    document.getElementById('rvDTitle').textContent = (en() ? 'Reviews' : 'Đánh giá') + ' (' + n + ')';
    var sel = document.getElementById('rvDSort');
    sel.options[0].textContent = en() ? 'Newest' : 'Mới nhất'; sel.options[1].textContent = en() ? 'Most helpful' : 'Hữu ích nhất'; sel.value = pdReviewSort || 'newest';
    document.getElementById('rvDList').innerHTML = list.map(reviewHTML).join('').replace(/id="reviewPhotos-/g, 'id="reviewPhotosD-');
  };
})();
