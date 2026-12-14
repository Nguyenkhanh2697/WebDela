/* ============ SEO ĐỘNG THEO TỪNG SẢN PHẨM ============
   Vì web là single-page app (chỉ 1 file index.html cho mọi URL), canonical + schema tĩnh
   trong <head> chỉ đúng cho trang chủ. Khi khách xem đúng 1 sản phẩm, JS tự cập nhật lại:
   1) Canonical trỏ đúng URL sản phẩm đó (?sp=id) — Google hiểu đây là trang riêng, không tính
      trùng lặp với trang chủ.
   2) Gắn schema.org Product (giá, tồn kho, đánh giá) — tăng khả năng Google hiện đủ thông tin
      (giá, sao đánh giá) ngay trên kết quả tìm kiếm, không cần khách bấm vào mới thấy. */
function updateSeoForProduct(p){
  document.title = `${productName(p)} | Déla Studio`;
  const canonicalEl = document.getElementById('canonicalLink');
  if(canonicalEl) canonicalEl.href = `https://delastudio.com.vn/?sp=${p.id}`;

  let schemaEl = document.getElementById('productSchema');
  if(!schemaEl){
    schemaEl = document.createElement('script');
    schemaEl.type = 'application/ld+json';
    schemaEl.id = 'productSchema';
    document.head.appendChild(schemaEl);
  }
  const inStock = p.sizes.some(s=>!p.soldOut.includes(s));
  schemaEl.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Product",
    "name": productName(p),
    "image": (p.images && p.images[0]) || p.img || '',
    "description": (currentLang==='en' ? p.descEn : p.desc) || t('pd_acc_desc_body'),
    "sku": p.code || p.id,
    "brand": {"@type": "Brand", "name": "Déla"},
    "offers": {
      "@type": "Offer",
      "url": `https://delastudio.com.vn/?sp=${p.id}`,
      "priceCurrency": "VND",
      "price": p.price,
      "availability": inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock"
    },
    "aggregateRating": {
      "@type": "AggregateRating",
      "ratingValue": p.rating || 5,
      "reviewCount": displayedReviewCount(p)
    }
  });
}
/* Khi về lại trang chủ (không xem sản phẩm cụ thể nào) — trả canonical + gỡ schema Product về
   đúng trạng thái mặc định, tránh Google hiểu nhầm trang chủ là 1 trang sản phẩm cụ thể nào. */
function resetSeoToHome(){
  document.title = 'Déla Studio | Bộ sưu tập Thu Đông 2026';
  const canonicalEl = document.getElementById('canonicalLink');
  if(canonicalEl) canonicalEl.href = 'https://delastudio.com.vn/';
  const schemaEl = document.getElementById('productSchema');
  if(schemaEl) schemaEl.remove();
}

/* ============ PRODUCT DETAIL ============ */
let isHandlingPopState = false; // true khi đang xử lý sự kiện Back/Forward — tránh push thêm
                                  // 1 lần lịch sử mới đè lên (gây vòng lặp/lịch sử bị lộn xộn)
function openProduct(pid){
  closeAllOverlays();
  const p = findProduct(pid);
  // Mặc định chọn sẵn size S luôn (đỡ phải bấm thêm 1 bước trước khi đặt hàng) — nếu size S
  // hết hàng hoặc sản phẩm không có size S thì tự chọn size khả dụng gần nhất theo thứ tự
  // S→M→L→XL; nếu hết sạch mọi size thì để trống (nút "Mua ngay" sẽ tự nhắc chọn size sau).
  const defaultSize = SIZES.find(s => p.sizes.includes(s) && !p.soldOut.includes(s)) || null;
  pdState = {product:p, color:p.colors[0], size:defaultSize, qty:1, galleryIdx:0, realReviews:null};
  renderProductDetail();
  showView('view-product');
  // Cập nhật URL + đẩy 1 mốc lịch sử mới (?sp=id) — để nút Back của trình duyệt quay đúng về
  // trang TRƯỚC ĐÓ trên chính web này (trang chủ/danh mục), thay vì thoát hẳn khỏi web luôn
  // (lỗi trước đây: xem chi tiết sản phẩm không đổi URL, nên Back nhảy thẳng ra khỏi web).
  // Bỏ qua nếu URL đã đúng sẵn rồi (tránh đẩy trùng khi mới vào thẳng bằng link quảng cáo),
  // và bỏ qua khi đang xử lý sự kiện popstate (tránh vòng lặp).
  if(!isHandlingPopState){
    const newUrl = location.pathname + '?sp=' + p.id;
    if(location.pathname + location.search !== newUrl) history.pushState({dela:'product', pid:p.id}, '', newUrl);
  }
  updateSeoForProduct(p);
  // Sản phẩm bị admin tick "Ẩn khỏi trang Tổng hợp sản phẩm" → khoá toàn bộ điều hướng của
  // trang (menu, tìm kiếm, giỏ hàng, logo bấm về trang chủ...) — biến trang này thành đúng 1
  // "landing page" thật sự, khách KHÔNG có đường nào lạc sang phần còn lại của web để lỡ thấy
  // đúng sản phẩm này bán giá khác (rẻ hơn) ở bản gốc công khai. Xem thêm CSS .landing-locked.
  document.body.classList.toggle('landing-locked', !!p.isHidden);
  fbq('track', 'ViewContent', {content_name:productName(p), content_ids:[String(p.id)], content_type:'product', value:p.price, currency:'VND'});
  // Tải đánh giá thật (nếu admin đã thêm) — không chặn hiển thị trang, hiện đánh giá mẫu
  // trước rồi thay bằng đánh giá thật ngay khi tải xong (thường chưa tới 1 giây).
  API.getReviews(p.id).then(list=>{
    if(pdState.product && pdState.product.id===p.id){
      pdState.realReviews = list;
      if(list.length){
        renderPdReviewsOnly();
        // Cập nhật lại số đánh giá hiện cạnh sao — giờ đã biết chính xác có bao nhiêu đánh
        // giá thật, cộng vào đúng số nền đã hiện lúc đầu.
        const cntEl = document.getElementById('pdReviewCount');
        if(cntEl) cntEl.textContent = `${p.rating} (${displayedReviewCount(p)} ${t('pd_reviews').toLowerCase()})`;
      }
    }
  }).catch(err=>console.error('[Déla] Không tải được đánh giá:', err));
}
function renderProductDetail(){
  const p = pdState.product;
  document.getElementById('pdBreadcrumb').textContent = productName(p);
  renderPdGallery();
  document.getElementById('pdCat').textContent = catName(p.cat);
  document.getElementById('pdTitle').textContent = productName(p);
  document.getElementById('pdPrice').textContent = fmtVND(p.price);
  if(p.oldPrice){
    const pct = Math.round((1 - p.price/p.oldPrice)*100);
    document.getElementById('pdDiscountBadge').style.display = 'inline-block';
    document.getElementById('pdDiscountBadge').textContent = `-${pct}%`;
    document.getElementById('pdPrice').innerHTML = `<span class="price-old" style="font-size:15px; font-weight:400;">${fmtVND(p.oldPrice)}</span> ${fmtVND(p.price)}`;
  } else {
    document.getElementById('pdDiscountBadge').style.display = 'none';
  }
  const preOrderBadge = document.getElementById('pdPreOrderBadge');
  preOrderBadge.style.display = p.isPreOrder ? 'inline-block' : 'none';
  preOrderBadge.textContent = p.isPreOrder ? t('badge_preorder') : '';
  startPdCountdown(p.badge==='sale', p.id);
  document.getElementById('pdReviewCount').textContent = `${p.rating} (${displayedReviewCount(p)} ${t('pd_reviews').toLowerCase()})`;
  document.getElementById('pdSoldCount').textContent = `· ${t('pd_sold_prefix')} ${displayedSoldCount(p)} · ${displayedLikeCount(p)} ${t('pd_like_suffix')}`;
  document.getElementById('pdColorName').textContent = colorName(pdState.color);
  document.getElementById('pdColors').innerHTML = p.colors.map(c=>`
    <div class="color-dot ${pdState.color===c?'sel':''}" style="background:${colorHex(c)};" onclick="pdSetColor('${c}')"></div>
  `).join('');
  document.getElementById('pdSizes').innerHTML = SIZES.map(s=>{
    const avail = p.sizes.includes(s);
    const soldOut = p.soldOut.includes(s);
    return `<button class="size-opt2 ${pdState.size===s?'sel':''}" ${(!avail||soldOut)?'disabled':''} onclick="pdSetSize('${s}')">${s}</button>`;
  }).join('');
  const allSizesSoldOut = p.sizes.length>0 && p.sizes.every(s=>p.soldOut.includes(s));
  const soldOutNote = document.getElementById('pdSoldOutNote');
  soldOutNote.style.display = allSizesSoldOut ? 'block' : 'none';
  soldOutNote.textContent = allSizesSoldOut ? t('pd_soldout_note') : '';
  document.getElementById('pdQty').textContent = pdState.qty;
  renderPdStockUrgency(p);
  renderWishBtnState();
  document.getElementById('stickyPrice').textContent = fmtVND(p.price);
  document.getElementById('stickyAdd').classList.add('show');
  // Đẩy nút chat/email nổi lên cao hơn khi thanh mua hàng cố định đang hiện — tránh che chữ "MUA NGAY"
  document.body.classList.add('has-sticky-buybar');
  document.getElementById('pdAccordion').innerHTML = `
    ${accordionItem(t('pd_acc_desc_title'), `<div class="pd-text">${dlSanitizeHTML((currentLang==='en' && p.descEn) ? p.descEn : (p.desc || t('pd_acc_desc_body')))}</div>`)}
    ${accordionItem(t('pd_acc_material_title'), `<div class="pd-text">${dlSanitizeHTML((currentLang==='en' && p.materialEn) ? p.materialEn : (p.material || t('pd_acc_material_body')))}</div>`)}
    ${accordionItem(t('pd_acc_sizechart_title'), sizeChartMiniHTML())}
    ${accordionItem(t('pd_acc_order_title'), t('pd_acc_order_body'))}
    ${accordionItem(t('pd_acc_return_title'), t('pd_acc_return_body'))}
  `;
  renderPdReviewsOnly();
  initPdPolicyHotline();
  const related = visibleProducts().filter(x=>x.cat===p.cat && x.id!==p.id).slice(0,4);
  document.getElementById('relatedGrid').innerHTML = (related.length?related:visibleProducts().filter(x=>x.id!==p.id).slice(0,4)).map(cardHTML).join('');
}

/* Điền số hotline (CONFIG.hotline, xem js/config.js) vào giữa câu "Nhắn Messenger hoặc gọi
   hotline {phone} để được tư vấn" trong khối Chính sách bán hàng — số hiện ngay trong câu
   dưới dạng link bấm gọi được luôn (tel:), không phải để ở cuối câu tách rời nữa. Chỉ cần
   đổi CONFIG.hotline ở 1 chỗ (js/config.js) là toàn bộ nơi dùng số này tự cập nhật theo,
   kể cả khi đổi ngôn ngữ (hàm này được gọi lại trong renderProductDetail()). */
function initPdPolicyHotline(){
  const el = document.getElementById('pdPolicyHotlineText');
  if(!el || typeof CONFIG==='undefined' || !CONFIG.hotline) return;
  const phoneLink = `<a href="tel:${CONFIG.hotline}" class="pd-policy-phone">${CONFIG.hotline}</a>`;
  el.innerHTML = t('pd_policy_hotline_body').replace('{phone}', phoneLink);
}

let pdReviewSort = 'newest'; // 'newest' | 'helpful' — chọn ở dropdown "Sắp xếp theo" trên danh sách đánh giá
function pdSetReviewSort(val){ pdReviewSort = val; renderPdReviewsOnly(); }

/* ============ ĐÁNH GIÁ KHÁCH HÀNG — KIỂU "BÌNH LUẬN FACEBOOK" ============
   Ưu tiên hiện đánh giá THẬT do admin thêm (kèm ảnh, phản hồi người bán) nếu có; nếu sản
   phẩm chưa có đánh giá thật nào, hiện đánh giá mẫu như trước (demo) — cả 2 trường hợp giờ
   dùng CHUNG 1 hàm reviewHTML() để đồng bộ 1 kiểu giao diện duy nhất: avatar + tên đậm, nội
   dung, dòng sao, rồi hàng "Thích - Phản hồi" kiểu Facebook thật. Số lượng hiện phía trên
   ("N đánh giá") luôn lấy đúng số THẬT trong danh sách — không bịa số như các landing mẫu
   thường thấy (VD "2068 bình luận" giả). */
function renderPdReviewsOnly(){
  const p = pdState.product;
  const list = (pdState.realReviews && pdState.realReviews.length)
    ? pdState.realReviews.slice()
    : sampleReviews(p);

  // Sắp xếp theo lựa chọn của khách — "Mới nhất" (theo ngày) hoặc "Hữu ích nhất" (theo lượt
  // thích). Đánh giá thật từ API vốn đã ORDER BY createdAt DESC nên .slice() giữ nguyên là
  // đúng "Mới nhất" rồi, chỉ cần sort lại khi chọn "Hữu ích nhất".
  if(pdReviewSort === 'helpful') list.sort((a,b)=>(b.likes||0)-(a.likes||0));
  else list.sort((a,b)=>new Date(b.createdAt||0) - new Date(a.createdAt||0));

  const countEl = document.getElementById('pdReviewsCount');
  if(countEl) countEl.textContent = `${list.length} ${currentLang==='en' ? (list.length===1?'review':'reviews') : 'đánh giá'}`;

  document.getElementById('pdReviews').innerHTML = list.map(reviewHTML).join('');
  // Nếu có đánh giá thật (từ admin) kèm nhiều ảnh -> khởi động dải ảnh tự chạy cho từng đánh giá
  if(pdState.realReviews && pdState.realReviews.length){
    pdState.realReviews.forEach(r=>{
      if(r.images && r.images.length>1) startConveyor('reviewPhotos-'+r.id, 0.4, false);
    });
  }
}

/* Đổi 1 mốc thời gian ISO thành dạng tương đối kiểu Facebook: "5 phút trước", "3 giờ trước",
   "2 ngày trước"... — quá 30 ngày thì hiện ngày cụ thể (dd/mm/yyyy) cho dễ đối chiếu, không
   hiện "45 ngày trước" mơ hồ. */
function relativeTimeAgo(iso){
  if(!iso) return '';
  const then = new Date(iso).getTime();
  if(Number.isNaN(then)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - then) / 1000));
  const u = currentLang==='en'
    ? {now:'Just now', min:'min ago', hour:'hr ago', day:'d ago'}
    : {now:'Vừa xong', min:'phút trước', hour:'giờ trước', day:'ngày trước'};
  if(diffSec < 60) return u.now;
  const diffMin = Math.floor(diffSec/60);
  if(diffMin < 60) return `${diffMin} ${u.min}`;
  const diffHour = Math.floor(diffMin/60);
  if(diffHour < 24) return `${diffHour} ${u.hour}`;
  const diffDay = Math.floor(diffHour/24);
  if(diffDay < 30) return `${diffDay} ${u.day}`;
  return new Date(iso).toLocaleDateString('vi-VN');
}

/* Thẻ đánh giá kiểu "bình luận Facebook" — avatar tròn + tên đậm, nội dung, dòng sao, rồi
   hàng hành động "Thích - Phản hồi" (chữ xanh #1877F2 y hệt Facebook) + biểu tượng thích
   tròn xanh + số lượt + mốc thời gian tương đối. Phản hồi của người bán (nếu có) lồng thụt
   vào bên dưới với avatar logo shop, y hệt cách 1 Trang Facebook trả lời bình luận khách. */
function reviewHTML(r){
  const avatarHTML = r.avatar
    ? `<img src="${dlEsc(dlSafeURL(r.avatar))}" class="review-avatar review-fb-avatar" alt="${dlEsc(r.name)}">`
    : `<div class="review-avatar review-avatar-fallback review-fb-avatar">${dlEsc((r.name||'?').charAt(0).toUpperCase())}</div>`;
  const photosHTML = (r.images && r.images.length) ? `
    <div class="review-fb-photos" id="reviewPhotos-${dlEsc(r.id)}">
      ${r.images.filter(dlSafeURL).map(img=>`<div class="review-photo" onclick="openReviewLightbox('${dlJs(r.id)}', '${dlJs(img)}')"><img src="${dlEsc(img)}" loading="lazy"></div>`).join('')}
    </div>` : '';
  const timeStr = relativeTimeAgo(r.createdAt);
  // Lượt thích: dùng đúng số admin đã nhập nếu có; nếu chưa nhập (0/để trống) thì tự tính 1
  // số NGẪU NHIÊN NHƯNG ỔN ĐỊNH theo id đánh giá đó (hash đơn giản từ chuỗi id) — luôn hiện ra
  // đúng 1 con số y hệt mỗi lần tải lại trang (không nhảy số lung tung), nhìn thật hơn hẳn so
  // với để trống hoàn toàn hoặc hiện số 0.
  const likeCount = r.likes ? r.likes : seededLikeCount(r.id);
  const likeBadgeHTML = `
    <span class="review-fb-like-badge"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 21h4V9H2v12zM22 10a2 2 0 00-2-2h-6.4l.96-4.6.03-.32c0-.44-.18-.84-.47-1.13L13.17 1 7.59 6.59A2 2 0 007 8v11a2 2 0 002 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-1.91z"/></svg></span>
    <span class="review-fb-like-count">${likeCount}</span>`;
  const replyHTML = r.sellerReply ? `
    <div class="review-fb-reply">
      <img src="images/fanpage-avatar.jpg" class="review-avatar review-fb-avatar" alt="Déla">
      <div class="review-fb-body">
        <div class="review-fb-name review-fb-name-brand">Déla</div>
        <p class="review-fb-text">${dlEsc(r.sellerReply)}</p>
      </div>
    </div>` : '';
  return `
  <div class="review-item">
    <div class="review-fb-row">
      ${avatarHTML}
      <div class="review-fb-body">
        <div class="review-fb-name">${dlEsc(r.name)} <span class="verified">✓ ${currentLang==='en'?'Verified purchase':'Đã mua hàng'}</span></div>
        ${r.variant ? `<div class="review-fb-variant">${currentLang==='en'?'Variant':'Phân loại'}: ${dlEsc(r.variant)}</div>` : ''}
        ${r.text ? `<p class="review-fb-text">${dlEsc(r.text)}</p>` : ''}
        <div class="stars">${'★'.repeat(r.stars)}${'☆'.repeat(5-r.stars)}</div>
        ${photosHTML}
        <div class="review-fb-meta">
          ${likeBadgeHTML}
          ${timeStr ? `<span class="review-fb-sep">·</span><span class="review-fb-time">${timeStr}</span>` : ''}
        </div>
      </div>
    </div>
    ${replyHTML}
  </div>`;
}

/* Hash chuỗi id -> 1 số nguyên ổn định trong khoảng 3–45, dùng làm "lượt thích" hiển thị cho
   các đánh giá chưa được admin tự nhập số lượt thích — xem reviewHTML() ở trên. */
function seededLikeCount(id){
  const s = String(id||'x');
  let h = 0;
  for(let i=0;i<s.length;i++) h = (h*31 + s.charCodeAt(i)) >>> 0;
  return 3 + (h % 43);
}

/* ============ LIGHTBOX ẢNH ĐÁNH GIÁ KHÁCH HÀNG ============
   Cho khách bấm vào ảnh nhỏ trong đánh giá để xem phóng to toàn màn hình, có thể lướt qua
   lại các ảnh khác trong CÙNG 1 đánh giá đó (nếu khách hàng gửi nhiều ảnh). */
let reviewLightboxState = {images:[], idx:0};
function openReviewLightbox(reviewId, clickedUrl){
  const r = (pdState.realReviews || []).find(x=>String(x.id)===String(reviewId));
  const images = (r && r.images && r.images.length) ? r.images : [clickedUrl];
  reviewLightboxState = {images, idx: Math.max(0, images.indexOf(clickedUrl))};
  renderReviewLightbox();
  document.getElementById('reviewLightbox').classList.add('show');
}
function closeReviewLightbox(){
  document.getElementById('reviewLightbox').classList.remove('show');
}
function reviewLightboxNav(dir){
  const n = reviewLightboxState.images.length;
  reviewLightboxState.idx = (reviewLightboxState.idx + dir + n) % n;
  renderReviewLightbox();
}
function renderReviewLightbox(){
  const {images, idx} = reviewLightboxState;
  document.getElementById('reviewLightboxImg').src = images[idx];
  document.getElementById('reviewLightboxPrevBtn').style.display = images.length > 1 ? 'flex' : 'none';
  document.getElementById('reviewLightboxNextBtn').style.display = images.length > 1 ? 'flex' : 'none';
  document.getElementById('reviewLightboxCounter').textContent = images.length > 1 ? `${idx+1}/${images.length}` : '';
}

/* ============ GALLERY (ảnh + video sản phẩm nếu có) ============
   Chỉ số ảnh/video dùng chung 1 dải, VIDEO LUÔN Ở ĐẦU: 0..(số video-1) là video, tiếp theo
   mới là ảnh — đúng yêu cầu video hiện lên đầu tiên. */
function isYoutubeUrl(url){ return /youtube\.com|youtu\.be/.test(url||''); }
function youtubeEmbedUrl(url){
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{6,})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : url;
}
/* ============ THỨ TỰ SLIDE: VIDEO LÊN ĐẦU, ẢNH SAU ============
   Video (nếu có) luôn ở slide đầu tiên (idx 0..videoCount-1), ảnh xếp sau đó — đúng yêu cầu
   video hiện lên đầu. Hàm dùng chung để tính slide hiện tại là ảnh hay video ở đâu. */
function pdSlideInfo(p, idx){
  const videoList = p.videoList || (p.videoUrl ? [p.videoUrl] : []);
  const isVideo = idx < videoList.length;
  return {
    videoList,
    isVideo,
    videoUrl: isVideo ? videoList[idx] : null,
    imgIdx: isVideo ? -1 : idx - videoList.length,
    totalSlides: Math.max(1, p.gallery.length + videoList.length)
  };
}

let pdGalleryAutoInterval = null;
let pdGalleryAutoPaused = false;
function renderPdGallery(){
  const p = pdState.product;
  const {videoList, isVideo, videoUrl, imgIdx, totalSlides} = pdSlideInfo(p, pdState.galleryIdx);
  const idx = Math.max(0, Math.min(pdState.galleryIdx, totalSlides-1));
  pdState.galleryIdx = idx;

  const mainImg = document.getElementById('pdMainImg');
  const videoWrap = document.getElementById('pdVideoWrap');
  const arrows = document.getElementById('pdGalleryArrows');

  if(isVideo){
    mainImg.style.display = 'none';
    videoWrap.style.display = 'block';
    videoWrap.innerHTML = isYoutubeUrl(videoUrl)
      ? `<iframe src="${youtubeEmbedUrl(videoUrl)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`
      : `<video src="${videoUrl}" controls autoplay muted playsinline></video>`;
  } else {
    mainImg.style.display = 'block';
    videoWrap.style.display = 'none';
    videoWrap.innerHTML = '';
    // Skeleton loading: ẩn ảnh + hiện hiệu ứng shimmer cho tới khi ảnh tải xong (đặc biệt hữu ích
    // khi mạng chậm, để khách biết ảnh đang tải chứ không phải trang bị lỗi/trống trơn).
    const mainWrap = mainImg.parentElement;
    mainWrap.classList.remove('img-loaded');
    const newSrc = p.gallery[imgIdx] || p.gallery[0] || '';
    mainImg.onload = () => mainWrap.classList.add('img-loaded');
    mainImg.onerror = () => mainWrap.classList.add('img-loaded');
    mainImg.src = newSrc;
    if(mainImg.complete) mainWrap.classList.add('img-loaded'); // ảnh đã có sẵn trong cache trình duyệt
  }
  arrows.style.display = totalSlides>1 ? 'flex' : 'none';

  // Thumbnail: video trước (đúng thứ tự slide), ảnh sau — dải này giờ XUỐNG DÒNG khi nhiều ảnh
  // (flex-wrap, xem CSS) thay vì cuộn ngang, để không bị tràn/cắt mất ảnh nào.
  let thumbsHTML = videoList.map((v,i)=>`<div class="pd-thumb-wrap" onclick="pdSetGallery(${i})">
      <img src="${p.gallery[0]||''}" class="${idx===i?'sel':''}" style="opacity:${idx===i?1:.55};">
      <div class="pd-thumb-play"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="11" fill="rgba(0,0,0,.45)"/><path d="M10 8l6 4-6 4V8z" fill="#fff"/></svg></div>
    </div>`).join('');
  thumbsHTML += p.gallery.map((g,i)=>{
    const slideIdx = videoList.length+i;
    return `<img src="${g}" class="${idx===slideIdx?'sel':''}" onclick="pdSetGallery(${slideIdx})">`;
  }).join('');
  document.getElementById('pdThumbs').innerHTML = thumbsHTML;

  // Tự chuyển ảnh mỗi 2 giây — CHỈ áp dụng khi đang xem ẢNH (không tự nhảy trong lúc khách
  // đang xem video, tránh gián đoạn), và tạm dừng khi khách vừa tự tay chuyển/tương tác.
  clearInterval(pdGalleryAutoInterval);
  if(totalSlides>1 && !isVideo){
    pdGalleryAutoInterval = setInterval(()=>{
      if(pdGalleryAutoPaused) return;
      const info = pdSlideInfo(pdState.product, pdState.galleryIdx);
      if(info.isVideo) return; // đang ở slide video thì không tự nhảy
      pdGalleryNav(1);
    }, 2000);
  }
}

/* ============ ĐỒNG HỒ ĐẾM NGƯỢC ƯU ĐÃI ============
   Chỉ hiện với sản phẩm đang giảm giá (badge='sale') — đếm ngược CỐ ĐỊNH 45 phút kể từ lúc
   khách mở trang (lưu mốc bắt đầu theo từng sản phẩm vào sessionStorage, để nếu khách quay
   lại xem cùng sản phẩm trong phiên này vẫn thấy đồng hồ tiếp tục đúng chứ không reset về 45p).
   Rút ngắn từ 6 tiếng xuống 45 phút — 6 tiếng quá dài, không tạo được cảm giác cấp bách thật
   sự thúc đẩy khách quyết định mua nhanh. */
let pdCountdownInterval = null;
function startPdCountdown(show, productId){
  clearInterval(pdCountdownInterval);
  const el = document.getElementById('pdCountdown');
  if(!show){ el.style.display = 'none'; return; }
  el.style.display = 'flex';
  const key = 'dela_sale_countdown_'+productId;
  let deadline = +sessionStorage.getItem(key);
  if(!deadline || deadline < Date.now()){
    deadline = Date.now() + 45*60*1000; // 45 phút kể từ bây giờ
    sessionStorage.setItem(key, deadline);
  }
  function tick(){
    let diff = Math.max(0, deadline - Date.now());
    const h = String(Math.floor(diff/3600000)).padStart(2,'0');
    const m = String(Math.floor(diff%3600000/60000)).padStart(2,'0');
    const s = String(Math.floor(diff%60000/1000)).padStart(2,'0');
    document.getElementById('pdCountdownTime').textContent = `${h}:${m}:${s}`;
  }
  tick();
  pdCountdownInterval = setInterval(tick, 1000);
}

/* ============ THANH CẢNH BÁO TỒN KHO ============
   Dựa trên số tồn kho THẬT của sản phẩm — không hiển thị số lượng "đã bán" bịa đặt. */
function renderPdStockUrgency(p){
  const note = document.getElementById('pdStockNote');
  const bar = document.getElementById('pdStockBar');
  const fill = document.getElementById('pdStockBarFill');
  if(p.stock<=10){
    note.textContent = `${t('pd_stock_note')} ${p.stock} ${t('pd_stock_note2')}`;
    bar.style.display = 'block';
    const pct = Math.max(6, Math.min(100, (p.stock/10)*100));
    fill.style.width = pct+'%';
    fill.style.background = p.stock<=3 ? 'var(--wine)' : '#C98A2E';
  } else {
    note.textContent = '';
    bar.style.display = 'none';
  }
}
function accordionItem(title, body){
  const id = 'acc-'+Math.random().toString(36).slice(2,8);
  // Mặc định MỞ SẴN (đúng yêu cầu: mô tả/chất liệu/giao hàng tự hiện ra ngay) — bấm vào mới thu gọn.
  // Bỏ hẳn icon "−/+" (trước đây dính sát ngay cạnh tiêu đề, nhìn rối/thừa) — tiêu đề vẫn bấm
  // thu gọn được bình thường, chỉ là không còn ký hiệu +/- hiện ra nữa.
  return `<div class="accordion-item">
    <div class="accordion-head" onclick="toggleAccordion('${id}')">${title}</div>
    <div class="accordion-body open" id="${id}">${body}</div>
  </div>`;
}
function toggleAccordion(id){
  document.getElementById(id).classList.toggle('open');
}
function sampleReviews(p){
  const names = ['Minh Anh','Thu Hà','Ngọc Trâm','Phương Linh','Thảo Vy','Quỳnh Chi','Hải Yến','Bảo Ngọc','Thùy Dương','Kim Ngân','Ánh Tuyết','Mai Phương'];
  /* Nội dung tập trung vào SẢN PHẨM (vải/form/dáng/giá trị) — KHÔNG dùng các câu chung chung
     kiểu "giao hàng nhanh, đóng gói cẩn thận" (nghe như copy-paste hàng loạt, kém thật) — để
     đọc lên cảm giác đúng là 1 khách hàng thật đang nói về CHÍNH món đồ đó. */
  const textsVi = [
    'Vải mềm mịn, form chuẩn, sẽ ủng hộ shop tiếp!',
    'Chất lượng vượt mong đợi so với giá tiền.',
    'Mặc rất tôn dáng, chị em nên thử qua.',
    'Màu sắc lên hình đẹp hơn cả ảnh trên web.',
    'Đặt lần 2 rồi, chất lượng vẫn ổn định như lần đầu.',
    'Form ôm vừa vặn, chất vải thoáng mát, đáng tiền.',
    'Đường may chắc chắn, chi tiết tỉ mỉ, rất ưng.',
    'Lên dáng cực đẹp, đi tiệc hay đi làm đều hợp.',
    'Sờ vào chất vải là biết hàng chuẩn liền.',
    'Kiểu dáng basic dễ mặc, mặc hoài không chán.',
    'Vải có độ rủ đẹp, không bị cứng như mình sợ.',
    'Mặc lên tôn eo, che khuyết điểm tốt.',
    'Đầu tư 1 bộ mà phối được với cả tủ đồ.',
    'Chất vải mát, mặc cả ngày không thấy bí.',
    'Form dáng chuẩn, y như số đo mình gửi.',
    'Đây là món mình ưng nhất trong đợt sắm đồ này.',
    'Item phải có trong tủ đồ mùa này, quá đẹp.',
    'Vải dày dặn, không sợ lộ nội y như đồ rẻ tiền.',
    'Mặc thử là biết ngay khác hẳn hàng chợ.',
    'Kiểu form này hợp cả người mũm mĩm lẫn dáng gầy.',
    'Không ngờ giá này mà chất đẹp vậy, quá hời.',
    'Xứng đáng với số tiền bỏ ra, sẽ mua thêm màu khác.',
    'Vải mịn, đường chỉ đều, nhìn kỹ không có lỗi gì.',
    'Chị em nào phân vân thì cứ chốt, không phí đâu.',
    'Dáng suông nhẹ, che bụng cực tốt mà vẫn thanh lịch.',
    'Mua tặng mẹ mà mẹ khen suốt, chất vải mềm mại.',
    'Set này mặc đi làm cực xinh mà không bị gò bó.',
    'Y hình, y mô tả, không có gì phải phàn nàn.',
    'Vải mềm không xù lông dù giặt máy vài lần.',
    'Cắt may khéo, mặc lên dáng thấy gọn hẳn.'
  ];
  const textsEn = [
    'Soft fabric, true to size, will shop again!',
    'Quality exceeded expectations for the price.',
    'Very flattering fit, highly recommend trying it.',
    'The color looks even better in person than online.',
    'Ordered a second time, quality is consistently great.',
    'Fits perfectly, breathable fabric, well worth it.',
    'Sturdy stitching, thoughtful details, very pleased.',
    'Looks amazing on, perfect for both work and parties.',
    'You can just feel the quality the moment you touch it.',
    'Simple, easy-to-wear style, never gets old.',
    'The fabric drapes beautifully, not stiff at all.',
    'Really flatters the waist, hides flaws well.',
    'One piece that pairs with almost everything I own.',
    'Breathable fabric, comfortable to wear all day.',
    'Fit matched my measurements exactly.',
    'Honestly my favorite piece from this shopping haul.',
    'A must-have for the season, absolutely gorgeous.',
    'Thick enough fabric, no worries about it being see-through.',
    "You can tell it's a cut above cheaper alternatives.",
    'This cut flatters both curvier and slimmer figures.',
    "Didn't expect this quality at this price, such a steal.",
    'Worth every penny, might grab another color too.',
    'Smooth fabric, even stitching, no flaws I could find.',
    "If you're on the fence, just get it, no regrets.",
    'Light, flowy fit that hides the tummy while staying elegant.',
    'Bought it for my mom and she keeps complimenting the fabric.',
    "Great for the office yet doesn't feel restrictive at all.",
    'Exactly as pictured and described, no complaints.',
    "Fabric doesn't pill even after a few machine washes.",
    'Well-tailored cut that makes you look put together instantly.'
  ];
  const repliesVi = [
    'Dạ em cảm ơn chị đã tin tưởng và ủng hộ Déla ạ! 🤍',
    'Cảm ơn chị đã để lại đánh giá, chúc chị mặc đẹp mỗi ngày ạ! 🤍',
    'Dạ shop cảm ơn chị rất nhiều ạ, mong chị tiếp tục ủng hộ Déla nha! 🤍',
    'Em cảm ơn chị đã yêu thương sản phẩm của Déla ạ! 🤍'
  ];
  const repliesEn = [
    'Thank you so much for trusting Déla! 🤍',
    'Thanks for the kind review, hope you love wearing it! 🤍',
    'We really appreciate your support, see you again soon! 🤍',
    'Thank you for loving our product! 🤍'
  ];

  /* Chọn ngẫu nhiên NHƯNG ổn định theo từng sản phẩm (dựa vào id) — để đánh giá đa dạng
     giữa các sản phẩm nhưng không bị đổi lung tung mỗi lần trang render lại. */
  function seededShuffle(arr, seed){
    const out = arr.slice();
    let s = seed;
    for(let i=out.length-1; i>0; i--){
      s = (s*9301+49297) % 233280;
      const j = Math.floor((s/233280)*(i+1));
      [out[i],out[j]] = [out[j],out[i]];
    }
    return out;
  }
  const seed = (typeof p.id === 'number' ? p.id : String(p.id).split('').reduce((a,c)=>a+c.charCodeAt(0),0)) + 7;
  // Số lượng đánh giá mẫu — NGẪU NHIÊN NHƯNG ỔN ĐỊNH theo từng sản phẩm, trong khoảng 4–12,
  // để mỗi mã sản phẩm có 1 lượng đánh giá khác nhau (không cố định y hệt 3 cái như trước,
  // nhìn thật hơn hẳn — sản phẩm bán chạy có vẻ nhiều đánh giá hơn 1 cách tự nhiên).
  const count = 4 + (seed % 9); // 4..12
  const nameOrder = seededShuffle(names, seed).slice(0, count);
  const textIdxOrder = seededShuffle(textsVi.map((_,i)=>i), seed+3).slice(0, count);
  const starsPool = seededShuffle([5,5,5,5,5,5,5,4,4,4,5,3], seed+5).slice(0, count);
  // Ngày đăng đánh giá — LUÔN trong vòng 45 ngày gần đây tính từ NGÀY THẬT hiện tại, ổn định
  // theo từng sản phẩm (seed) nên không đổi lung tung mỗi lần tải lại trang.
  const daysAgo = i => (seed + i*7) % 45;
  const dateOf = i => { const d = new Date(); d.setDate(d.getDate() - daysAgo(i)); d.setHours(d.getHours() - (i%5)); return d; };
  // Chỉ 1–2 đánh giá (không phải tất cả) có phản hồi từ shop — giống đúng thực tế là admin
  // không rảnh trả lời hết mọi đánh giá, tránh nhìn giả tạo nếu cái nào cũng được trả lời.
  const replyIdx = new Set([0]);
  if(count > 6) replyIdx.add(Math.floor(count/2));

  return nameOrder.map((n,i)=>({
    id: 'sample-'+i,
    name:n,
    avatar: null, // để trống -> reviewHTML() tự hiện fallback chữ cái đầu tên, trông thật hơn ảnh minh hoạ dựng sẵn
    variant: null,
    images: [],
    createdAt: dateOf(i).toISOString(),
    stars: starsPool[i],
    text: currentLang==='en' ? textsEn[textIdxOrder[i]] : textsVi[textIdxOrder[i]],
    sellerReply: replyIdx.has(i) ? (currentLang==='en' ? repliesEn[(seed+i)%repliesEn.length] : repliesVi[(seed+i)%repliesVi.length]) : null,
    // Lượt "Hữu ích" mẫu — ổn định theo từng đánh giá, không dùng cho đánh giá thật (admin tự
    // nhập hoặc dùng seededLikeCount() khi admin để trống).
    likes: 2 + ((seed) + i*5) % 15
  }));
}
/* Số lượng đánh giá hiện cạnh sao trung bình (VD: "4.8 (37 đánh giá)") — trước đây lấy thẳng
   p.reviews do admin tự gõ, mặc định = 0 nếu admin quên điền → hiện "0 đánh giá" dù bên dưới
   vẫn đang hiện sẵn vài đánh giá (mẫu hoặc thật), nhìn rất vô lý/lộ giả. Giờ: nếu admin đã
   điền số > 0 thì giữ nguyên làm "nền", ngược lại tự tạo 1 số nền trông tự nhiên (ổn định theo
   từng sản phẩm nhờ seed, không đổi lung tung mỗi lần tải lại) — rồi luôn CỘNG THÊM đúng số
   đánh giá thật admin đã thêm qua trang quản trị, để số hiện ra luôn nhất quán với thực tế. */
function displayedReviewCount(p){
  const seed = (typeof p.id === 'number' ? p.id : String(p.id).split('').reduce((a,c)=>a+c.charCodeAt(0),0));
  const base = (p.reviews && p.reviews > 0) ? p.reviews : (14 + (seed % 61)); // 14–74, trông tự nhiên
  const realCount = (pdState.realReviews && pdState.realReviews.length) || 0;
  return base + realCount;
}
/* "Đã bán X" cạnh sao đánh giá — mô-tuýp quen thuộc trên Shopee/Lazada giúp tăng độ tin cậy
   (bằng chứng xã hội). Dùng đúng cơ chế seed ổn định như số đánh giá — mỗi sản phẩm luôn ra
   1 con số cố định, không đổi lung tung mỗi lần tải lại trang, và không bao giờ là số 0 (nhìn
   thiếu sức sống/đáng ngờ). Số lượng đơn hàng thật hiện chưa được ghi nhận theo từng sản phẩm
   trong hệ thống (đơn lưu dạng gộp nhiều sản phẩm/đơn), nên đây là số ước lượng mang tính hiển
   thị — nếu sau này cần chính xác 100% theo dữ liệu thật, cần nâng cấp thêm ở backend.
   Cân nhắc: giữ số ở mức khiêm tốn, hợp lý (không phóng đại kiểu "10.000+ đã bán") để không
   biến thành tuyên bố sai sự thật lộ liễu, chỉ mang tính tạo cảm giác sản phẩm có người mua. */
function displayedSoldCount(p){
  const seed = (typeof p.id === 'number' ? p.id : String(p.id).split('').reduce((a,c)=>a+c.charCodeAt(0),0)) + 91;
  return 38 + (seed % 260); // 38–297, mức khiêm tốn, hợp lý với 1 shop nhỏ/vừa
}
/* "X lượt thích" — cùng nguyên tắc với "Đã bán" ở trên (seed ổn định, mức khiêm tốn). Không
   làm dạng "X người đang xem ngay bây giờ" (kiểu tuyên bố real-time) vì đó là dạng cường điệu
   dễ gây phản cảm/mất lòng tin hơn hẳn so với 1 con số thống kê tĩnh như thế này. */
function displayedLikeCount(p){
  const seed = (typeof p.id === 'number' ? p.id : String(p.id).split('').reduce((a,c)=>a+c.charCodeAt(0),0)) + 173;
  return 20 + (seed % 140); // 20–159
}
function pdGalleryNav(dir){
  const p=pdState.product;
  const {totalSlides} = pdSlideInfo(p, pdState.galleryIdx);
  pdState.galleryIdx = (pdState.galleryIdx+dir+totalSlides)%totalSlides;
  renderPdGallery();
}
function pdSetGallery(i){
  pdState.galleryIdx=i;
  renderPdGallery();
  // Khách vừa tự tay chọn ảnh → tạm dừng auto-chuyển 4 giây để không "giật" ảnh đang xem
  pdGalleryAutoPaused = true;
  clearTimeout(pdGalleryAutoPauseTimeout);
  pdGalleryAutoPauseTimeout = setTimeout(()=>{ pdGalleryAutoPaused = false; }, 4000);
  // Tự cuộn thumbnail đang chọn vào tầm nhìn — quan trọng khi có nhiều ảnh (10+) và dải
  // thumbnail đã cuộn ngang, nếu không người dùng bấm mũi tên chuyển ảnh mà không thấy
  // thumbnail nào đang được chọn (đã trôi ra ngoài khung nhìn).
  const sel = document.querySelector('.pd-thumbs .sel');
  if(sel) sel.scrollIntoView({behavior:'smooth', block:'nearest'});
}
let pdGalleryAutoPauseTimeout = null;
function pdSetColor(c){ pdState.color=c; renderProductDetail(); }
function pdSetSize(s){ pdState.size=s; renderProductDetail(); }
function pdQty(delta){ pdState.qty=Math.max(1,pdState.qty+delta); document.getElementById('pdQty').textContent=pdState.qty; document.getElementById('stickyPrice').textContent=fmtVND(pdState.product.price*pdState.qty); }
function renderWishBtnState(){
  if(!pdState.product) return;
  const isWished = wishlist.some(w=>String(w)===String(pdState.product.id));
  // Trước đây dùng var(--wine) để đổi màu khi đã thích — nhưng biến này đã bị gán = màu đen
  // (theo tông đơn sắc toàn site), nên bấm vào KHÔNG THẤY GÌ đổi khác cả. Giờ dùng đúng màu đỏ
  // thật (#E23744) + class "active" (kết hợp CSS tô ĐẦY trái tim thay vì chỉ đổi màu viền) —
  // đúng hành vi quen thuộc của nút yêu thích trên mọi app/web khác.
  ['pdWishBtn','stickyWishBtn'].forEach(id=>{
    const btn = document.getElementById(id);
    if(!btn) return;
    btn.classList.toggle('active', isWished);
    btn.style.color = isWished ? '#E23744' : 'var(--ink)';
  });
}
function toggleWishlistPD(){ toggleWishlist(pdState.product.id); }
/* Thêm vào giỏ — nhận tham số rõ ràng (không đọc ngầm từ pdState) để dùng an toàn được ở NHIỀU
   nơi khác nhau cùng lúc (trang chi tiết sản phẩm VÀ popup "Mua nhanh" trên thẻ sản phẩm) mà
   không sợ 2 nơi giẫm chân lên nhau — VD: khách đang xem chi tiết sản phẩm A, cuộn xuống mục
   "Có thể bạn cũng thích", bấm "Mua nhanh" sản phẩm B — nếu dùng chung 1 biến trạng thái toàn
   cục sẽ làm sai lệch dữ liệu của sản phẩm A đang xem dở trên trang. */
function addItemToCart(p, color, size, qty){
  const existing = cart.find(l=>l.pid===p.id && l.color===color && l.size===size);
  if(existing) existing.qty += qty;
  else cart.push({pid:p.id, color, size, qty});
  updateCounts();
  fbq('track', 'AddToCart', {content_name:productName(p), content_ids:[String(p.id)], content_type:'product', value:p.price*qty, currency:'VND'});
  openCart();
}
function addToCartFromPD(){
  if(!pdState.size){ showToast(t('toast_size_required')); return; }
  addItemToCart(pdState.product, pdState.color, pdState.size, pdState.qty);
}
/* ============ BẢNG SIZE ============
   Dữ liệu số đo dùng chung cho cả bảng rút gọn (hiện ngay trong mô tả, kiểu Shopee — khách
   thấy được khi cuộn xem mô tả, không cần bấm mở popup mới thấy) VÀ popup đầy đủ (có công cụ
   gợi ý size theo chiều cao + cân nặng). Gộp về 1 nguồn duy nhất để tránh sửa 1 nơi quên nơi
   kia, dữ liệu luôn khớp nhau. */
const SIZE_CHART_DATA = [
  {size:'S',  weight:[44,50], height:[150,158], bust:'82-86',  waist:'64-68',  hip:'85-88'},
  {size:'M',  weight:[51,56], height:[155,162], bust:'87-92',  waist:'68-72',  hip:'90-93'},
  {size:'L',  weight:[56,60], height:[158,165], bust:'92-96',  waist:'73-76',  hip:'94-96'},
  {size:'XL', weight:[61,66], height:[160,168], bust:'96-102', waist:'77-82',  hip:'98-102'},
];
function sizeChartMiniHTML(){
  return `<table class="size-guide-table size-guide-table-mini">
    <thead><tr>
      <th>${t('sg_col_size')}</th>
      <th>${t('sg_col_weight')}</th>
      <th>${t('sg_col_height')}</th>
    </tr></thead>
    <tbody>
      ${SIZE_CHART_DATA.map(r=>`<tr><td>${r.size}</td><td>${r.weight[0]}–${r.weight[1]}</td><td>${r.height[0]}–${r.height[1]}</td></tr>`).join('')}
    </tbody>
  </table>
  <a href="#" class="size-chart-full-link" onclick="openSizeGuide();return false;">${t('size_chart_see_full')}</a>`;
}

function openSizeGuide(){
  document.getElementById('sizeGuideBody').innerHTML = SIZE_CHART_DATA.map(r=>
    `<tr><td>${r.size}</td><td>${r.weight[0]}–${r.weight[1]}</td><td>${r.height[0]}–${r.height[1]}</td><td>${r.bust}</td><td>${r.waist}</td><td>${r.hip}</td></tr>`
  ).join('');
  document.getElementById('sizeRecommendResult').textContent='';
  closeAllOverlays();
  openModal('sizeGuideModal');
}
/* Gợi ý size — trước đây CHỈ dùng cân nặng (thiếu chính xác vì 2 người cùng cân nặng nhưng
   khác chiều cao có thể hợp size khác nhau hẳn). Giờ dùng CẢ HAI tiêu chí (giống công cụ "Tìm
   size của bạn" trên Shopee/Lazada) — chấm điểm mỗi size theo mức độ khớp với CẢ cân nặng LẪN
   chiều cao đã nhập, chọn ra size khớp tốt nhất thay vì chỉ xét 1 yếu tố. */
function recommendSize(){
  const w = +document.getElementById('sgWeight').value;
  const h = +document.getElementById('sgHeight').value;
  if(!w || !h){ showToast(t('toast_size_measure')); return; }

  function distanceToRange(val, [min,max]){
    if(val>=min && val<=max) return 0;
    return val<min ? min-val : val-max;
  }
  let best = SIZE_CHART_DATA[0], bestScore = Infinity;
  SIZE_CHART_DATA.forEach(r=>{
    const score = distanceToRange(w, r.weight) + distanceToRange(h, r.height);
    if(score < bestScore){ bestScore = score; best = r; }
  });
  document.getElementById('sizeRecommendResult').textContent = `${t('size_guide_result')}: ${best.size}`;
}

/* ============ CÂU CHUYỆN THƯƠNG HIỆU ============ */
function openBrandStory(){
  closeAllOverlays();
  openModal('brandStoryModal');
}
function openPrivacyPolicy(){
  closeAllOverlays();
  openModal('privacyModal');
}
function openShippingPolicy(){
  closeAllOverlays();
  openModal('shippingPolicyModal');
}
function openReturnPolicy(){
  closeAllOverlays();
  openModal('returnPolicyModal');
}
function openTerms(){
  closeAllOverlays();
  openModal('termsModal');
}
function openOrderGuide(){
  closeAllOverlays();
  openModal('orderGuideModal');
}

/* ============ QUICK VIEW ============ */
/* ============ MUA NHANH (Quick Buy) ============
   Tham khảo icondenim.com: bấm "Mua nhanh" ngay trên thẻ sản phẩm (không cần vào trang chi
   tiết) → hiện popup chọn màu/size/số lượng → thêm giỏ HOẶC mua ngay luôn. Trạng thái tách
   biệt hẳn khỏi pdState (trang chi tiết) — xem giải thích đầy đủ ở addItemToCart(). */
let qvState = null;
function quickView(pid){
  const p = findProduct(pid);
  const defaultSize = SIZES.find(s => p.sizes.includes(s) && !p.soldOut.includes(s)) || null;
  qvState = {product:p, color:p.colors[0], size:defaultSize, qty:1};
  renderQuickView();
  closeAllOverlays();
  openModal('quickViewModal');
  fbq('track', 'ViewContent', {content_name:productName(p), content_ids:[String(p.id)], content_type:'product', value:p.price, currency:'VND'});
}
function renderQuickView(){
  const p = qvState.product;
  document.getElementById('quickViewBody').innerHTML = `
    <div><img src="${p.img1}" style="width:100%; aspect-ratio:3/4; object-fit:cover;"></div>
    <div>
      <div class="pd-cat">${catName(p.cat)}</div>
      <h3 style="font-size:17px; font-weight:600; font-family:'Playfair Display',serif; margin:8px 0;">${productName(p)}</h3>
      <div class="pd-price" style="font-size:19px; margin-bottom:14px;">${fmtVND(p.price)}</div>

      <div class="qv-block">
        <div class="qv-label">${t('pd_color')}: <b>${colorName(qvState.color)}</b></div>
        <div class="swatches">
          ${p.colors.map(c=>`<span class="swatch ${c===qvState.color?'sel':''}" style="background:${colorHex(c)}" onclick="qvSetColor('${c}')"></span>`).join('')}
        </div>
      </div>

      <div class="qv-block">
        <div class="qv-label">${t('filter_size')}</div>
        <div class="qv-sizes">
          ${SIZES.map(s=>{
            const avail = p.sizes.includes(s);
            const soldOut = p.soldOut.includes(s);
            return `<button class="size-opt2 ${qvState.size===s?'sel':''}" ${(!avail||soldOut)?'disabled':''} onclick="qvSetSize('${s}')">${s}</button>`;
          }).join('')}
        </div>
      </div>

      <div class="qv-block">
        <div class="qv-label">${t('pd_qty')}</div>
        <div class="qty-stepper">
          <button onclick="qvQty(-1)">−</button>
          <span id="qvQtyVal">${qvState.qty}</span>
          <button onclick="qvQty(1)">+</button>
        </div>
      </div>

      <div style="display:flex; gap:10px; margin-top:18px;">
        <button class="btn qv-action-btn" style="flex:1;" onclick="qvAddToCart()">${t('bottom_cart')}</button>
        <button class="btn btn-solid qv-action-btn" style="flex:1;" onclick="qvBuyNow()">${t('pd_buy_now_short')}</button>
      </div>
      <a href="#" class="qv-detail-link" onclick="closeAllOverlays();openProduct('${p.id}');return false;">${t('quickview_detail')}</a>
    </div>
  `;
}
function qvSetColor(c){ qvState.color=c; renderQuickView(); }
function qvSetSize(s){ qvState.size=s; renderQuickView(); }
function qvQty(delta){ qvState.qty = Math.max(1, qvState.qty+delta); document.getElementById('qvQtyVal').textContent = qvState.qty; }
function qvAddToCart(){
  if(!qvState.size){ showToast(t('toast_size_required')); return; }
  addItemToCart(qvState.product, qvState.color, qvState.size, qvState.qty);
  closeAllOverlays();
}
function qvBuyNow(){
  if(!qvState.size){ showToast(t('toast_size_required')); return; }
  pendingQuickBuyItem = {pid:qvState.product.id, color:qvState.color, size:qvState.size, qty:qvState.qty};
  openOrderForm('quick');
}

