/* ============ DATA ============ */
const CATS = [
  {id:'dam', name:'Đầm', nameEn:'Dresses'}, {id:'ao', name:'Áo', nameEn:'Tops'}, {id:'quan', name:'Quần', nameEn:'Pants'}, {id:'vay', name:'Chân váy', nameEn:'Skirts'},
  {id:'set', name:'Set đồ', nameEn:'Sets'}, {id:'khoac', name:'Áo khoác', nameEn:'Outerwear'}, {id:'denim', name:'Denim', nameEn:'Denim'}, {id:'len', name:'Áo len', nameEn:'Knitwear'}
];
/* Bộ sưu tập theo mùa/kiểu dáng (khác với "Danh mục" — 1 sản phẩm có thể vừa thuộc danh mục
   "Đầm" vừa thuộc bộ sưu tập "Đồ hè", 2 cách phân loại độc lập nhau) */
const COLLECTIONS = [
  {id:'ngan', name:'Đồ ngắn', nameEn:'Short'}, {id:'dai', name:'Đồ dài', nameEn:'Long'},
  {id:'he', name:'Đồ hè', nameEn:'Summer'}, {id:'dong', name:'Đồ đông', nameEn:'Winter'}
];
/* Họa tiết — độc lập với Danh mục/Bộ sưu tập/Màu sắc, 1 sản phẩm có thể vừa "Da báo" vừa
   thuộc bộ sưu tập "Đồ hè" chẳng hạn. */
const PATTERNS = [
  {id:'tron', name:'Trơn', nameEn:'Solid'}, {id:'hoanho', name:'Hoa nhí', nameEn:'Floral'},
  {id:'dabao', name:'Da báo', nameEn:'Leopard'}, {id:'kesoc', name:'Kẻ sọc', nameEn:'Stripes'},
  {id:'caro', name:'Caro', nameEn:'Plaid'}, {id:'chambi', name:'Chấm bi', nameEn:'Polka Dot'}
];
const COLORS = [
  {id:'den', name:'Đen', nameEn:'Black', hex:'#1c1c1c'}, {id:'trang', name:'Trắng', nameEn:'White', hex:'#f5f3ee'},
  {id:'be', name:'Be', nameEn:'Beige', hex:'#cbb99a'}, {id:'nau', name:'Nâu', nameEn:'Brown', hex:'#6b4a37'},
  {id:'xanh', name:'Xanh rêu', nameEn:'Moss Green', hex:'#5f6b4f'}, {id:'do', name:'Đỏ đô', nameEn:'Burgundy', hex:'#7c2d3b'},
  {id:'xanhbien', name:'Xanh biển', nameEn:'Blue', hex:'#2f5d8a'}, {id:'xanhcay', name:'Xanh cây', nameEn:'Green', hex:'#3f7d43'},
  {id:'xam', name:'Xám', nameEn:'Gray', hex:'#8a8a86'}, {id:'dotuoi', name:'Đỏ', nameEn:'Red', hex:'#c23b2f'},
  {id:'hong', name:'Hồng', nameEn:'Pink', hex:'#e3a0ae'}, {id:'vang', name:'Vàng', nameEn:'Yellow', hex:'#e0b84a'},
  {id:'tim', name:'Tím', nameEn:'Purple', hex:'#7a5d8f'}, {id:'cam', name:'Cam', nameEn:'Orange', hex:'#d97a3f'}
];
const SIZES = ['S','M','L','XL'];

/* ============ 34 TỈNH/THÀNH PHỐ TRỰC THUỘC TRUNG ƯƠNG ============
   Theo Nghị quyết 60-NQ/TW, hiệu lực từ 01/07/2025 — Việt Nam đã BỎ HẲN cấp quận/huyện,
   giờ chỉ còn 2 cấp: Tỉnh/Thành phố → Xã/Phường (trực tiếp). Vì vậy form địa chỉ chỉ cần
   chọn Tỉnh/Thành phố qua select; phần "phường/xã, số nhà, đường" gộp vào ô địa chỉ chi tiết
   (không làm select cấp xã/phường vì cả nước có hàng nghìn đơn vị, không đủ dữ liệu chính xác
   để liệt kê hết — nếu cần, có thể bổ sung sau khi có API tra cứu chính thức). */
const PROVINCES = [
  'An Giang','Bắc Ninh','Cà Mau','Cao Bằng','Cần Thơ','Đà Nẵng','Đắk Lắk','Điện Biên',
  'Đồng Nai','Đồng Tháp','Gia Lai','Hà Nội','Hà Tĩnh','Hải Phòng','Hồ Chí Minh','Huế',
  'Hưng Yên','Khánh Hòa','Lai Châu','Lạng Sơn','Lào Cai','Lâm Đồng','Nghệ An','Ninh Bình',
  'Phú Thọ','Quảng Ngãi','Quảng Ninh','Quảng Trị','Sơn La','Tây Ninh','Thái Nguyên',
  'Thanh Hóa','Tuyên Quang','Vĩnh Long'
];

// ẢNH THẬT của shop — nằm trong thư mục images/ cạnh file HTML này.
// ============================================================
// Trước đây có sẵn 26 sản phẩm demo để xem thử hiệu ứng ngay cả khi chưa thêm gì qua
// admin.html — đã XOÁ theo yêu cầu, giờ trang chỉ hiện đúng sản phẩm thật từ admin.
// ============================================================
let PRODUCTS = [];
PRODUCTS.forEach(p=>{ p.img1 = p.img; p.img2 = p.img; p.gallery=[p.img]; });

/* ============================================================
   SẢN PHẨM TỪ API CLOUDFLARE (thêm qua trang admin.html)
   Thay cho onSnapshot realtime của Firestore: D1/Cloudflare Pages Functions
   không có kênh đẩy dữ liệu realtime miễn phí kiểu Firestore, nên ta TẢI LẠI
   danh sách sản phẩm ngay khi mở trang, rồi POLL (hỏi lại) mỗi 20 giây —
   đủ nhanh để khách thấy sản phẩm admin vừa đăng mà không cần tải lại trang,
   và không tốn nhiều request. Sản phẩm từ API dùng id dạng chuỗi UUID.
============================================================ */
let apiProductIds = new Set();
const DEMO_PRODUCTS = PRODUCTS.slice(); // rỗng — không còn dữ liệu demo, chỉ để tương thích code cũ
let lastApiSignature = null; // dùng để phát hiện "có gì thay đổi thật không" trước khi vẽ lại
/* Xử lý link quảng cáo dẫn THẲNG tới 1 sản phẩm cụ thể, dạng /?sp={id} — dùng khi chạy quảng
   cáo Facebook/TikTok/Google cho từng sản phẩm riêng lẻ, để khách bấm vào quảng cáo là vào
   thẳng đúng sản phẩm đó (thay vì luôn ra trang chủ chung chung). Dùng query string (?sp=...)
   thay vì URL dạng /sp/{id} — vì query string KHÔNG làm đổi đường dẫn request (vẫn luôn là
   "/", y hệt trang chủ bình thường), không cần bất kỳ cấu hình routing/redirect nào của
   Cloudflare để xử lý URL riêng — an toàn tuyệt đối, không thể làm ảnh hưởng tới phần còn
   lại của trang. Chỉ xử lý đúng 1 LẦN, ngay khi có đủ dữ liệu sản phẩm lần đầu (vì PRODUCTS
   tải bất đồng bộ, có thể còn rỗng lúc trang vừa nạp). Lấy link cho 1 sản phẩm: vào admin,
   bấm nút "Sao chép link" ở mỗi sản phẩm. */
let handledProductDeepLink = false;
function handleProductDeepLink(){
  if(handledProductDeepLink) return;
  const spId = new URLSearchParams(location.search).get('sp');
  if(!spId){ handledProductDeepLink = true; return; }
  const p = findProduct(spId);
  if(p){
    handledProductDeepLink = true;
    if(typeof openProduct === 'function') openProduct(p.id);
  }
  // Nếu chưa tìm thấy (VD lần đầu API chưa trả đủ), KHÔNG đánh dấu đã xử lý — để lần
  // syncApiProducts() kế tiếp (chạy lại mỗi 20 giây) thử lại, tới khi tìm thấy đúng sản phẩm.
}

async function syncApiProducts(){
  try{
    const list = await API.getProducts(); // API đã trả về mới nhất trước (ORDER BY createdAt DESC)
    // ============ CHỈ VẼ LẠI KHI DỮ LIỆU THỰC SỰ THAY ĐỔI ============
    // Trước đây mỗi 20 giây poll xong là vẽ lại TOÀN BỘ lưới ảnh vô điều kiện — kể cả khi
    // admin chưa đổi gì cả — khiến mọi <img> bị huỷ và tạo lại từ đầu, gây giật/nhấp nháy
    // toàn bộ ảnh trên trang dù chỉ đang "hỏi thăm" server xem có gì mới không. Giờ so sánh
    // chữ ký (id + thời gian sửa cuối) của lần tải này với lần trước — giống hệt thì bỏ qua,
    // không đụng vào DOM/ảnh gì cả; chỉ vẽ lại khi thực sự có sản phẩm mới/sửa/xoá.
    const signature = JSON.stringify(list.map(p=>[p.id, p.updatedAt]));
    if(signature === lastApiSignature) return;
    lastApiSignature = signature;

    apiProductIds = new Set();
    const apiList = list.map(p=>{
      p.gallery = (p.images && p.images.length) ? p.images : (p.img ? [p.img] : []);
      p.img1 = p.gallery[0]; p.img2 = p.gallery[1] || p.gallery[0];
      p.videoList = (p.videos && p.videos.length) ? p.videos : (p.videoUrl ? [p.videoUrl] : []);
      apiProductIds.add(p.id);
      return p;
    });
    // Sản phẩm mới từ admin luôn hiện đầu tiên, mới nhất lên trước
    PRODUCTS = [...apiList, ...DEMO_PRODUCTS];
    handleProductDeepLink();
    if(typeof renderHomeGrid === 'function'){
      renderHomeGrid(); renderColorGrid();
      if(document.getElementById('view-collection') && document.getElementById('view-collection').classList.contains('active')){
        if(typeof renderFilterUI === 'function') renderFilterUI(); // cập nhật lại mức giá trần của thanh trượt theo đúng dữ liệu mới nhất
        renderCollectionGrid();
      }
      if(document.getElementById('view-wishlist') && document.getElementById('view-wishlist').classList.contains('active')) renderWishlistPage();
    }
  }catch(err){
    console.error('[Déla] Không tải được sản phẩm từ API:', err);
  }
}
// Lần tải đầu xong (thành công hay lỗi) thì báo cho màn hình chờ (js/loader.js) kéo màn lên
syncApiProducts().finally(()=> document.dispatchEvent(new Event('dela:data')));
/* Hỏi server có sản phẩm mới không: mỗi 60 giây và CHỈ khi khách đang xem tab (trước đây 20 giây/lần
   kể cả khi tab ẩn — tải lại ~200KB dữ liệu liên tục, tốn pin/3G và làm điện thoại giật). Quay lại
   tab sau một lúc thì kiểm tra ngay. */
let lastSyncAt = Date.now();
function syncIfVisible(){ if(document.hidden) return; lastSyncAt = Date.now(); syncApiProducts(); }
setInterval(syncIfVisible, 60000);
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden && Date.now() - lastSyncAt > 60000) syncIfVisible(); });

function fmtVND(n){ return n.toLocaleString('vi-VN')+'₫'; }
function findProduct(id){ return PRODUCTS.find(p=>String(p.id)===String(id)); }
/* Danh sách sản phẩm dùng cho MỌI nơi khách "duyệt/lọc/tìm kiếm" sản phẩm (Tổng hợp sản phẩm,
   trang chủ, tìm kiếm, gợi ý liên quan...) — loại bỏ sản phẩm bị admin tick "Ẩn khỏi trang
   Tổng hợp sản phẩm" (isHidden). Sản phẩm ẩn vẫn mở được BÌNH THƯỜNG nếu khách có đúng link
   riêng /?sp={id} — vì findProduct() ở trên KHÔNG lọc isHidden, chỉ đúng hàm này (dùng cho
   listing) mới lọc. Dùng cho landing page riêng (VD: 1 sản phẩm bán giá khác cho quảng cáo
   Chuyển đổi, không muốn khách duyệt web bình thường vô tình thấy). */
function visibleProducts(){ return PRODUCTS.filter(p=>!p.isHidden); }
function colorHex(id){ const c=COLORS.find(c=>c.id===id); return c?c.hex:'#ccc'; }
function colorName(id){ const c=COLORS.find(c=>c.id===id); if(!c) return ''; return currentLang==='en' ? c.nameEn : c.name; }
function catName(id){ const c=CATS.find(c=>c.id===id); if(!c) return id; return currentLang==='en' ? c.nameEn : c.name; }
function collectionTagName(id){ const c=COLLECTIONS.find(c=>c.id===id); if(!c) return id; return currentLang==='en' ? c.nameEn : c.name; }
function patternName(id){ const c=PATTERNS.find(c=>c.id===id); if(!c) return id; return currentLang==='en' ? c.nameEn : c.name; }
/* Mã SP chuẩn hoá: bỏ ngoặc/khoảng trắng, viết hoa, "- CĐ" → "-CD". Mã không đúng dạng (VD "Test") → bỏ qua */
function productCode(p){
  const c = String((p && p.code) || '').replace(/[()\s]/g,'').replace(/Đ/gi,'D').toUpperCase();
  return /^[A-Z]{1,3}\d+(-[A-Z]+)?$/.test(c) ? c : '';
}
/* Tên SP luôn kèm mã ở cuối, đồng bộ mọi nơi (thẻ SP, chi tiết, giỏ hàng, đơn gửi về Sheet):
   "Ivory Flowy Maxi Dress (V37)". Bỏ mã/"-CD"/dấu chấm cũ gõ tay trong tên để không bị lặp. */
function productName(p){
  const raw = (((currentLang==='en' && p.nameEn) ? p.nameEn : p.name) || '').replace(/\s*[—–]\s*/g, ', ');
  const code = productCode(p);
  if(!code) return raw;
  const base = raw.replace(/\s*\([A-Za-z]{1,3}\d+\)\s*(-\s*C[DĐ])?\s*\.?\s*$/i,'').replace(/\s*-\s*C[DĐ]\s*$/i,'').replace(/\s*\.\s*$/,'').trim();
  return `${base} (${code})`;
}

