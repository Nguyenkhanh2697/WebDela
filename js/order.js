/* ============ MÀN "CẢM ƠN" (/cam-on) ============
   Dùng chung cho cả 2 trường hợp: (1) khách vừa đặt hàng xong trong phiên này — có sẵn dữ
   liệu đơn thật (mã đơn, danh sách sản phẩm, tổng tiền) để hiện khối "hoá đơn"; (2) khách/bot
   vào THẲNG link /cam-on (tải mới trang, ví dụ nền tảng quảng cáo ghé kiểm tra link) — không
   có dữ liệu đơn cụ thể, ẩn khối hoá đơn đi, chỉ hiện lời cảm ơn + 3 bước tiếp theo, KHÔNG
   bịa dữ liệu giả. */
function showThankYou(order){
  // set() an toàn — nếu thiếu 1 phần tử nào đó (VD do deploy thiếu file index.html mới nhất)
  // thì bỏ qua đúng phần tử đó thôi, KHÔNG làm vỡ toàn bộ hàm khiến cả màn cảm ơn không hiện
  // ra được (trước đây 1 phần tử null là literal lỗi to, chặn đứng toàn bộ các dòng phía sau).
  const set = (id, text) => { const el = document.getElementById(id); if(el) el.textContent = text; };

  set('tyEyebrow', t('ty_eyebrow'));
  set('tyThanksTitle', t('order_success_thanks_title'));
  set('tySubtitle', t('order_success_delivery_note'));
  set('tyMessengerBtn', t('order_open_messenger'));

  const receipt = document.getElementById('tyReceipt');
  if(receipt){
    if(order && order.items && order.items.length){
      set('tyReceiptOrderLabel', t('ty_order_no_label'));
      set('tyReceiptOrderNo', order.orderNo);
      const itemsEl = document.getElementById('tyReceiptItems');
      if(itemsEl) itemsEl.innerHTML = order.items.map(it=>`
        <div class="ty-receipt-item">
          <div>
            <div class="ty-receipt-item-name">${dlEsc(it.name)}</div>
            <div class="ty-receipt-item-meta">${dlEsc(it.color)} / ${dlEsc(it.size)} × ${Number(it.qty)||0}</div>
          </div>
          <div class="ty-receipt-item-price mono">${fmtVND(it.price*it.qty)}</div>
        </div>
      `).join('') + `
        <div class="ty-receipt-item ty-receipt-item-sum">
          <div>${t('order_subtotal')}</div>
          <div class="mono">${fmtVND(order.subtotal)}</div>
        </div>
        ${order.discount ? `<div class="ty-receipt-item ty-receipt-item-sum">
          <div>${discountLabel()}</div>
          <div class="mono">-${fmtVND(order.discount)}</div>
        </div>` : ''}
        <div class="ty-receipt-item ty-receipt-item-sum">
          <div>${t('order_shipping')}</div>
          <div class="mono">${fmtShip(order.shippingFee||0)}</div>
        </div>
      `;
      set('tyReceiptTotalLabel', t('order_total'));
      set('tyReceiptTotal', fmtVND((order.subtotal||0) - (order.discount||0) + (order.shippingFee||0)));
      receipt.style.display = 'block';
    } else {
      receipt.style.display = 'none';
    }
  }

  const stepsEl = document.getElementById('tySteps');
  if(stepsEl) stepsEl.innerHTML = [1,2,3].map(n=>`
    <div class="ty-step">
      <div class="ty-step-num">0${n}</div>
      <div class="ty-step-body"><h4>${t('ty_step'+n+'_title')}</h4><p>${t('ty_step'+n+'_body')}</p></div>
    </div>
  `).join('');

  // Nếu view-thankyou không tồn tại trong DOM (bản index.html cũ chưa có), showView() sẽ tự
  // báo lỗi rõ ràng trong Console thay vì im lặng — dễ chẩn đoán hơn khi debug từ xa.
  if(document.getElementById('view-thankyou')){
    showView('view-thankyou');
    const head = document.querySelector('#view-thankyou .section-head');
    if(head) head.classList.add('in-view');
  } else {
    console.error('[Déla] Không tìm thấy #view-thankyou trong trang, index.html đang deploy có thể là bản cũ, chưa có màn Cảm ơn mới.');
  }
  if(location.pathname !== '/cam-on') history.pushState({}, '', '/cam-on');
}

/* Khung tóm tắt đơn hàng (ảnh + tên + phân loại + giá từng dòng, rồi tạm tính/ship/tổng) —
   TÁCH RIÊNG để dùng chung được cả ở popup đặt hàng (modal) LẪN trang "Mua nhanh" riêng —
   sửa 1 chỗ, đồng bộ cả 2 nơi, không phải chỉnh trùng lặp. */
function orderReviewHTML(items){
  const subtotal = items.reduce((s,l)=>s+findProduct(l.pid).price*l.qty,0);
  const ship = shipFeeFor(items);
  const disc = discountFor(items, subtotal);
  const total = subtotal - disc + ship;
  return `<div class="order-review">
    <div class="order-review-items">
      ${items.map(l=>{
        const p=findProduct(l.pid);
        const img = (p.images && p.images[0]) || p.img || '';
        return `<div class="order-line-item">
          <img class="order-line-img" src="${img}" alt="">
          <div class="order-line-info">
            <div class="order-line-name">${productName(p)}</div>
            <div class="order-line-variant">${colorName(l.color)} / ${l.size} · × ${l.qty}</div>
          </div>
          <div class="order-line-price mono">${fmtVND(p.price*l.qty)}</div>
        </div>`;
      }).join('')}
    </div>
    <div class="ln"><span>${t('order_subtotal')}</span><span class="mono">${fmtVND(subtotal)}</span></div>
    ${disc ? `<div class="ln"><span>${discountLabel()}</span><span class="mono">-${fmtVND(disc)}</span></div>` : ''}
    <div class="ln"><span>${t('order_shipping')}</span><span class="mono">${fmtShip(ship)}</span></div>
    <div class="ln" style="border-top:1px solid var(--line); padding-top:8px; margin-top:6px;"><b>${t('order_total')}</b><b class="mono" style="font-size:16px;">${fmtVND(total)}</b></div>
  </div>`;
}
/* Các ô nhập thông tin giao hàng (tên/SĐT/tỉnh/phường/địa chỉ/ghi chú) — cũng tách riêng vì lý
   do tương tự. validateOrderForm()/submitOrder() chỉ cần đúng các id này tồn tại trong trang
   (dù nằm trong modal hay trong 1 trang riêng đều hoạt động y hệt, không cần sửa gì thêm). */
function orderFormFieldsHTML(){
  return `
    <div class="form-row" id="ofNameRow"><label>${t('order_name')}</label><input id="ofName" placeholder="${currentLang==='en'?'Jane Doe':'Nguyễn Thị A'}" oninput="clearFieldError('ofNameRow')"><p class="field-error" id="ofNameErr"></p></div>
    <div class="form-row" id="ofPhoneRow"><label>${t('order_phone')}</label><input id="ofPhone" placeholder="09xx xxx xxx" inputmode="tel" oninput="clearFieldError('ofPhoneRow')"><p class="field-error" id="ofPhoneErr"></p></div>
    <div class="form-row" id="ofProvinceRow">
      <label>${t('order_province')}</label>
      <select id="ofProvince" onchange="clearFieldError('ofProvinceRow')">
        <option value="">${t('order_province_placeholder')}</option>
        ${PROVINCES.map(pName=>`<option value="${pName}">${pName}</option>`).join('')}
      </select>
      <p class="field-error" id="ofProvinceErr"></p>
    </div>
    <div class="form-row" id="ofWardRow"><label>${t('order_ward')}</label><input id="ofWard" placeholder="${currentLang==='en'?'e.g. Ward 5, Cau Giay':'VD: Phường Cầu Giấy'}" oninput="clearFieldError('ofWardRow')"><p class="field-error" id="ofWardErr"></p></div>
    <div class="form-row" id="ofAddressRow"><label>${t('order_address')}</label><input id="ofAddress" placeholder="${currentLang==='en'?'House no., street':'Số nhà, tên đường'}" oninput="clearFieldError('ofAddressRow')"><p class="field-error" id="ofAddressErr"></p></div>
    <div class="form-row"><label>${t('order_note')}</label><textarea id="ofNote" rows="2" placeholder="${currentLang==='en'?'e.g. deliver during office hours, gift wrap...':'VD: giao giờ hành chính, gói quà...'}"></textarea></div>
  `;
}
function openOrderForm(mode){
  // Chế độ 'chat' (CONFIG.orderMode): không mở form đặt hàng trên web — chuyển sang nhắn Messenger
  if(CONFIG.orderMode === 'chat'){
    if(mode === 'cart'){ closeAllOverlays(); return askOnFacebookCart(); }
    const it = mode==='quick' && typeof pendingQuickBuyItem!=='undefined' ? pendingQuickBuyItem : null;
    return askOnFacebook(it ? it.pid : null, 'order', it);
  }
  orderFormMode = mode;
  orderSubmitting = false;
  const items = mode==='single'
    ? [{pid:pdState.product.id, color:pdState.color, size:pdState.size||pdState.product.sizes[0], qty:pdState.qty}]
    : mode==='quick'
    ? [pendingQuickBuyItem]
    : cart;
  if(items.length===0 || !items[0] || (mode==='single' && !pdState.size) || (mode==='quick' && !pendingQuickBuyItem.size)){
    showToast(t('toast_size_required')); return;
  }
  const subtotal = items.reduce((s,l)=>s+findProduct(l.pid).price*l.qty,0);
  const total = subtotal - discountFor(items, subtotal) + shipFeeFor(items);
  document.getElementById('orderFormBody').innerHTML = `
    <h3 style="font-weight:400; text-transform:uppercase; letter-spacing:.08em; font-size:15px; margin-top:0;">${t('order_title')}</h3>
    ${orderReviewHTML(items)}
    ${orderFormFieldsHTML()}
    <button class="btn btn-solid btn-block order-submit-btn" style="margin-bottom:10px;" id="orderConfirmBtn" onclick="submitOrder(${subtotal})">
      <span>${t('order_confirm')}</span><span class="mono order-submit-price">${fmtVND(total)}</span>
    </button>
  `;
  closeAllOverlays();
  openModal('orderFormModal');
  fbq('track', 'InitiateCheckout', {value: total, currency:'VND', num_items: items.reduce((s,l)=>s+l.qty,0), content_ids: items.map(l=>String(l.pid)), content_type:'product'});
}

function clearFieldError(rowId){
  document.getElementById(rowId).classList.remove('has-error');
}
function setFieldError(rowId, errId, msg){
  document.getElementById(rowId).classList.add('has-error');
  document.getElementById(errId).textContent = msg;
}
function validateOrderForm(){
  const name = document.getElementById('ofName').value.trim();
  const phone = document.getElementById('ofPhone').value.trim();
  const province = document.getElementById('ofProvince').value;
  const ward = document.getElementById('ofWard').value.trim();
  const addressDetail = document.getElementById('ofAddress').value.trim();
  let firstInvalidId = null;
  ['ofNameRow','ofPhoneRow','ofProvinceRow','ofWardRow','ofAddressRow'].forEach(clearFieldError);

  const msgVi = { nameRequired:'Vui lòng nhập họ và tên', nameShort:'Tên quá ngắn, vui lòng nhập đầy đủ họ tên',
    phoneRequired:'Vui lòng nhập số điện thoại', phoneInvalid:'Số điện thoại không hợp lệ (VD: 0901234567)',
    provinceRequired:'Vui lòng chọn tỉnh/thành phố', wardRequired:'Vui lòng nhập phường/xã',
    addressRequired:'Vui lòng nhập địa chỉ nhận hàng', addressShort:'Vui lòng nhập địa chỉ đầy đủ hơn (số nhà, tên đường)' };
  const msgEn = { nameRequired:'Please enter your full name', nameShort:'Name is too short, please enter your full name',
    phoneRequired:'Please enter your phone number', phoneInvalid:'Invalid phone number (e.g. 0901234567)',
    provinceRequired:'Please select a province/city', wardRequired:'Please enter your ward/commune',
    addressRequired:'Please enter your delivery address', addressShort:'Please enter a more complete address' };
  const msg = currentLang==='en' ? msgEn : msgVi;

  if(!name){ setFieldError('ofNameRow','ofNameErr',msg.nameRequired); firstInvalidId = firstInvalidId||'ofName'; }
  else if(name.length < 2){ setFieldError('ofNameRow','ofNameErr',msg.nameShort); firstInvalidId = firstInvalidId||'ofName'; }

  const phoneDigits = phone.replace(/[\s.-]/g,'');
  const phonePattern = /^(0\d{9}|\+84\d{9})$/;
  if(!phone){ setFieldError('ofPhoneRow','ofPhoneErr',msg.phoneRequired); firstInvalidId = firstInvalidId||'ofPhone'; }
  else if(!phonePattern.test(phoneDigits)){ setFieldError('ofPhoneRow','ofPhoneErr',msg.phoneInvalid); firstInvalidId = firstInvalidId||'ofPhone'; }

  if(!province){ setFieldError('ofProvinceRow','ofProvinceErr',msg.provinceRequired); firstInvalidId = firstInvalidId||'ofProvince'; }

  if(!ward){ setFieldError('ofWardRow','ofWardErr',msg.wardRequired); firstInvalidId = firstInvalidId||'ofWard'; }

  if(!addressDetail){ setFieldError('ofAddressRow','ofAddressErr',msg.addressRequired); firstInvalidId = firstInvalidId||'ofAddress'; }
  else if(addressDetail.length < 5){ setFieldError('ofAddressRow','ofAddressErr',msg.addressShort); firstInvalidId = firstInvalidId||'ofAddress'; }

  if(firstInvalidId){
    document.getElementById(firstInvalidId).focus();
    return null;
  }
  const address = `${addressDetail}, ${ward}, ${province}`;
  return {name, phone, address, note: document.getElementById('ofNote').value.trim()};
}

let orderSubmitting = false; // chặn bấm liên tiếp "Xác nhận đặt hàng" khi form đang xử lý
function submitOrder(subtotal){
  if(orderSubmitting) return;
  const valid = validateOrderForm();
  if(!valid) return;
  orderSubmitting = true;
  const confirmBtn = document.getElementById('orderConfirmBtn');
  if(confirmBtn){
    confirmBtn.disabled = true;
    confirmBtn.textContent = currentLang==='en' ? 'Processing...' : 'Đang xử lý...';
  }
  const {name, phone, address, note} = valid;

  const items = orderFormMode==='single'
    ? [{pid:pdState.product.id, color:pdState.color, size:pdState.size, qty:pdState.qty}]
    : orderFormMode==='quick'
    ? [pendingQuickBuyItem]
    : cart;
  const orderNo = 'DL'+Math.floor(100000+Math.random()*900000);
  const now = new Date();
  const timeStr = now.toLocaleString('vi-VN');
  const ship = shipFeeFor(items);   // đơn từ CONFIG.freeShipMinQty sản phẩm → 0đ
  const disc = discountFor(items, subtotal); // đơn từ CONFIG.discountMinQty sản phẩm → giảm CONFIG.discountPct%
  const total = subtotal - disc + ship;

  const colVi = {order:'Mã đơn', time:'Thời gian', product:'Sản phẩm', color:'Màu', size:'Size', qty:'Số lượng', unitPrice:'Đơn giá', total:'Thành tiền', customer:'Khách hàng', phone:'Số điện thoại', address:'Địa chỉ', note:'Ghi chú'};
  const colEn = {order:'Order No', time:'Date/Time', product:'Product', color:'Color', size:'Size', qty:'Qty', unitPrice:'Unit Price', total:'Total', customer:'Customer', phone:'Phone', address:'Address', note:'Note'};
  const col = currentLang==='en' ? colEn : colVi;
  
  items.forEach(l=>{
    const p = findProduct(l.pid);
    orderLog.push({
      [col.order]: orderNo,
      [col.time]: timeStr,
      [col.product]: productName(p),
      [col.color]: colorName(l.color),
      [col.size]: l.size,
      [col.qty]: l.qty,
      [col.unitPrice]: p.price,
      [col.total]: p.price*l.qty,
      [col.customer]: name,
      [col.phone]: phone,
      [col.address]: address,
      [col.note]: note
    });
  });
  updateCounts();

  // Đẩy dữ liệu đơn hàng chuẩn hóa lên Server
  // subtotal = tiền hàng thôi (chưa gồm ship, để không phá cột "Tổng tiền hàng" sẵn có trên
  // Google Sheet); thêm 2 trường mới shippingFee/total riêng — cần tự thêm cột tương ứng
  // trên Google Apps Script/Sheet nếu muốn hiện "Phí ship"/"Tổng cộng" ở đó.
  const payload = {
    orderNo, 
    name, 
    phone, 
    address, 
    note,
    createdAt: now.toISOString(),
    items: items.map(l=>{ 
      const p = findProduct(l.pid); 
      return {
        // Ưu tiên lấy Mã SP điền ngắn (code/sku/pid), không lấy UUID hệ thống
        pid: p.code || p.sku || p.pid || p.id || l.pid,
        name: productName(p), 
        color: colorName(l.color), 
        size: l.size, 
        qty: l.qty, 
        price: p.price
      }; 
    }),
    subtotal,
    discount: disc,     // trường mới: số tiền được giảm (0 nếu không đủ điều kiện)
    shippingFee: ship,
    total,
    lang: currentLang,
    // Gắn kèm UTM từ link quảng cáo (nếu có, xem js/utm.js) — để biết đúng đơn này ra từ
    // chiến dịch/content quảng cáo nào, không chỉ biết chung chung "có đơn".
    ...(function(){
      const utm = (typeof getStoredUTM === 'function') ? getStoredUTM() : {};
      return {
        utmSource: utm.utm_source || '', utmMedium: utm.utm_medium || '', utmCampaign: utm.utm_campaign || '',
        utmContent: utm.utm_content || '', utmTerm: utm.utm_term || '',
        fbclid: utm.fbclid || '', gclid: utm.gclid || '', landingPage: utm.landingPage || ''
      };
    })()
  };

  // Gọi API Backend Server (Backend sẽ tự bắn sang Google Sheet duy nhất 1 lần).
  // QUAN TRỌNG: "Mua hàng" (Purchase) và hiện màn Cảm ơn giờ chỉ chạy SAU KHI lưu đơn
  // THÀNH CÔNG (bên trong .then()) — trước đây bắn Purchase ngay lập tức, không đợi kết quả
  // lưu đơn, nên nếu mạng lỗi/server lỗi, Facebook vẫn tính là "đã mua hàng" dù đơn thực ra
  // CHƯA CHẮC được lưu — dữ liệu quảng cáo sai lệch, tối ưu nhầm hướng. sessionStorage dùng để
  // chặn bắn trùng Purchase cho cùng 1 mã đơn (đề phòng code chạy lại/bấm lại nhiều lần).
  if(typeof API !== 'undefined' && API.submitOrder){
    API.submitOrder(payload).then(()=>{
      if(sessionStorage.getItem('trackedOrder') === orderNo) return; // đã bắn Pixel cho đúng đơn này rồi, không bắn lại
      sessionStorage.setItem('trackedOrder', orderNo);

      fbq('track', 'Lead', {content_name:'order_confirmed', value: total, currency:'VND', content_ids: items.map(l=>String(l.pid)), content_type:'product'});
      // Sự kiện "Purchase" — sự kiện chuẩn mà hầu hết nền tảng quảng cáo (Facebook/TikTok/
      // Google) dùng để tối ưu quảng cáo mua hàng, tách biệt với "Lead" (đăng ký quan tâm).
      // Giá trị dùng "total" (đã gồm ship) để đúng doanh thu thực tế, không phải chỉ tiền hàng.
      // content_ids: gửi kèm đúng mã (các) sản phẩm trong đơn — để Facebook biết CHÍNH XÁC đơn
      // hàng này mua sản phẩm nào, giúp tối ưu quảng cáo catalog/Advantage+ đúng theo sản phẩm.
      fbq('track', 'Purchase', {value: total, currency:'VND', content_type:'product', content_ids: items.map(l=>String(l.pid)), num_items: items.reduce((s,l)=>s+l.qty,0)});

      // Đóng popup đặt hàng lại, chuyển sang MÀN THẬT "Cảm ơn" (không phải nội dung trong popup
      // nữa) — kèm đổi URL sang /cam-on, và truyền đúng dữ liệu đơn thật để hiện khối hoá đơn.
      closeAllOverlays();
      try{
        showThankYou({
          orderNo,
          subtotal,
          shippingFee: ship,
          discount: disc,
          items: items.map(l=>{
            const p = findProduct(l.pid);
            return {name: productName(p), color: colorName(l.color), size: l.size, qty: l.qty, price: p.price};
          })
        });
      }catch(err){
        console.error('[Déla] Lỗi khi hiện màn Cảm ơn:', err);
        showToast(t('order_success_thanks_title') + ' — ' + t('ty_order_no_label') + ': ' + orderNo);
        goHome();
      }
    }).catch(err=>{
      console.error('[Déla] Lỗi gửi đơn hàng:', err);
      saveOrderLogToStorage();
      // KHÔNG bắn Purchase, KHÔNG hiện màn Cảm ơn — vì đơn chưa chắc đã lưu thành công.
      showToast(currentLang==='en' ? 'Something went wrong, please try again' : 'Có lỗi xảy ra, vui lòng thử lại');
      orderSubmitting = false;
      if(confirmBtn){ confirmBtn.disabled = false; confirmBtn.textContent = t('order_confirm'); }
    });
  }

  const itemsText = items.map(l=>{ const p=findProduct(l.pid); return `${productName(p)} (${colorName(l.color)}/${l.size}) x${l.qty}`; }).join(', ');
  const message = currentLang==='en'
    ? `Hello ${CONFIG.shopName}, I'd like to order: ${itemsText}. Subtotal: ${fmtVND(subtotal)}${disc?` - Discount ${CONFIG.discountPct}%: ${fmtVND(disc)}`:''} + Shipping: ${fmtShip(ship)} = Total: ${fmtVND(total)}. Order No: ${orderNo}. Recipient: ${name} - ${phone}. Address: ${address}.${note?' Note: '+note:''}`
    : `Xin chào ${CONFIG.shopName}, tôi muốn đặt: ${itemsText}. Tạm tính: ${fmtVND(subtotal)}${disc?` - Giảm ${CONFIG.discountPct}%: ${fmtVND(disc)}`:''} + Phí ship: ${fmtShip(ship)} = Tổng cộng: ${fmtVND(total)}. Mã đơn: ${orderNo}. Người nhận: ${name} - ${phone}. Địa chỉ: ${address}.${note?' Ghi chú: '+note:''}`;
  window._pendingMessage = message;

  if(orderFormMode==='cart'){ cart = []; updateCounts(); }
  if(orderFormMode==='quick'){
    pendingQuickBuyItem = null;
    // Nếu đơn này đặt qua trang "Mua nhanh" riêng — dòng giỏ hàng tạm (tự thêm lúc vào trang)
    // cần xoá đi, vì đơn đã đặt xong rồi, để lại sẽ bị trùng lặp nếu khách quay lại xem giỏ.
    if(typeof qbCartLine !== 'undefined' && qbCartLine){
      const idx = cart.indexOf(qbCartLine);
      if(idx>-1){ cart.splice(idx,1); updateCounts(); }
      qbCartLine = null;
    }
  }
}