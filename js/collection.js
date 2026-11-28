/* ============ COLLECTION / FILTERS ============ */
/* Mức giá tối đa của thanh trượt lọc giá LUÔN tính theo đúng sản phẩm đắt nhất đang có (tối
   thiểu 2.500.000₫) — trước đây cố định cứng 2.500.000₫ khiến sản phẩm nào giá cao hơn mức
   này bị ẩn khỏi trang Tổng hợp sản phẩm VĨNH VIỄN, không cách nào kéo thanh trượt lên cao
   hơn để thấy (đây là lý do admin thấy 23 sản phẩm nhưng trang chủ chỉ hiện 17). */
function getPriceCeiling(){
  const maxProductPrice = PRODUCTS.reduce((m,p)=> Math.max(m, p.price||0), 0);
  return Math.max(2500000, Math.ceil(maxProductPrice/50000)*50000);
}
function openCollection(catId, hint){
  // Chặn hẳn ở lớp JS này — lớp bảo vệ thứ 2 cho chế độ "landing page khoá" (xem thêm ghi
  // chú tương tự trong goHome() ở js/home.js).
  if(document.body.classList.contains('landing-locked')) return;
  closeAllOverlays();
  currentCollection = {cat:catId, sortHint:hint||'default'};
  filters = {cats: catId==='all'? new Set() : new Set([catId]), collections:new Set(), patterns:new Set(), colors:new Set(), sizes:new Set(), maxPrice:getPriceCeiling()};
  collectionPage = 1;
  document.getElementById('collBreadcrumb').textContent = catId==='all' ? t('breadcrumb_all') : catName(catId);
  updateCollChrome(catId==='all' ? (hint==='new'?'new':hint==='sale'?'sale':'all') : catId,
    catId==='all' ? (hint==='new'?t('coll_new_title'):hint==='sale'?t('coll_sale_title'):t('coll_all_title')) : catName(catId));
  document.getElementById('sortSelect').value = hint==='sale'?'price-asc':(hint==='best'||hint==='hot')?'best':'newest';
  renderFilterUI();
  applyFilters();
  showView('view-collection');
}
function openCollectionByColor(colorId){
  openCollection('all');
  filters.colors = new Set([colorId]);
  renderFilterUI();
  applyFilters();
}
/* Mở trang Tổng hợp sản phẩm, lọc sẵn theo 1 Bộ sưu tập (Đồ ngắn / Đồ dài / Đồ hè / Đồ đông) —
   dùng cho 2 ảnh song song ở trang chủ và các link liên quan tới bộ sưu tập theo mùa/kiểu dáng. */
function openCollectionByTag(tagId){
  openCollection('all');
  filters.collections = new Set([tagId]);
  document.getElementById('collBreadcrumb').textContent = collectionTagName(tagId);
  updateCollChrome('tag-'+tagId, collectionTagName(tagId));
  renderFilterUI();
  applyFilters();
}
function renderFilterUI(){
  document.getElementById('filterCats').innerHTML = CATS.map(c=>`
    <label class="filter-opt"><input type="checkbox" value="${c.id}" ${filters.cats.has(c.id)?'checked':''} onchange="toggleFilterCat('${c.id}')"> ${catName(c.id)}</label>
  `).join('');
  document.getElementById('filterCollections').innerHTML = COLLECTIONS.map(c=>`
    <label class="filter-opt"><input type="checkbox" value="${c.id}" ${filters.collections.has(c.id)?'checked':''} onchange="toggleFilterCollection('${c.id}')"> ${collectionTagName(c.id)}</label>
  `).join('');
  document.getElementById('filterPatterns').innerHTML = PATTERNS.map(c=>`
    <label class="filter-opt"><input type="checkbox" value="${c.id}" ${filters.patterns.has(c.id)?'checked':''} onchange="toggleFilterPattern('${c.id}')"> ${patternName(c.id)}</label>
  `).join('');
  document.getElementById('filterColors').innerHTML = COLORS.map(c=>`
    <div class="color-dot ${filters.colors.has(c.id)?'sel':''}" style="background:${c.hex}; border:2px solid ${filters.colors.has(c.id)?'var(--wine)':'var(--line)'};" onclick="toggleFilterColor('${c.id}')" title="${colorName(c.id)}"></div>
  `).join('');
  document.getElementById('filterSizes').innerHTML = SIZES.map(s=>`
    <div class="size-opt ${filters.sizes.has(s)?'sel':''}" onclick="toggleFilterSize('${s}')">${s}</div>
  `).join('');
  const priceCeiling = getPriceCeiling();
  document.getElementById('priceRange').max = priceCeiling;
  document.getElementById('priceRange').value = filters.maxPrice;
  document.getElementById('priceRangeLabel').textContent = t('filter_maxprice')+': '+fmtVND(filters.maxPrice);
  updateFilterActiveCount();
}
function toggleFilterCat(id){ filters.cats.has(id)?filters.cats.delete(id):filters.cats.add(id); updateFilterActiveCount(); applyFilters(); }
function toggleFilterCollection(id){ filters.collections.has(id)?filters.collections.delete(id):filters.collections.add(id); updateFilterActiveCount(); applyFilters(); }
function toggleFilterPattern(id){ filters.patterns.has(id)?filters.patterns.delete(id):filters.patterns.add(id); updateFilterActiveCount(); applyFilters(); }
function toggleFilterColor(id){ filters.colors.has(id)?filters.colors.delete(id):filters.colors.add(id); renderFilterUI(); applyFilters(); }
function toggleFilterSize(id){ filters.sizes.has(id)?filters.sizes.delete(id):filters.sizes.add(id); renderFilterUI(); applyFilters(); }
function resetFilters(){ filters = {cats:new Set(), collections:new Set(), patterns:new Set(), colors:new Set(), sizes:new Set(), maxPrice:getPriceCeiling()}; renderFilterUI(); applyFilters(); }

/* ============ BỘ LỌC DẠNG TUỲ CHỌN (ẨN MẶC ĐỊNH) ============ */
function toggleFilterPanel(force){
  const panel = document.getElementById('filterPanel');
  const btn = document.getElementById('filterToggleBtn');
  // Ngăn bộ lọc trượt từ cạnh phải (kiểu nhà mốt): ô sắp xếp được chuyển vào đầu ngăn
  const slot = document.getElementById('fpSortSlot'), sort = document.getElementById('sortSelect');
  if(slot && sort && sort.parentElement !== slot) slot.appendChild(sort);
  const open = panel.classList.toggle('open', typeof force === 'boolean' ? force : undefined);
  if(btn) btn.classList.toggle('active', open);
  document.body.classList.toggle('coll-filter-open', open);
  document.documentElement.classList.toggle('coll-filter-lock', open);
}
document.addEventListener('keydown', e=>{ if(e.key==='Escape' && document.body.classList.contains('coll-filter-open')) toggleFilterPanel(false); });
/* Thanh tab danh mục + dải ảnh tiêu đề đầu trang Tổng hợp */
/* Mỗi mục một câu slogan riêng, hiện dưới tiêu đề ảnh đầu trang Tổng hợp */
const COLL_SLOGANS = {
  all:     ['Bộ sưu tập Thu Đông 2026. Toàn bộ thiết kế mới của Déla.', 'The Fall Winter 2026 Collection. Every new design by Déla.'],
  new:     ['Mới ra mắt. Những thiết kế đầu tiên của mùa Thu Đông 2026.', 'New In. The first pieces of the Fall Winter 2026 season.'],
  sale:    ['Tuyển chọn thiết kế từ các mùa trước, ở mức giá đặc biệt.', 'A selection of past-season pieces, at special prices.'],
  dam:     ['Đầm Thu Đông 2026. Đường cắt tinh giản, phom dáng chuẩn mực.', 'Dresses, Fall Winter 2026. Pared-back lines, precise silhouettes.'],
  set:     ['Set đồ Thu Đông 2026. Thiết kế đồng bộ, hoàn chỉnh từ đầu đến cuối.', 'Sets, Fall Winter 2026. Coordinated pieces, designed as one.'],
  vay:     ['Chân váy Thu Đông 2026. Chất liệu chọn lọc, độ rủ tự nhiên.', 'Skirts, Fall Winter 2026. Selected fabrics, natural drape.'],
  ao:      ['Áo Thu Đông 2026. Nền tảng của một tủ đồ hiện đại.', 'Tops, Fall Winter 2026. The foundation of a modern wardrobe.'],
  quan:    ['Quần Thu Đông 2026. Phom dáng gọn gàng, tinh thần đương đại.', 'Trousers, Fall Winter 2026. Clean silhouettes, contemporary spirit.'],
  khoac:   ['Áo khoác Thu Đông 2026. Cấu trúc rõ nét cho mùa lạnh.', 'Outerwear, Fall Winter 2026. Defined structure for the colder months.'],
  denim:   ['Denim Déla. Chất liệu kinh điển, được diễn giải lại.', 'Déla Denim. A classic fabric, reinterpreted.'],
  len:     ['Đồ len Thu Đông 2026. Sợi dệt mềm, phom dáng thanh lịch.', 'Knitwear, Fall Winter 2026. Soft yarns, refined shapes.'],
  'tag-ngan': ['Dáng ngắn. Tỷ lệ gọn gàng, tinh thần trẻ trung.', 'Short silhouettes. Clean proportions, a youthful spirit.'],
  'tag-dai':  ['Dáng dài. Đường nét thanh thoát, chuyển động mềm mại.', 'Long silhouettes. Fluid lines, effortless movement.'],
  'tag-he':   ['Bộ sưu tập Hè. Chất liệu nhẹ, gam màu tươi sáng.', 'The Summer Edit. Light fabrics, luminous colours.'],
  'tag-dong': ['Bộ sưu tập Đông. Chất liệu ấm, gam màu trầm.', 'The Winter Edit. Warm fabrics, deep tones.']
};
let collSloganKey = 'all';
function renderCollSlogan(){
  const el = document.getElementById('collHeroSub'); if(!el) return;
  const s = COLL_SLOGANS[collSloganKey] || COLL_SLOGANS.all;
  el.textContent = currentLang==='en' ? s[1] : s[0];
}
function updateCollChrome(key, title){
  document.querySelectorAll('#collTabs button').forEach(b=>b.classList.toggle('active', b.dataset.tab===key));
  const h = document.getElementById('collHeroTitle'); if(h) h.textContent = title;
  collSloganKey = key; renderCollSlogan();
  const act = document.querySelector('#collTabs button.active'); if(act && act.scrollIntoView) act.scrollIntoView({block:'nearest', inline:'center'});
}
function updateFilterActiveCount(){
  const count = filters.cats.size + filters.collections.size + filters.patterns.size + filters.colors.size + filters.sizes.size + (filters.maxPrice<getPriceCeiling()?1:0);
  const badge = document.getElementById('filterActiveCount');
  if(!badge) return;
  badge.textContent = count;
  badge.style.display = count>0 ? 'flex' : 'none';
  const fc = document.getElementById('collFabCount'); if(fc) fc.textContent = count>0 ? count : '';
}
function getFilteredList(){
  document.getElementById('priceRangeLabel').textContent = t('filter_maxprice')+': '+fmtVND(document.getElementById('priceRange').value);
  filters.maxPrice = +document.getElementById('priceRange').value;
  // "Bán Chạy" (nav riêng) LỌC CHẶT — chỉ hiện đúng sản phẩm admin ghim "bestSeller" (nếu
  // admin CHƯA ghim cái nào thì không lọc, tránh trang trắng). Khác với "Tổng hợp tất cả mẫu
  // hot" (mục 01 trong menu Nữ, hint='hot') — mục đó KHÔNG lọc, luôn hiện đủ mọi sản phẩm,
  // chỉ ưu tiên đẩy sản phẩm ghim bán chạy lên đầu. 2 mục dùng chung "khái niệm hot" nhưng có
  // ý nghĩa và điều kiện khác nhau, không dùng chung 1 hint nữa để tránh sửa mục này ảnh
  // hưởng ngược sang mục kia.
  const hasPinnedBest = visibleProducts().some(p=>p.bestSeller);
  let list = (typeof uniqueProducts==='function' ? uniqueProducts(visibleProducts()) : visibleProducts()).filter(p=>{
    const pCats = (p.cats && p.cats.length) ? p.cats : [p.cat];
    const pTags = p.collections || [];
    const pPatterns = p.patterns || [];
    if(filters.cats.size && !pCats.some(c=>filters.cats.has(c))) return false;
    if(filters.collections.size && !pTags.some(c=>filters.collections.has(c))) return false;
    if(filters.patterns.size && !pPatterns.some(c=>filters.patterns.has(c))) return false;
    if(filters.colors.size && !p.colors.some(c=>filters.colors.has(c))) return false;
    if(filters.sizes.size && !p.sizes.some(s=>filters.sizes.has(s))) return false;
    if(p.price > filters.maxPrice) return false;
    if(currentCollection.sortHint==='new' && !p.isNew) return false;
    if(currentCollection.sortHint==='best' && hasPinnedBest && !p.bestSeller) return false;
    if(currentCollection.sortHint==='sale' && !p.oldPrice) return false;
    return true;
  });
  const sort = document.getElementById('sortSelect').value;
  if(sort==='price-asc') list.sort((a,b)=>a.price-b.price);
  else if(sort==='price-desc') list.sort((a,b)=>b.price-a.price);
  else if(sort==='best') list.sort((a,b)=>{
    // Mục "Bán Chạy"/"mẫu hot": sản phẩm được admin ghim (bestSeller) lên trước, trong nhóm
    // ghim thì theo ĐÚNG thứ tự admin đặt (bestSellerOrder, số nhỏ hơn hiện trước). Nhóm còn
    // lại (chưa được ghim) xếp theo thứ tự chung admin tự sắp xếp (sortOrder — dùng nút ▲▼ ở
    // bảng sản phẩm), cùng sortOrder thì mới theo lượt đánh giá để không đứng yên 1 chỗ.
    const ap = a.bestSeller?1:0, bp = b.bestSeller?1:0;
    if(ap !== bp) return bp - ap;
    if(ap && bp) return (a.bestSellerOrder||0) - (b.bestSellerOrder||0);
    const oa = a.sortOrder||0, ob = b.sortOrder||0;
    if(oa !== ob) return oa - ob;
    return (b.reviews||0)-(a.reviews||0);
  });
  else list.sort((a,b)=>{
    // "Mới nhất": trước tiên theo thứ tự admin tự sắp xếp (sortOrder, số nhỏ hơn lên trước),
    // cùng sortOrder thì theo thời gian tạo thực tế (createdAt) — sản phẩm vừa thêm lên đầu.
    const oa = a.sortOrder || 0, ob = b.sortOrder || 0;
    if(oa !== ob) return oa - ob;
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return tb - ta;
  });
  return list;
}
function applyFilters(){ collectionPage=1; renderCollectionGrid(); }
function renderCollectionGrid(){
  const list = getFilteredList();
  document.getElementById('resultCount').textContent = list.length+' '+t('results_suffix');
  // Hiện TOÀN BỘ sản phẩm khớp bộ lọc trong 1 lần, không phân trang giới hạn từng cụm 8 sản
  // phẩm như trước nữa — khách cuộn là thấy hết, không cần bấm sang trang.
  const grid = document.getElementById('collectionGrid');
  grid.innerHTML = list.length ? list.map(cardHTML).join('') : `<div class="empty-state" style="grid-column:1/-1;">${t('no_results')}</div>`;
  const pager = document.getElementById('pager');
  if(pager) pager.innerHTML = '';
}
function goToPage(n){ collectionPage=n; renderCollectionGrid(); window.scrollTo({top:0,behavior:'smooth'}); }

