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
/* Các link dưới đây là MẶC ĐỊNH — admin đổi được ở Trang quản trị → Nội dung trang chủ → "Liên hệ & liên kết"
   (loadSiteContent trong js/home.js ghi đè vào CONFIG.fanpageUrl / messengerChat / fbPageChat / zalo). */
function messengerLink(){ return CONFIG.fanpageUrl || 'https://www.facebook.com/profile.php?id=61588452441319'; }
/* Nhắn Facebook tư vấn về 1 sản phẩm (thay cho giỏ hàng đang tạm ẩn): mở thẳng khung chat Messenger
   của Fanpage, soạn sẵn tin nhắn có mã + tên mẫu, size/màu khách đang chọn và link sản phẩm —
   nhân viên biết ngay khách hỏi mẫu nào. (Messenger có thể bỏ qua tin soạn sẵn ở một số máy, vẫn mở chat bình thường.) */
function messengerChatLink(){ return CONFIG.messengerChat || 'https://m.me/61588452441319'; }
function fbPageChatLink(){ return CONFIG.fbPageChat || 'https://www.facebook.com/messages/t/1040432755812740'; } // hộp chat Fanpage trên facebook.com (máy tính)
function askOnFacebook(pid, intent, item){
  const st = item || (pid ? (typeof qbState!=='undefined' && qbState ? qbState : {}) : (typeof pdState!=='undefined' ? pdState : {}));
  const p = pid ? PRODUCTS.find(x=>x.id===pid) : st.product;
  const order = intent === 'order';
  /* Tin nhắn soạn sẵn — mỗi thông tin 1 dòng cho nhân viên đọc nhanh; link ngắn /p/<mã> ở CUỐI để
     Messenger hiện thẻ xem trước có ẢNH sản phẩm (xem functions/p/[code].js). */
  let text = order ? 'Chào Déla, mình muốn đặt mẫu này:' : 'Chào Déla, mình cần tư vấn mẫu này:';
  if(p){
    const name = String(p.name || productName(p)).replace(/\s*\([^)]*\)\s*$/, '');
    const lines = [];
    if(p.code) lines.push('• Mã: ' + p.code);
    lines.push('• Mẫu: ' + name);
    if(st.color) lines.push('• Màu: ' + colorName(st.color));
    lines.push('• Size: ' + (st.size || 'nhờ shop tư vấn giúp'));
    if(order) lines.push('• Số lượng: ' + (st.qty || 1));
    lines.push('• Giá: ' + fmtVND(p.price));
    text += '\n' + lines.join('\n') + '\n' + location.origin + '/p/' + encodeURIComponent(p.code || p.id);
  }
  try{ fbq('track', order ? 'Lead' : 'Contact', {method:'messenger', content_ids: p ? [String(p.id)] : []}); }catch(e){}
  return sendFbText(text);
}
/* Đặt cả giỏ hàng qua Messenger (chế độ 'chat'): liệt kê từng món + tạm tính */
function askOnFacebookCart(){
  if(!cart.length) return false;
  const lines = cart.map((l,i)=>{
    const p = findProduct(l.pid); if(!p) return '';
    const name = String(p.name || productName(p)).replace(/\s*\([^)]*\)\s*$/, '');
    return (i+1) + '. ' + (p.code ? p.code + ' – ' : '') + name + ' · ' + colorName(l.color) + ' · size ' + l.size +
           ' · SL ' + l.qty + ' · ' + fmtVND(p.price*l.qty) + '\n   ' + location.origin + '/p/' + encodeURIComponent(p.code || p.id);
  }).filter(Boolean);
  const text = 'Chào Déla, mình muốn đặt các mẫu này:\n' + lines.join('\n') + '\nTạm tính: ' + fmtVND(cartSubtotal());
  try{ fbq('track', 'Lead', {method:'messenger', content_ids: cart.map(l=>String(l.pid))}); }catch(e){}
  return sendFbText(text);
}
function sendFbText(text){
  // Máy tính: m.me chuyển sang messenger.com — trang này bắt đăng nhập RIÊNG dù đã đăng nhập Facebook.
  // Nên mở thẳng hộp chat với Fanpage trên facebook.com (dùng luôn phiên đăng nhập Facebook sẵn có).
  // Hộp chat này không nhận tin soạn sẵn → chép sẵn nội dung, khách chỉ cần dán (Ctrl/⌘+V) rồi gửi.
  // Điện thoại: m.me mở thẳng app Messenger, có sẵn tin nhắn.
  const desktop = window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches;
  if(desktop){
    fbOrderDialog(text);
  } else {
    const chat = messengerChatLink();
    window.open(chat + (chat.indexOf('?') < 0 ? '?' : '&') + 'text=' + encodeURIComponent(text), '_blank');
  }
  return false;
}
/* Máy tính: hộp nhỏ hiện sẵn tin nhắn + nút "Sao chép & mở chat". Phải chép XONG rồi mới mở tab chat —
   nếu mở tab ngay, trang mất focus và trình duyệt chặn việc chép (khung chat sẽ trống). */
function fbCopy(text){
  const ta = document.getElementById('fbodText');
  try{ ta.focus(); ta.select(); if(document.execCommand('copy')) return Promise.resolve(); }catch(e){}
  return navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject();
}
function fbOrderDialog(text){
  let d = document.getElementById('fbOrderDlg');
  if(!d){
    d = document.createElement('div'); d.id = 'fbOrderDlg'; d.className = 'fbod';
    d.innerHTML = `<div class="fbod-bg" onclick="closeFbOrderDialog()"></div>
      <div class="fbod-box" role="dialog" aria-modal="true" aria-labelledby="fbodTitle">
        <button class="fbod-x" onclick="closeFbOrderDialog()" aria-label="Đóng">✕</button>
        <h3 id="fbodTitle">${t('fbod_title')}</h3>
        <p class="fbod-sub">${t('fbod_sub')}</p>
        <textarea id="fbodText" readonly rows="8"></textarea>
        <button class="btn btn-solid btn-block" id="fbodGo">${t('fbod_go')}</button>
        <p class="fbod-alt">${t('fbod_alt')} <a href="tel:${CONFIG.hotline}">${CONFIG.hotline.replace(/^(\d{4})(\d{3})(\d+)$/, '$1 $2 $3')}</a></p>
      </div>`;
    document.body.appendChild(d);
  }
  d.querySelector('#fbodText').value = text;
  d.querySelector('#fbodGo').onclick = function(){
    fbCopy(text).then(()=>showToast(t('fb_copied')), ()=>{}).finally(()=>{ window.open(fbPageChatLink(), '_blank'); closeFbOrderDialog(); });
  };
  d.classList.add('show');
}
function closeFbOrderDialog(){ const d = document.getElementById('fbOrderDlg'); if(d) d.classList.remove('show'); }
function openMessenger(){ fbq('track','Contact',{method:'messenger'}); window.open(messengerLink(),'_blank'); return false; }
/* Zalo của shop — thay cho mọi nút Messenger trên web */
function zaloLink(){ return 'https://zalo.me/' + (CONFIG.zalo || CONFIG.hotline || '0981410897'); }
function openZalo(){ try{ fbq('track','Contact',{method:'zalo'}); }catch(e){} window.open(zaloLink(),'_blank'); return false; }
function trackCall(){ fbq('track','Contact',{method:'phone'}); return true; }

