/* ============ STATE ============ */
let cart = [];
let wishlist = [];
let homeTab = 'new';
let theme = 'light';
let currentCollection = {cat:'all', sortHint:'new'};
let filters = {cats:new Set(), collections:new Set(), patterns:new Set(), colors:new Set(), sizes:new Set(), maxPrice:2500000};
let collectionPage = 1;
const PAGE_SIZE = 8;
let pdState = {product:null, color:null, size:null, qty:1, galleryIdx:0};
let orderFormMode = 'cart';
let pendingQuickBuyItem = null; // {pid,color,size,qty} — dùng khi đặt hàng thẳng từ popup "Mua nhanh" trên thẻ sản phẩm, không đụng tới pdState (trạng thái trang chi tiết đang xem dở, nếu có)
let orderLog = loadOrderLogFromStorage(); // toàn bộ đơn đã gửi (đọc lại từ localStorage, xem thêm js/excel-export.js)
function loadOrderLogFromStorage(){
  try{ return JSON.parse(localStorage.getItem('dela_order_log') || '[]'); }
  catch(e){ return []; }
}

