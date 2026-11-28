/* ============ XUẤT EXCEL ============ */
function exportOrderExcel(rows, orderNo){
  try{
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [{wch:10},{wch:18},{wch:24},{wch:10},{wch:6},{wch:8},{wch:12},{wch:12},{wch:18},{wch:14},{wch:30},{wch:20}];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, currentLang==='en'?'Orders':'Đơn hàng');
    XLSX.writeFile(wb, `don-hang-${orderNo}.xlsx`);
  }catch(e){
    console.error(e);
    showToast(currentLang==='en'?'Could not create Excel file in this browser':'Không thể tạo file Excel trên trình duyệt này');
  }
}

/* Lưu nhật ký đơn hàng vào localStorage — CHỈ trang admin.html đọc và xuất Excel tổng hợp
   được, không hiển thị gì cho khách hàng trên storefront (bảo mật thông tin khách). */
const ORDER_LOG_STORAGE_KEY = 'dela_order_log';
function saveOrderLogToStorage(){
  try{ localStorage.setItem(ORDER_LOG_STORAGE_KEY, JSON.stringify(orderLog)); }
  catch(e){ console.error('Không lưu được nhật ký đơn hàng:', e); }
}

/* Link Messenger cố định của Fanpage Déla — dùng chung cho MỌI nút "Nhắn Messenger"
   trên toàn bộ trang (footer, nút nổi, form đặt hàng...). */
const MESSENGER_URL = 'https://www.facebook.com/profile.php?id=61588452441319';
function messengerLink(){ return MESSENGER_URL; }
function openMessenger(){ fbq('track','Contact',{method:'messenger'}); window.open(messengerLink(),'_blank'); return false; }
/* Zalo của shop — thay cho mọi nút Messenger trên web */
const ZALO_URL = 'https://zalo.me/' + ((typeof CONFIG!=='undefined' && CONFIG.hotline) || '0981410897');
function openZalo(){ try{ fbq('track','Contact',{method:'zalo'}); }catch(e){} window.open(ZALO_URL,'_blank'); return false; }
function trackCall(){ fbq('track','Contact',{method:'phone'}); return true; }

