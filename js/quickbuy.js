/* ============ TRANG "MUA NHANH" RIÊNG (Quick Buy Page) ============
   Tham khảo icondenim.com: bấm "Mua nhanh" trên thẻ sản phẩm ở bất kỳ đâu → vào thẳng 1 trang
   riêng, gọn, tập trung đúng 1 mục tiêu: chọn màu/size/số lượng và đặt hàng ngay — không cần
   vào trang chi tiết sản phẩm đầy đủ (mô tả, đánh giá...). Sản phẩm cũng TỰ ĐỘNG được thêm vào
   giỏ hàng ngay khi vào trang, tiện cho khách, không cần thao tác thêm.

   Trạng thái (qbState) tách biệt hẳn khỏi pdState (trang chi tiết) — an toàn nếu khách đang
   xem dở trang chi tiết sản phẩm A rồi bấm "Mua nhanh" cho sản phẩm B ở đâu đó khác, không làm
   sai lệch dữ liệu của A. */
let qbState = null;
let qbCartLine = null; // tham chiếu trực tiếp tới dòng giỏ hàng đã tạo cho trang này — đổi màu/size/số lượng sẽ cập nhật NGAY dòng này, không tạo thêm dòng trùng

function openQuickBuyPage(pid){
  if(CONFIG.orderMode === 'chat') return openProduct(pid); // chế độ chat: không có trang đặt nhanh, mở trang sản phẩm
  const p = findProduct(pid);
  // Tự chọn sẵn size khả dụng ĐẦU TIÊN (nếu có) — đỡ bắt khách phải tự bấm chọn khi hầu hết
  // trường hợp chỉ có 1 size hoặc khách sẽ chọn đúng size phổ biến nhất.
  const firstAvailSize = SIZES.find(s=>p.sizes.includes(s) && !p.soldOut.includes(s)) || null;
  qbState = {product:p, color:p.colors[0], size:firstAvailSize, qty:1};
  qbCartLine = null;
  renderQuickBuyPage();
  showView('view-quickbuy');
  window.scrollTo({top:0, behavior:'instant'});
  if(!isHandlingPopState){
    const newUrl = location.pathname + '?qb=' + p.id;
    if(location.pathname + location.search !== newUrl) history.pushState({dela:'quickbuy', pid:p.id}, '', newUrl);
  }
  fbq('track', 'ViewContent', {content_name:productName(p), content_ids:[String(p.id)], content_type:'product', value:p.price, currency:'VND'});
  updateSeoForProduct(p);
  qbAddOrUpdateCart(false); // không hiện thông báo "Đã thêm vào danh sách tư vấn"
}

function renderQuickBuyPage(){
  const p = qbState.product;
  const subtotal = p.price * qbState.qty;
  document.getElementById('quickBuyBody').innerHTML = `
    <a href="#" onclick="closeAllOverlays();openProduct('${p.id}');return false;" class="qb-back-link">← ${t('quickview_detail')}</a>

    <h1 class="qb-page-title">${t('quickbuy_title')}</h1>

    <div class="qb-card">
      <div class="qb-card-head"><span class="qb-step-num">1</span>${t('quickbuy_step_product')}</div>
      <div class="qb-product-head">
        <img src="${p.img1}" class="qb-product-img" alt="${productName(p)}">
        <div>
          <div class="pd-cat">${catName(p.cat)}</div>
          <h2 class="qb-product-name">${productName(p)}</h2>
          <div class="pd-price" style="font-size:20px;">${fmtVND(p.price)}</div>
        </div>
      </div>

      <div class="qv-block">
        <div class="qv-label">${t('pd_color')}: <b>${colorName(qbState.color)}</b></div>
        <div class="swatches">
          ${p.colors.map(c=>`<span class="swatch ${c===qbState.color?'sel':''}" style="background:${colorHex(c)}" onclick="qbSetColor('${c}')"></span>`).join('')}
        </div>
      </div>

      <div class="qv-block">
        <div class="qv-label">${t('filter_size')}</div>
        <div class="qv-sizes">
          ${SIZES.map(s=>{
            const avail = p.sizes.includes(s);
            const soldOut = p.soldOut.includes(s);
            return `<button class="size-opt2 ${qbState.size===s?'sel':''}" ${(!avail||soldOut)?'disabled':''} onclick="qbSetSize('${s}')">${s}</button>`;
          }).join('')}
        </div>
      </div>

      <div class="qv-block" style="margin-bottom:0;">
        <div class="qv-label">${t('pd_qty')}</div>
        <div class="qty-stepper">
          <button onclick="qbQty(-1)">−</button>
          <span id="qbQtyVal">${qbState.qty}</span>
          <button onclick="qbQty(1)">+</button>
        </div>
      </div>
    </div>

    <div class="qb-card">
      <div class="qb-card-head"><span class="qb-step-num">2</span>${t('quickbuy_step_shipping')}</div>
      ${orderFormFieldsHTML()}
    </div>

    <div class="qb-card">
      <div class="qb-card-head"><span class="qb-step-num">3</span>${t('quickbuy_step_confirm')}</div>
      <div id="qbOrderReview">${orderReviewHTML([{pid:p.id, color:qbState.color, size:qbState.size||p.sizes[0], qty:qbState.qty}])}</div>
      <div class="pd-trust-row" style="margin:0;">
        <div class="pd-trust-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg><span>${t('trust_5')}</span></div>
        <div class="pd-trust-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 11-3-6.7"/><path d="M21 3v6h-6"/></svg><span>${t('trust_3')}</span></div>
      </div>
    </div>

    <a href="#" class="qb-ask-fb fb-ui" onclick="return askOnFacebook('${p.id}')">${t('qb_ask_fb')} →</a>

    <div class="qb-sticky-bar">
      <button class="btn btn-solid btn-block order-submit-btn" id="orderConfirmBtn" onclick="qbSubmitOrder(${subtotal})">
        <span>${t('order_confirm')}</span><span class="mono order-submit-price" id="qbSubmitPrice">${fmtVND(subtotal - discountFor([{qty:qbState.qty}], subtotal) + shipFeeFor([{qty:qbState.qty}]))}</span>
      </button>
    </div>
  `;
}

/* Đổi màu/size/số lượng — render lại phần chọn lựa + tóm tắt đơn hàng + giá trên nút, ĐỒNG THỜI
   cập nhật ngay dòng giỏ hàng đã tự thêm (không tạo dòng mới, không để giỏ hàng lệch so với
   lựa chọn hiện tại trên trang). */
function qbSetColor(c){ qbState.color=c; renderQuickBuyPage(); qbAddOrUpdateCart(false); }
function qbSetSize(s){ qbState.size=s; renderQuickBuyPage(); qbAddOrUpdateCart(false); }
function qbQty(delta){
  qbState.qty = Math.max(1, qbState.qty+delta);
  document.getElementById('qbQtyVal').textContent = qbState.qty;
  const subtotal = qbState.product.price * qbState.qty;
  document.getElementById('qbOrderReview').innerHTML = orderReviewHTML([{pid:qbState.product.id, color:qbState.color, size:qbState.size||qbState.product.sizes[0], qty:qbState.qty}]);
  document.getElementById('qbSubmitPrice').textContent = fmtVND(subtotal - discountFor([{qty:qbState.qty}], subtotal) + shipFeeFor([{qty:qbState.qty}]));
  document.querySelector('#orderConfirmBtn').setAttribute('onclick', `qbSubmitOrder(${subtotal})`);
  qbAddOrUpdateCart(false);
}
function qbAddOrUpdateCart(showToastMsg){
  if(!qbState.size) return; // chưa chọn size khả dụng nào (VD hết hàng hết) — chưa thêm được vào giỏ
  if(qbCartLine){
    qbCartLine.color = qbState.color;
    qbCartLine.size = qbState.size;
    qbCartLine.qty = qbState.qty;
  } else {
    qbCartLine = {pid:qbState.product.id, color:qbState.color, size:qbState.size, qty:qbState.qty};
    cart.push(qbCartLine);
  }
  updateCounts();
  if(showToastMsg) showToast(t('toast_added_cart'));
}

function qbSubmitOrder(subtotal){
  if(!qbState.size){ showToast(t('toast_size_required')); return; }
  orderFormMode = 'quick';
  pendingQuickBuyItem = {pid:qbState.product.id, color:qbState.color, size:qbState.size, qty:qbState.qty};
  submitOrder(subtotal);
}
