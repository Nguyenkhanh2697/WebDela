/* Nhân đôi nội dung thanh tiện ích để chạy chữ liền mạch không bị giật/đứt quãng */
/* Tự động chạy luân phiên các thông điệp khuyến mãi ở thanh trên cùng.
   LỖI ĐÃ SỬA: trước đây hàm này không lưu lại đồng hồ đếm giờ (interval), nên nếu
   lỡ bị gọi lần thứ 2 (VD: do thao tác nào đó kích hoạt init() lại) sẽ tạo ra 2 vòng lặp
   chạy song song, làm 2 dòng chữ cùng "active" một lúc → chữ đè lên nhau sau một hồi. */
let announceInterval = null;
/* Thanh thông báo trên cùng: chữ chạy ngang liên tục (marquee) để khách đọc được hết các thông điệp,
   thay vì tự chuyển câu mỗi 4.5 giây. Nhóm chữ được nhân đôi để vòng chạy liền mạch. */
function initAnnounceRotator(){
  clearInterval(announceInterval);
  const track = document.getElementById('announceTrack');
  if(!track || track.dataset.marquee) return;
  const slides = [...track.querySelectorAll('.announce-slide')];
  if(slides.length < 2) return; // 1 câu duy nhất → đứng yên, không chạy chữ
  track.dataset.marquee = '1';
  const group = document.createElement('div'); group.className = 'announce-group';
  slides.forEach(s => { s.classList.add('active'); group.appendChild(s); });
  const clone = group.cloneNode(true); clone.setAttribute('aria-hidden','true');
  track.innerHTML = ''; track.appendChild(group); track.appendChild(clone);
  track.classList.add('is-marquee');
  const setSpeed = () => { track.style.animationDuration = Math.max(20, group.scrollWidth / 45) + 's'; }; // ~45px/giây
  requestAnimationFrame(setSpeed); addEventListener('resize', setSpeed);
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(setSpeed);
}

/* Tương tự: chặn nhân bản nhiều lần nếu hàm lỡ bị gọi lại */
function initTrustbarMarquee(){
  const marquee = document.getElementById('trustbarMarquee');
  const track = document.getElementById('trustbarTrack');
  if(!marquee || !track) return;
  if(marquee.dataset.cloned === '1') return;
  const clone = track.cloneNode(true);
  clone.removeAttribute('id');
  clone.setAttribute('aria-hidden', 'true');
  marquee.appendChild(clone);
  marquee.dataset.cloned = '1';
}

/* ============ HERO CAROUSEL (banner tự chạy, mũi tên, chấm điều hướng) ============ */
let heroIdx = 0;
let heroInterval = null;
function renderHeroDots(){
  const slides = document.querySelectorAll('#heroSlides .hero-slide');
  document.getElementById('heroDots').innerHTML = Array.from(slides).map((_,i)=>
    `<button class="dot ${i===heroIdx?'active':''}" onclick="heroGoTo(${i})" aria-label="Slide ${i+1}"></button>`
  ).join('');
}
function heroGoTo(i){
  const slides = document.querySelectorAll('#heroSlides .hero-slide');
  if(!slides.length) return;
  slides[heroIdx].classList.remove('active');
  heroIdx = (i+slides.length) % slides.length;
  slides[heroIdx].classList.add('active');
  renderHeroDots();
}
function heroNav(dir){ heroGoTo(heroIdx+dir); resetHeroAutoplay(); }
function resetHeroAutoplay(){
  clearInterval(heroInterval);
  heroInterval = setInterval(()=>heroGoTo(heroIdx+1), 6000);
}
function initHeroCarousel(){
  const slides = document.querySelectorAll('#heroSlides .hero-slide');
  if(!slides.length) return;
  renderHeroDots();
  resetHeroAutoplay();
}

/* ============ POPUP ƯU ĐÃI (giao diện: css/promo-popup.css) ============
   Tự hiện tối đa 1 lần mỗi ngày (localStorage) — các lần vào sau trong ngày chỉ hiện tab nhỏ
   "Giảm 5%" ở cạnh trái để khách tự mở, tránh làm phiền. Chờ màn hình chờ (loader) đóng xong. */
let promoPopupShown = false;
const PROMO_KEY = 'dela_promo_at', PROMO_EVERY = 24*3600e3;
function openPromoPopup(){
  document.getElementById('promoPopupBg').classList.add('show');
  document.getElementById('promoPopup').classList.add('show');
  document.getElementById('promoTab').classList.remove('show');
  promoPopupShown = true;
  try{ localStorage.setItem(PROMO_KEY, String(Date.now())); }catch(e){}
}
function closePromoPopup(){
  document.getElementById('promoPopupBg').classList.remove('show');
  document.getElementById('promoPopup').classList.remove('show');
  document.getElementById('promoTab').classList.add('show');
}
document.addEventListener('keydown', e=>{ if(e.key==='Escape' && document.getElementById('promoPopup')?.classList.contains('show')) closePromoPopup(); });
function initPromoPopupTimer(){
  let last = 0;
  try{ last = Number(localStorage.getItem(PROMO_KEY)) || 0; }catch(e){}
  if(Date.now() - last < PROMO_EVERY){ document.getElementById('promoTab')?.classList.add('show'); return; }
  // Đợi loader đóng hẳn rồi thêm 2,5 giây cho khách kịp nhìn trang
  const tryOpen = ()=>{
    if(document.getElementById('dlLoader')) return setTimeout(tryOpen, 400);
    setTimeout(()=>{ if(!promoPopupShown) openPromoPopup(); }, 2500);
  };
  tryOpen();
}


/* ============ DẢI SẢN PHẨM TỰ ĐỘNG CUỘN NGANG ============
   Tự chạy sang phải, dừng lại vài giây khi khách chạm/kéo tay để không gây khó chịu,
   rồi tự chạy tiếp. Chủ yếu phục vụ trải nghiệm trên điện thoại. */
/* ============ DÂY CHUYỀN CUỘN NGANG LIÊN TỤC (dùng chung cho nhiều mục) ============
   Chạy liên tục bằng requestAnimationFrame (mượt hơn nhiều so với cách "nhảy" cũ),
   tự vòng lại từ đầu khi tới cuối — đúng kiểu "dây chuyền". Dừng khi khách chạm/kéo/lăn
   chuột, và có 2 nút mũi tên để tự bấm tới/lui khi muốn. */
const conveyorState = {};
function startConveyor(trackId, speed=0.5, centerIfFits=true){
  const track = document.getElementById(trackId);
  if(!track) return;
  if(conveyorState[trackId]) cancelAnimationFrame(conveyorState[trackId].rafId);

  /* ============ ÍT ẢNH THÌ CĂN GIỮA, KHÔNG DỒN VỀ BÊN TRÁI ============
     Nếu số ảnh/sản phẩm ít, chưa lấp đầy hết chiều ngang khung nhìn (không cần cuộn) thì
     căn giữa cho đẹp thay vì dồn hết về bên trái thừa khoảng trắng bên phải — đồng thời
     không cần chạy hiệu ứng auto-scroll vì chẳng có gì để cuộn cả.
     CHỈ áp dụng khi centerIfFits=true (mặc định — dùng cho dải ảnh trang trí như Instagram
     feed). Ảnh khách gửi trong đánh giá (reviewPhotos-*) gọi với centerIfFits=false vì đây
     là thư viện ảnh thật của khách, cần LUÔN bắt đầu từ trái giống mọi gallery ảnh khác,
     căn giữa sẽ trông lệch lạc khi đứng cạnh phần chữ đánh giá canh trái phía trên. */
  if(track.scrollWidth <= track.clientWidth + 1){
    track.style.justifyContent = centerIfFits ? 'center' : 'flex-start';
    return;
  }
  track.style.justifyContent = '';

  /* ============ NHÂN ĐÔI NỘI DUNG ĐỂ CUỘN LIỀN MẠCH, KHÔNG GIẬT ============
     Trước đây hết vòng lặp thì "nhảy" thẳng scrollLeft về 0 → mắt thường thấy giật cục.
     Giờ nhân bản (clone) y hệt toàn bộ item nối tiếp vào cuối track; khi cuộn vừa hết
     phần GỐC, ta lặng lẽ lùi vị trí lại đúng bằng độ rộng phần gốc — vì phần clone trông
     giống hệt phần gốc nên mắt thường không nhận ra chỗ "nối", cảm giác cuộn liên tục mãi. */
  const originalChildren = Array.from(track.children).filter(el=>!el.dataset.conveyorClone);
  if(!track.dataset.conveyorCloned && originalChildren.length){
    originalChildren.forEach(el=>{
      const clone = el.cloneNode(true);
      clone.dataset.conveyorClone = '1';
      clone.setAttribute('aria-hidden', 'true');
      clone.setAttribute('tabindex', '-1');
      track.appendChild(clone);
    });
    track.dataset.conveyorCloned = '1';
  }
  const gap = parseFloat(getComputedStyle(track).gap) || 0;
  let originalWidth = 0;
  originalChildren.forEach(el=>{ originalWidth += el.getBoundingClientRect().width + gap; });

  // Lưu vị trí thực dưới dạng số thập phân riêng (state.pos) thay vì đọc lại track.scrollLeft mỗi khung hình —
  // vì scrollLeft của trình duyệt chỉ lưu SỐ NGUYÊN (làm tròn), nên cộng dồn số lẻ như 0.4 mỗi frame
  // sẽ bị làm tròn về 0 mãi mãi và không bao giờ di chuyển được nếu không có accumulator riêng này.
  const state = {paused:false, resumeTimeout:null, speed, pos:0, originalWidth};
  conveyorState[trackId] = state;

  function pauseAWhile(){
    state.paused = true;
    clearTimeout(state.resumeTimeout);
    state.resumeTimeout = setTimeout(()=>{
      state.pos = state.originalWidth ? (track.scrollLeft % state.originalWidth) : track.scrollLeft;
      state.paused = false;
    }, 4000);
  }
  if(!track.dataset.conveyorBound){
    track.addEventListener('touchstart', pauseAWhile, {passive:true});
    track.addEventListener('mousedown', pauseAWhile);
    track.addEventListener('wheel', pauseAWhile, {passive:true});
    track.dataset.conveyorBound = '1';
  }

  function step(){
    if(!state.paused && track.children.length && state.originalWidth > 1){
      state.pos += state.speed;
      if(state.pos >= state.originalWidth) state.pos -= state.originalWidth; // dịch ngầm liền mạch nhờ có clone
      track.scrollLeft = Math.round(state.pos);
    }
    state.rafId = requestAnimationFrame(step);
  }
  step();
}
/* ============ CHUYỂN ẢNH THEO BƯỚC (nhảy mượt mỗi X giây) ============
   Khác với startConveyor (cuộn liên tục từng chút một), hàm này dùng cho mục "Sản phẩm nổi
   bật" — đứng yên rồi NHẢY MƯỢT sang đúng 1 sản phẩm tiếp theo sau mỗi khoảng thời gian cố
   định (mặc định 2 giây), giống cách trình chiếu ảnh tự động thay vì băng chuyền chạy liên tục. */
function startSteppedConveyor(trackId, stepMs=2000){
  const track = document.getElementById(trackId);
  if(!track) return;
  if(conveyorState[trackId]){
    cancelAnimationFrame(conveyorState[trackId].rafId);
    clearInterval(conveyorState[trackId].intervalId);
  }

  if(track.scrollWidth <= track.clientWidth + 1){
    track.style.justifyContent = 'center';
    return;
  }
  track.style.justifyContent = '';

  // Nhân đôi nội dung để cuộn liền mạch không giật khi quay vòng lại đầu (giống startConveyor)
  const originalChildren = Array.from(track.children).filter(el=>!el.dataset.conveyorClone);
  if(!track.dataset.conveyorCloned && originalChildren.length){
    originalChildren.forEach(el=>{
      const clone = el.cloneNode(true);
      clone.dataset.conveyorClone = '1';
      clone.setAttribute('aria-hidden', 'true');
      clone.setAttribute('tabindex', '-1');
      track.appendChild(clone);
    });
    track.dataset.conveyorCloned = '1';
  }
  const gap = parseFloat(getComputedStyle(track).gap) || 0;
  let originalWidth = 0;
  originalChildren.forEach(el=>{ originalWidth += el.getBoundingClientRect().width + gap; });
  const cardStep = (originalChildren[0]?.getBoundingClientRect().width || 240) + gap;

  const state = {paused:false, resumeTimeout:null, pos:0, originalWidth};
  conveyorState[trackId] = state;

  function pauseAWhile(){
    state.paused = true;
    clearTimeout(state.resumeTimeout);
    state.resumeTimeout = setTimeout(()=>{
      state.pos = state.originalWidth ? (track.scrollLeft % state.originalWidth) : track.scrollLeft;
      state.paused = false;
    }, 4000);
  }
  if(!track.dataset.conveyorBound){
    track.addEventListener('touchstart', pauseAWhile, {passive:true});
    track.addEventListener('mousedown', pauseAWhile);
    track.addEventListener('wheel', pauseAWhile, {passive:true});
    track.dataset.conveyorBound = '1';
  }

  state.intervalId = setInterval(()=>{
    if(state.paused || state.originalWidth <= 1) return;
    state.pos += cardStep;
    if(state.pos >= state.originalWidth) state.pos -= state.originalWidth; // dịch ngầm liền mạch nhờ có clone
    track.scrollTo({left: Math.round(state.pos), behavior:'smooth'});
  }, stepMs);
}

function conveyorNav(trackId, dir){
  const track = document.getElementById(trackId);
  if(!track) return;
  const state = conveyorState[trackId];
  if(state){
    state.paused = true;
    clearTimeout(state.resumeTimeout);
    state.resumeTimeout = setTimeout(()=>{ state.paused = false; }, 4000);
  }
  const cardWidth = (track.children[0]?.getBoundingClientRect().width || 240) + 14;
  const maxScroll = track.scrollWidth - track.clientWidth;
  let target = track.scrollLeft + dir*cardWidth;
  if(target < 0) target = maxScroll;
  if(target > maxScroll) target = 0;
  track.scrollTo({left: target, behavior:'smooth'});
  // đồng bộ vị trí thực để auto-scroll không giật — quy về trong khoảng [0, originalWidth) vì
  // vòng lặp auto-scroll chỉ tính trên phần nội dung GỐC (chưa tính phần clone nối liền mạch)
  if(state) state.pos = state.originalWidth ? (target % state.originalWidth) : target;
}

/* ============ MEGA MENU "NỮ" — sửa lỗi menu tự đóng khi chuột di chuyển xuống ============
   Trước đây dùng CSS :hover thuần, nhưng vì .megamenu định vị kiểu position:fixed nên có
   1 khoảng trống giữa chữ "Nữ" và bảng lựa chọn — chuột đi qua khoảng trống đó bị tính là
   "rời khỏi menu" nên tự đóng ngay. Giờ dùng JS với độ trễ nhỏ để bắc cầu qua khoảng trống. */
function initMegaMenuHover(){
  const navitem = document.querySelector('.navitem');
  const megamenu = document.querySelector('.megamenu');
  if(!navitem || !megamenu) return;
  let hideTimer = null;

  /* ============ SỬA LỖI MENU "TÁCH RỜI" KHỎI CHỮ "NỮ" ============
     Nguyên nhân gốc: .megamenu dùng position:fixed để trải rộng full màn hình ngay dưới
     header, nhưng nó đang nằm LỒNG BÊN TRONG nav.main — mà nav.main lại có thuộc tính CSS
     "transform" (dùng để canh giữa menu chính). Theo đúng quy tắc CSS, BẤT KỲ phần tử cha
     nào có transform sẽ vô tình trở thành "điểm neo" (containing block) cho mọi phần tử con
     dùng position:fixed bên trong nó — khiến .megamenu bị "kẹt" định vị theo kích thước nhỏ
     xíu của nav.main (chỉ rộng bằng mấy chữ NỮ/MỚI VỀ/...) thay vì theo toàn màn hình, tạo ra
     khung nhỏ nổi lơ lửng giữa trang, tách rời hẳn khỏi vị trí chữ "Nữ". Sửa bằng cách CHUYỂN
     .megamenu ra khỏi vùng ảnh hưởng đó — đưa thẳng thành con của <body>, để nó luôn định vị
     đúng theo toàn màn hình bất kể nav.main có transform hay không. */
  document.body.appendChild(megamenu);

  /* ============ CẦU NỐI VÔ HÌNH LẤP KHOẢNG TRỐNG ============
     Trước đây rê chuột từ nút "Nữ" xuống bảng menu phải đi qua 1 khoảng trống (không thuộc
     phần tử nào cả — do bảng menu định vị ngay dưới TOÀN BỘ header, còn nút "Nữ" nằm cao hơn
     đáy header vài chục px). Khoảng trống đó bị tính là "chuột đã rời khỏi menu", tự đóng lại
     trước khi chuột kịp tới nơi, không bấm chọn được. Bridge này tính lại đúng vị trí khoảng
     trống mỗi lần mở menu (để luôn đúng dù chiều cao header đổi theo thiết bị/màn hình), phủ
     lên đúng chỗ đó để chuột đi qua không bị tính là rời khỏi vùng menu. */
  let bridge = document.getElementById('megamenuBridge');
  if(!bridge){
    bridge = document.createElement('div');
    bridge.id = 'megamenuBridge';
    bridge.style.cssText = 'position:fixed; left:0; width:100%; z-index:69; display:none;';
    document.body.appendChild(bridge);
  }

  function positionBridge(){
    const navRect = navitem.getBoundingClientRect();
    const menuRect = megamenu.getBoundingClientRect();
    const gapHeight = Math.max(0, menuRect.top - navRect.bottom);
    bridge.style.top = navRect.bottom + 'px';
    bridge.style.height = gapHeight + 'px';
  }

  function show(){
    clearTimeout(hideTimer);
    // Header dùng position:sticky nên chiều cao thật thay đổi sau khi cuộn trang (thanh
    // thông báo + trustbar cuộn mất khỏi màn hình) — --header-h tính từ lúc tải trang sẽ SAI
    // (quá lớn) nếu không tính lại ngay trước khi mở menu, để lại khoảng trống phía trên menu.
    // Tính lại đúng NGAY LÚC NÀY (không tính liên tục theo từng khung hình cuộn để tránh
    // giật/lag — chỉ cần đúng tại đúng thời điểm mở menu là đủ).
    updateHeaderHeightVar();
    megamenu.classList.add('show'); // phải hiện menu TRƯỚC rồi mới đo được vị trí thật của nó
    positionBridge();
    bridge.style.display = 'block';
  }
  function scheduleHide(){
    clearTimeout(hideTimer);
    hideTimer = setTimeout(()=>{ megamenu.classList.remove('show'); bridge.style.display = 'none'; }, 250);
  }
  navitem.addEventListener('mouseenter', show);
  navitem.addEventListener('mouseleave', scheduleHide);
  megamenu.addEventListener('mouseenter', show);
  megamenu.addEventListener('mouseleave', scheduleHide);
  bridge.addEventListener('mouseenter', show);
  bridge.addEventListener('mouseleave', scheduleHide);
}

/* ============ NỘI DUNG TRANG CHỦ ADMIN CHỈNH SỬA ĐƯỢC ============
   Đọc từ bảng site_content (qua API), áp vào các phần tử tương ứng đã gắn sẵn id trong
   index.html. Với MỖI phần tử: nếu key đó CHƯA từng được admin lưu (không có trong dữ liệu
   trả về), giữ nguyên ảnh/chữ mặc định có sẵn trong HTML — không ép buộc admin phải điền
   đủ hết mọi mục ngay từ đầu. */
async function loadSiteContent(){
  const c = await API.getSiteContent();
  if(!c || !Object.keys(c).length) return; // chưa có gì được lưu — giữ nguyên mặc định

  const setImg = (id, key) => { if(c[key]){ const el=document.getElementById(id); if(el) el.src = c[key]; } };
  const setText = (id, key) => { if(c[key]){ const el=document.getElementById(id); if(el) el.textContent = c[key]; } };

  setImg('heroDesktopImg', 'hero_desktop_image');
  if(c.hero_mobile_image){ const s = document.getElementById('heroMobileSrc'); if(s) s.srcset = c.hero_mobile_image; }
  setText('heroEyebrow', 'hero_eyebrow');
  if(c.hero_title){ const el=document.getElementById('heroTitle'); if(el) el.innerHTML = dlSanitizeHTML(c.hero_title).replace(/\n/g,'<br>'); }
  if(c.hero_video && window.DelaFilm) DelaFilm.useVideo(c.hero_video); // video thật cho banner "fashion film"
  setText('heroLink1', 'hero_link1_text'); setText('heroLink2', 'hero_link2_text'); setText('heroLink3', 'hero_link3_text');

  setImg('split1Img', 'split1_image'); setText('split1Title', 'split1_title');
  setImg('split2Img', 'split2_image'); setText('split2Title', 'split2_title');

  setText('featuredTitle', 'featured_title');
  setText('catTilesTitle', 'cat_tiles_section_title');
  setImg('cat1Img', 'cat1_image'); setText('cat1Label', 'cat1_label');
  setImg('cat2Img', 'cat2_image'); setText('cat2Label', 'cat2_label');
  setImg('cat3Img', 'cat3_image'); setText('cat3Label', 'cat3_label');
  setImg('cat4Img', 'cat4_image'); setText('cat4Label', 'cat4_label');
  [5,6,7,8].forEach(n=>{ setImg('cat'+n+'Img', 'cat'+n+'_image'); setText('cat'+n+'Label', 'cat'+n+'_label'); });
  setText('festTitle', 'cat_tiles_section_title'); // tiêu đề khung "Mùa lễ hội"

  setText('picksTitle', 'picks_title');

  /* brandImg: dùng ảnh xưởng may cố định (Pexels #7147465), không lấy brand_image từ admin để tránh hiểu nhầm người mẫu là người sáng lập */ setText('brandTitle', 'brand_title'); setText('brandBody', 'brand_body');

  setText('ctaEyebrow', 'cta_eyebrow'); setText('ctaTitle', 'cta_title'); setText('ctaBody', 'cta_body');
  applyContactContent(c);
  applyAdminOverrides(c);
}
/* Trang quản trị → "Chữ & trang": t.vi.<key> / t.en.<key> ghi đè chữ trong js/i18n.js, page.<id> ghi đè
   nội dung các trang chính sách (HTML), set.* ghi đè phí ship / ưu đãi trong js/config.js.
   Giá trị rỗng = dùng mặc định. */
function applyAdminOverrides(c){
  let textChanged = false;
  Object.keys(c).forEach(k=>{
    const v = c[k];
    if(!v) return;
    const m = k.match(/^t\.(vi|en)\.(.+)$/);
    if(m && I18N[m[1]]){ I18N[m[1]][m[2]] = v; textChanged = true; return; }
    if(k.startsWith('page.')){ const el = document.getElementById(k.slice(5)); if(el) el.innerHTML = dlSanitizeHTML(v); }
  });
  const num = k => { const v = c['set.'+k]; return v !== undefined && v !== '' && !isNaN(+v) ? +v : null; };
  if(num('ship_fee') !== null) CONFIG.shippingFee = num('ship_fee');
  if(num('free_ship_qty') !== null) CONFIG.freeShipMinQty = num('free_ship_qty');
  if(num('discount_pct') !== null) CONFIG.discountPct = num('discount_pct');
  if(num('discount_qty') !== null) CONFIG.discountMinQty = num('discount_qty');
  fillPolicyShipFee();
  // Giỏ hàng & cách đặt hàng
  const root = document.documentElement;
  const cartOff = c['set.cart_enabled'] === '0';
  root.classList.toggle('cart-off', cartOff);
  if(c['set.order_mode'] === 'form' || c['set.order_mode'] === 'chat') CONFIG.orderMode = c['set.order_mode'];
  root.classList.toggle('order-chat', CONFIG.orderMode === 'chat');
  try{ localStorage.setItem('dela_flags', JSON.stringify({cartOff, orderMode: CONFIG.orderMode})); }catch(e){}
  if(textChanged) setLang(currentLang);
  else if(typeof renderHomeGrid === 'function' && c['set.order_mode']) renderHomeGrid(); // nút trên thẻ SP đổi theo cách đặt hàng
}
/* Số phí ship trong trang "Chính sách giao hàng" (span #shippingFeeVi / #shippingFeeEn) */
function fillPolicyShipFee(){
  ['shippingFeeVi','shippingFeeEn'].forEach(id=>{ const el = document.getElementById(id); if(el) el.textContent = fmtVND(CONFIG.shippingFee); });
}
/* Liên hệ & liên kết (Trang quản trị → "Liên hệ & liên kết"): ghi đè vào CONFIG để mọi chỗ dùng
   CONFIG.hotline / link Messenger (form, tin nhắn đặt hàng, trang sản phẩm) lấy giá trị mới,
   rồi cập nhật các link đã có sẵn trên trang (nút gọi tel:, link Fanpage, Zalo, thanh đen trên cùng). */
function applyContactContent(c){
  const oldHotline = CONFIG.hotline;
  if(c.contact_hotline) CONFIG.hotline = c.contact_hotline;
  if(c.contact_zalo) CONFIG.zalo = c.contact_zalo;
  if(c.contact_fanpage) CONFIG.fanpageUrl = c.contact_fanpage;
  if(c.contact_messenger) CONFIG.messengerChat = c.contact_messenger;
  if(c.contact_fb_chat) CONFIG.fbPageChat = c.contact_fb_chat;
  if(CONFIG.hotline !== oldHotline){
    document.querySelectorAll('a[href^="tel:"]').forEach(a=>{ a.href = 'tel:' + CONFIG.hotline; });
    initFooterLegalHotline();
  }
  if(CONFIG.fanpageUrl) document.querySelectorAll('a[data-link="fanpage"]').forEach(a=>{ a.href = CONFIG.fanpageUrl; });
  document.querySelectorAll('a[data-link="zalo"]').forEach(a=>{ a.href = 'https://zalo.me/' + (CONFIG.zalo || CONFIG.hotline); });
  if(c.announce_text){
    const ann = document.querySelector('#announceTrack .announce-slide');
    if(ann){ ann.textContent = c.announce_text; ann.removeAttribute('data-i18n'); } // giữ câu admin nhập khi đổi VI/EN
  }
}

/* ============ INIT ============
   Mỗi bước bọc try/catch RIÊNG BIỆT — để nếu 1 bước lỗi (ví dụ thiếu 1 phần tử HTML nào đó
   do lỡ chỉnh sửa/xoá nhầm), các bước còn lại (header, mega menu, hero carousel, footer...)
   VẪN chạy bình thường, không bị "sập dây chuyền" toàn trang chỉ vì 1 lỗi nhỏ ở giữa. */
function init(){
  const steps = [
    renderMegaMenu, renderHomeGrid, renderColorGrid, renderIgGrid, updateCounts,
    updateHeaderHeightVar, initTrustbarMarquee, initAnnounceRotator, initHeroCarousel,
    initPromoPopupTimer, initMegaMenuHover, initFooterAccordion, initFooterLegalHotline, fillPolicyShipFee
  ];
  steps.forEach(fn=>{
    try{ fn(); }
    catch(err){ console.error(`[Déla] Lỗi khi chạy ${fn.name}():`, err); }
  });
  // Tải nội dung trang chủ admin đã chỉnh (ảnh banner, danh mục, câu chuyện thương hiệu) —
  // tách riêng vì đây là bước BẤT ĐỒNG BỘ (gọi API), không đưa chung vào mảng steps ở trên.
  // Nếu API lỗi hoặc admin chưa từng lưu gì, trang vẫn hiện đúng ảnh/chữ mặc định có sẵn
  // trong HTML — không có gì bị vỡ hay trống trơn.
  loadSiteContent().catch(err=> console.error('[Déla] Lỗi khi tải nội dung trang chủ:', err));
  // Nếu tải trang THẲNG tại /cam-on hoặc /thank-you (không qua luồng đặt hàng thật trong phiên
  // này — ví dụ nền tảng quảng cáo Facebook/Google/TikTok ghé kiểm tra link, hoặc khách bấm
  // Back/refresh) thì vẫn hiện đúng màn "Cảm ơn" luôn, không hiện nhầm trang chủ.
  if(location.pathname === '/cam-on' || location.pathname === '/thank-you'){
    showThankYou(null);
  }
  window.addEventListener('scroll', ()=>{ document.getElementById('fabTop').classList.toggle('show', window.scrollY>500); });
  window.addEventListener('resize', updateHeaderHeightVar);
  window.addEventListener('resize', initFooterAccordion);
}

/* ============ FOOTER ACCORDION (+/−) ============
   Mobile hẹp (≤480px): mặc định THU GỌN từng mục — người dùng tự bấm mở, giống Versace.
   Tablet/desktop: luôn mở tĩnh đầy đủ, không bấm đóng được (đỡ phải bấm mở lại mỗi lần).
   Dùng JS thay vì thuần CSS vì thuộc tính "open" của <details> là tĩnh trong HTML, không thể
   giả lập trạng thái đóng/mở khác nhau theo màn hình chỉ bằng CSS. Chỉ áp dụng lại khi THỰC SỰ
   đổi qua lại giữa 2 chế độ — tránh tự đóng mục người dùng vừa bấm mở khi chỉ resize nhẹ. */
let footerAccordionIsMobile = null;
function initFooterAccordion(){
  const isMobile = window.innerWidth <= 480;
  if(isMobile === footerAccordionIsMobile) return;
  footerAccordionIsMobile = isMobile;
  document.querySelectorAll('.footer-accordion').forEach(d=>{
    if(isMobile) d.removeAttribute('open');
    else d.setAttribute('open','');
  });
}
/* Điền số hotline (CONFIG.hotline, xem js/config.js) vào khối "Liên hệ" ở footer — 1 nguồn
   duy nhất, đổi số ở config.js là khắp nơi dùng số này (kể cả footer) tự cập nhật theo. */
function initFooterLegalHotline(){
  const el = document.getElementById('footerLegalHotline');
  if(!el || !window.CONFIG || !CONFIG.hotline) return;
  el.href = `tel:${CONFIG.hotline}`;
  el.textContent = CONFIG.hotline;
  // Khối hotline nổi bật dưới phần giới thiệu ở footer — số hiển thị tách nhóm "0981 410 897" cho dễ đọc
  const big = document.getElementById('footerHotline'), num = document.getElementById('footerHotlineNum');
  if(big) big.href = `tel:${CONFIG.hotline}`;
  if(num) num.textContent = CONFIG.hotline.replace(/^(\d{4})(\d{3})(\d+)$/, '$1 $2 $3');
}
/* Tính đúng chiều cao header (announce bar + trustbar + header-row) và lưu vào biến CSS
   --header-h, để mega menu "Nữ" luôn bung ra ĐÚNG NGAY DƯỚI header, full màn hình —
   khắc phục lỗi mega menu bị vỡ/lệch do trước đây định vị theo kích thước nút "Nữ" nhỏ xíu. */
function updateHeaderHeightVar(){
  const header = document.querySelector('header.site');
  if(!header) return;
  const h = header.getBoundingClientRect().bottom;
  document.documentElement.style.setProperty('--header-h', h+'px');
}
function renderMegaMenu(){
  const megaCats = document.getElementById('megaCats');
  if(!megaCats) return;
  // Mục 01 = "Tất cả sản phẩm" (xem toàn bộ). Các Danh mục còn lại (Đầm, Áo, Quần...) dồn
  // xuống bắt đầu từ 02.
  megaCats.innerHTML = `
    <div class="mega-cat" onclick="openCollection('all')"><span class="idx">01</span> ${t('mega_all_link')}</div>
    ${CATS.map((c,i)=>`
      <div class="mega-cat" onclick="openCollection('${c.id}')"><span class="idx">${String(i+2).padStart(2,'0')}</span> ${catName(c.id)}</div>
    `).join('')}
  `;
  const mnavCats = document.getElementById('mnavCats');
  if(mnavCats){
    const ch = '<svg class="mnav-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M9 5l7 7-7 7"/></svg>';
    mnavCats.innerHTML = `
      <div class="mnav-cat" onclick="closeMobileNav(); openCollection('all')"><span>${t('mega_all_link')}</span>${ch}</div>
      ${CATS.map(c=>`
        <div class="mnav-cat" onclick="closeMobileNav(); openCollection('${c.id}')"><span>${catName(c.id)}</span>${ch}</div>
      `).join('')}
    `;
  }
}

/* ============ MENU ĐIỆN THOẠI (ngăn kéo mở bằng nút ☰) ============ */
function openMobileNav(){
  document.getElementById('mnavBg').classList.add('show');
  const d = document.getElementById('mnavDrawer');
  d.classList.add('show'); d.setAttribute('aria-hidden','false');
  document.documentElement.classList.add('mnav-open');   // khoá cuộn trang phía sau
}
function closeMobileNav(){
  document.getElementById('mnavBg').classList.remove('show');
  const d = document.getElementById('mnavDrawer');
  d.classList.remove('show'); d.setAttribute('aria-hidden','true');
  document.documentElement.classList.remove('mnav-open');
}

/* ============ VIEW SWITCHING ============ */
function showView(id){
  if(id !== 'view-collection' && document.body.classList.contains('coll-filter-open') && typeof toggleFilterPanel === 'function') toggleFilterPanel(false);
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  window.scrollTo({top:0,behavior:'instant'});
  document.getElementById('stickyAdd').classList.remove('show');
  document.body.classList.remove('has-sticky-buybar');
  if(id !== 'view-product' && typeof pdCountdownInterval !== 'undefined') clearInterval(pdCountdownInterval);
  if(id !== 'view-product' && typeof pdGalleryAutoInterval !== 'undefined') clearInterval(pdGalleryAutoInterval);
}
function goHome(){
  // Chặn hẳn ở lớp JS này — phòng trường hợp còn sót nút/link nào chưa kịp ẩn bằng CSS khi
  // đang ở chế độ "landing page khoá" (xem .landing-locked trong css/base.css). Đây là lớp
  // bảo vệ thứ 2, không thay thế CSS — cả 2 cùng đảm bảo khách không lạc khỏi trang landing.
  if(document.body.classList.contains('landing-locked')) return;
  // Cập nhật URL về "/" (xoá ?sp=...) + đẩy 1 mốc lịch sử mới, đồng bộ với cơ chế ở
  // openProduct() — để Back/Forward hoạt động đúng, nhất quán xuyên suốt cả web.
  if(!isHandlingPopState && location.search){
    history.pushState({dela:'home'}, '', location.pathname);
  }
  showView('view-home'); closeAllOverlays();
  resetSeoToHome();
}
/* Xử lý nút Back/Forward của trình duyệt — đọc lại đúng URL hiện tại (có ?sp= hay không) và
   hiện đúng màn tương ứng, thay vì để trình duyệt thoát hẳn ra khỏi web (lỗi cũ: xem sản phẩm
   không đổi URL nên Back nhảy thẳng ra ngoài web luôn). */
window.addEventListener('popstate', ()=>{
  isHandlingPopState = true;
  const params = new URLSearchParams(location.search);
  const spId = params.get('sp');
  const qbId = params.get('qb');
  if(qbId){
    const p = findProduct(qbId);
    if(p) openQuickBuyPage(p.id); else goHome();
  } else if(spId){
    const p = findProduct(spId);
    if(p) openProduct(p.id); else goHome();
  } else {
    goHome();
  }
  isHandlingPopState = false;
});

/* ============ HOME GRID ============ */
function setHomeTab(tab){
  homeTab = tab;
  document.querySelectorAll('#homeTabs .tab').forEach(t=>t.classList.toggle('active', t.dataset.tab===tab));
  renderHomeGrid();
}
function renderHomeGrid(){
  let list = visibleProducts().filter(p => homeTab==='new'?p.isNew : homeTab==='best'?p.best : p.trend);
  if(list.length<4) list = visibleProducts().slice(0,8);
  const hg = document.getElementById('homeGrid');
  if(hg) hg.innerHTML = list.slice(0,8).map(cardHTML).join('');
  renderLvEdits();
  renderHomeReviews();
  renderAutoScrollCarousel();
  renderIgGrid();
}

/* ============ CỤM 4 SẢN PHẨM KIỂU LOUIS VUITTON (giao diện: css/lv-edit.css) ============
   Mỗi cụm: chữ nhỏ + tiêu đề + 4 sản phẩm + 2 nút. Không trùng sản phẩm giữa các cụm.
   - Đầm: sản phẩm admin ghim "Nổi bật" trước (theo thứ tự admin đặt), rồi đầm bán chạy / mới
   - Set đồ: set bán chạy trước    - Mới về: hàng mới (isNew), thiếu thì lấy sản phẩm mới nhất */
function renderLvEdits(){
  const used = new Set();
  const all = uniqueProducts(visibleProducts()).filter(p => !isAllSoldOut(p));
  // Thứ tự ưu tiên: admin ghim "Nổi bật" (theo thứ tự admin đặt) → MẪU MỚI NHẤT trước (theo thứ tự sortOrder trong
  // database, API đã trả về đúng thứ tự này — mẫu mới nằm đầu). Không dùng createdAt vì nhiều mẫu nhập cùng 1 ngày.
  const pos = new Map(visibleProducts().map((p,i)=>[p.id,i]));
  // Theo yêu cầu: mẫu mới nhất lên đầu hết (không còn ưu tiên mẫu ghim "Nổi bật" trong các băng này)
  const rank = p => [pos.has(p.id) ? pos.get(p.id) : 1e6];
  const byRank = (a,b) => { const x=rank(a), y=rank(b); for(let i=0;i<x.length;i++){ if(x[i]!==y[i]) return x[i]-y[i]; } return 0; };
  const pick = (list, n=16) => { const out=[]; for(const p of list){ if(out.length>=n) break; if(!used.has(p.id)){ used.add(p.id); out.push(p); } } return spreadColors(out); };
  const fill = (id, list) => { const el=document.querySelector('#'+id+' .lv-grid'); if(!el) return; el.innerHTML = list.map(cardHTML).join(''); lvCarousel(el); };
  fill('editDam', pick(all.filter(p=>productKind(p)==='dam').sort(byRank)));
  fill('editSet', pick(all.filter(p=>productKind(p)==='set').sort(byRank)));
  fill('editNew', pick([...all.filter(p=>p.isNew)].sort((a,b)=>(pos.get(a.id)??1e6)-(pos.get(b.id)??1e6)).concat(all.slice().sort(byRank))));
}
/* Loại sản phẩm thực tế — dựa cả danh mục chính lẫn tên (dữ liệu admin đôi khi gắn nhầm:
   VD set "Crop Top & Maxi Skirt Set" gắn danh mục Đầm, "Midnight Floral Dress" gắn Set) */
function productKind(p){
  const n = (p.name||'').toLowerCase();
  if(/\bset\b|\bbộ\b/.test(n)) return 'set';
  if(/\bdress\b|đầm|\bváy liền\b/.test(n)) return 'dam';
  const cats = (p.cats && p.cats.length) ? p.cats : [p.cat];
  return cats[0] || p.cat;
}
function isAllSoldOut(p){ const so=p.soldOut||[]; return p.sizes && p.sizes.length>0 && p.sizes.every(s=>so.includes(s)); }
/* Gộp mẫu trùng (cùng ảnh chính hoặc cùng tên sau khi bỏ mã/ký tự trang trí) — giữ bản xuất hiện trước */
function uniqueProducts(list){
  const seen = new Set();
  return list.filter(p=>{
    const img = (p.images && p.images[0]) || p.img1 || '';
    const nm = (p.name||'').toLowerCase().replace(/\(.*?\)|-cd\b/g,'').replace(/[^a-z0-9à-ỹ]/g,'');
    if(seen.has('i'+img) || seen.has('n'+nm)) return false;
    if(img) seen.add('i'+img); if(nm) seen.add('n'+nm); return true;
  });
}
/* Xen kẽ màu: tránh 2 mẫu cùng tông chính (màu đầu tiên) đứng cạnh nhau, giữ gần thứ tự ưu tiên */
function spreadColors(list){
  const rest = list.slice(), out = [];
  while(rest.length){
    const last = out.length ? (out[out.length-1].colors||[])[0] : null;
    let i = rest.findIndex(p=>(p.colors||[])[0] !== last);
    if(i < 0 || i > 2) i = 0;
    out.push(rest.splice(i,1)[0]);
  }
  return out;
}

/* Băng lướt ngang có mũi tên vuông ← → (giao diện: css/lv-edit.css) — tự ẩn mũi tên khi đã tới đầu/cuối */
function lvCarousel(track){
  let wrap = track.parentElement;
  if(!wrap.classList.contains('lv-track-wrap')){
    wrap = document.createElement('div'); wrap.className = 'lv-track-wrap';
    track.parentElement.insertBefore(wrap, track); wrap.appendChild(track);
    const mk = (dir) => { const b=document.createElement('button'); b.type='button'; b.className='lv-arrow lv-arrow-'+(dir<0?'prev':'next');
      b.setAttribute('aria-label', dir<0?'Trước':'Sau');
      b.innerHTML = dir<0 ? '<svg viewBox="0 0 24 24"><path d="M20 12H4m6-6l-6 6 6 6"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M4 12h16m-6-6l6 6-6 6"/></svg>';
      b.onclick = () => { const c = track.querySelector('.card'); const step = c ? c.getBoundingClientRect().width + 2 : track.clientWidth;
        track.scrollBy({left: dir * step, behavior:'smooth'}); }; return b; };
    wrap.appendChild(mk(-1)); wrap.appendChild(mk(1));
    track.addEventListener('scroll', () => lvArrowState(wrap, track), {passive:true});
    lvTouchSwipe(track);
    addEventListener('resize', () => lvArrowState(wrap, track));
  }
  track.scrollLeft = 0;
  requestAnimationFrame(() => lvArrowState(wrap, track));
  lvAutoplay(wrap, track);
}
/* Tự lướt sang 1 mẫu mỗi 3.5 giây, hết thì quay về đầu. Chạy ngay khi băng hiện trong màn hình.
   Chỉ tạm nghỉ (6 giây) khi khách THỰC SỰ tự lướt: bấm mũi tên, chạm kéo, hoặc vuốt ngang trên trackpad.
   (Lăn chuột lên/xuống để cuộn trang hay rê chuột qua KHÔNG làm băng dừng — trước đây 2 việc này khiến
   lần đầu vào trang băng đứng yên rất lâu mới chịu nhảy.) Chuyển tab / cuộn khỏi băng thì dừng. */
/* Thời điểm khách cuộn trang gần nhất — băng tự lướt sẽ nhường, không chạy chồng lên lúc đang vuốt */
let lvPageScrollAt = 0;
addEventListener('scroll', () => { lvPageScrollAt = Date.now(); }, {passive:true});
function lvAutoplay(wrap, track){
  if(wrap._auto) return;
  wrap._auto = true;
  if(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let visible = false, restAt = 0;
  const rest = () => { restAt = Date.now() + 6000; };
  track.addEventListener('pointerdown', rest, {passive:true});
  track.addEventListener('touchstart', rest, {passive:true});
  track.addEventListener('wheel', e => { if(Math.abs(e.deltaX) > Math.abs(e.deltaY)) rest(); }, {passive:true});
  wrap.querySelectorAll('.lv-arrow').forEach(b => b.addEventListener('click', rest));
  if('IntersectionObserver' in window) new IntersectionObserver(e=>{ visible = e[0].isIntersecting; }, {threshold:.25}).observe(wrap);
  else visible = true;
  setInterval(()=>{
    if(!visible || document.hidden || Date.now() < restAt || Date.now() - lvPageScrollAt < 1500) return;
    const card = track.querySelector('.card'); if(!card) return;
    const step = card.getBoundingClientRect().width + 2;
    const max = track.scrollWidth - track.clientWidth - 2;
    track.scrollTo({left: track.scrollLeft >= max ? 0 : track.scrollLeft + step, behavior:'smooth'});
  }, 3500);
}
/* Điện thoại: tự nhận diện vuốt — vuốt ngang chuyển đúng 1 mẫu, vuốt dọc để trình duyệt cuộn trang.
   (Băng đặt touch-action:pan-y + overflow-x:hidden trên màn cảm ứng nên trình duyệt KHÔNG tự kéo ngang
   theo ngón tay — trước đây việc tự kéo này làm cả khối bị lôi lệch đi khi vuốt.) */
function lvTouchSwipe(track){
  let x0=0, y0=0, t0=0, locked=null;
  track.addEventListener('touchstart', e=>{ const t=e.touches[0]; x0=t.clientX; y0=t.clientY; t0=Date.now(); locked=null; }, {passive:true});
  track.addEventListener('touchmove', e=>{
    if(locked) return; const t=e.touches[0], dx=t.clientX-x0, dy=t.clientY-y0;
    if(Math.abs(dx) > 8 || Math.abs(dy) > 8) locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
  }, {passive:true});
  track.addEventListener('touchend', e=>{
    if(locked !== 'x') return;
    const t=e.changedTouches[0], dx=t.clientX-x0;
    if(Math.abs(dx) < 30 && Date.now()-t0 > 250) return;
    const c = track.querySelector('.card'); if(!c) return;
    const step = c.getBoundingClientRect().width + 2, max = track.scrollWidth - track.clientWidth;
    const target = Math.max(0, Math.min(max, Math.round(track.scrollLeft / step) * step + (dx < 0 ? step : -step)));
    track.scrollTo({left:target, behavior:'smooth'});
  }, {passive:true});
}
function lvArrowState(wrap, track){
  const max = track.scrollWidth - track.clientWidth - 2;
  wrap.classList.toggle('at-start', track.scrollLeft <= 2);
  wrap.classList.toggle('at-end', track.scrollLeft >= max);
}

/* ============ SẢN PHẨM NỔI BẬT (trước đây tách 3 dải trùng lặp: "Đang được săn đón" +
   "Đầm được yêu thích" + "Set đồ tiện lợi" — gộp lại thành 1 dải duy nhất, đỡ dư thừa/lặp
   sản phẩm). Admin tick "Nổi bật" (field featured) cho sản phẩm nào muốn ghim vào đây;
   nếu chưa đủ sản phẩm được ghim, tự động bổ sung thêm sản phẩm bán chạy/mới/sale. ============ */
function renderAutoScrollCarousel(){
  const el = document.getElementById('autoScrollTrack');
  if(!el) return;
  // Sản phẩm được admin tick "Ghim vào Sản phẩm nổi bật" hiện trước, sắp theo đúng thứ tự
  // admin đặt (số nhỏ hơn hiện trước) — hết sản phẩm ghim mới bổ sung thêm bán chạy/mới/sale.
  const pinned = visibleProducts().filter(p=>p.featured).sort((a,b)=>(a.featuredOrder||0)-(b.featuredOrder||0));
  const fallback = visibleProducts().filter(p=>!p.featured && (p.best || p.isNew || p.badge==='sale' || p.isPreOrder));
  const list = [...pinned, ...fallback].slice(0,10);
  const finalList = list.length>=4 ? list : visibleProducts().slice(0,10);
  el.innerHTML = finalList.map(cardHTML).join('');
  startSteppedConveyor('autoScrollTrack', 2000); // nhảy mượt mỗi 2 giây theo yêu cầu (thay vì cuộn liên tục)
}

/* Đánh giá khách hàng trên trang chủ — lấy 1 đánh giá tiêu biểu từ 4 sản phẩm khác nhau */
function renderHomeReviews(){
  const el = document.getElementById('homeReviewsGrid');
  if(!el) return;
  const featured = visibleProducts().filter(p=>p.best).slice(0,4);
  const source = featured.length>=4 ? featured : visibleProducts().slice(0,4);
  el.innerHTML = source.map(p=>{
    const r = sampleReviews(p)[0];
    return `<div class="home-review-card">
      <div class="home-review-stars">${'★'.repeat(r.stars)}${'☆'.repeat(5-r.stars)}</div>
      <p class="home-review-text">"${dlEsc(r.text)}"</p>
      <div class="home-review-foot">
        <div class="home-review-avatar">${dlEsc(r.name.charAt(0))}</div>
        <div>
          <div class="home-review-name">${dlEsc(r.name)}</div>
          <div class="home-review-product">${productName(p)}</div>
        </div>
      </div>
    </div>`;
  }).join('');
}
const COLOR_PHOTOS = {den:'images/08-dam-hoa-nho-den.png', trang:'images/07-vay-maxi-hoa.png', be:'images/03-dam-satin-vang.png', xanh:'images/09-dam-maxi-ke-caro-xanh.png', do:'images/02-dam-maxi-cam.png', nau:'images/11-dam-maxi-bao-da-bao.png'};
function renderColorGrid(){
  const el = document.getElementById('colorGrid');
  if(!el) return; // mục "Xem theo màu sắc" không tồn tại trong HTML này — bỏ qua an toàn,
                   // không để crash làm gián đoạn các bước khởi tạo còn lại phía sau
  const featured = [COLORS[0],COLORS[1],COLORS[2],COLORS[4],COLORS[5]];
  el.innerHTML = featured.map(c=>`
    <div class="card" style="cursor:pointer;" onclick="openCollectionByColor('${c.id}')">
      <div class="card-img"><img class="img1" src="${COLOR_PHOTOS[c.id]}" alt="${colorName(c.id)}"></div>
      <div class="card-info" style="text-align:center;"><h3>${colorName(c.id)}</h3></div>
    </div>
  `).join('');
}
/* ============ ĐƯỢC NHIỀU NGƯỜI MUA (trước đây là "Được yêu thích trên Instagram" — dùng
   7 ảnh tĩnh cố định, không đổi được và không phải sản phẩm thật, dễ vỡ layout vì thiếu
   phần thông tin (info) như thẻ sản phẩm bình thường). Giờ đổi sang xếp hạng thật dựa trên
   số lượt đánh giá (reviews) — càng nhiều review, được xem là "nhiều người mua" — và dùng
   đúng thẻ sản phẩm chuẩn (cardHTML) để tự động đồng bộ khi admin thêm sản phẩm mới. ============ */
/* ============ ĐƯỢC NHIỀU NGƯỜI MUA — admin có thể tick "Ghim vào mục Được nhiều người mua"
   để chỉ định chính xác sản phẩm nào hiện + thứ tự (bestSellerOrder, số nhỏ hơn hiện trước).
   Nếu admin CHƯA tick sản phẩm nào, tự động xếp hạng theo số lượt đánh giá (reviews) như cũ. ============ */
function renderIgGrid(){
  const el = document.getElementById('igGrid');
  if(!el) return;
  const pinned = visibleProducts().filter(p=>p.bestSeller).sort((a,b)=>(a.bestSellerOrder||0)-(b.bestSellerOrder||0));
  // Sản phẩm chưa được ghim: ưu tiên theo thứ tự chung admin tự sắp xếp (sortOrder, dùng nút
  // ▲▼ ở bảng sản phẩm) trước, cùng sortOrder mới xếp theo lượt đánh giá — nhất quán với cách
  // sắp xếp ở mọi mục khác trên web thay vì chỉ dựa mỗi lượt đánh giá như trước đây.
  const bySortThenReviews = (a,b)=>{
    const oa = a.sortOrder||0, ob = b.sortOrder||0;
    if(oa !== ob) return oa - ob;
    return (b.reviews||0)-(a.reviews||0);
  };
  let list;
  if(pinned.length){
    const fallback = visibleProducts().filter(p=>!p.bestSeller).sort(bySortThenReviews);
    list = [...pinned, ...fallback].slice(0,10);
  } else {
    list = visibleProducts().slice().sort(bySortThenReviews).slice(0,10);
  }
  el.innerHTML = list.map(cardHTML).join('');
  startConveyor('igGrid', 0.35);
}
