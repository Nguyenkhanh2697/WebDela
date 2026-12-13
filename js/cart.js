/* ============ CART (ĐƠN NHÁP) ============ */
function cartSubtotal(){ return cart.reduce((s,l)=>s+findProduct(l.pid).price*l.qty,0); }
function renderCartDrawer(){
  const body = document.getElementById('cartBody');
  if(cart.length===0){
    body.innerHTML = `<div class="empty-state">${t('cart_empty')}</div>`;
  } else {
    body.innerHTML = cart.map((l,i)=>{
      const p = findProduct(l.pid);
      return `<div class="cart-line">
        <img src="${p.img1}">
        <div class="cart-line-info">
          <h4>${productName(p)}</h4>
          <div class="meta">${colorName(l.color)} / ${l.size}</div>
          <div class="qty-stepper"><button onclick="changeCartQty(${i},-1)">−</button><span>${l.qty}</span><button onclick="changeCartQty(${i},1)">+</button></div>
          <div style="margin-top:6px;" class="mono">${fmtVND(p.price*l.qty)}</div>
          <button class="remove-link" onclick="removeCartLine(${i})">${currentLang==='en'?'Remove':'Xóa'}</button>
        </div>
      </div>`;
    }).join('');
  }
  document.getElementById('cartFoot').innerHTML = `
    <div class="subtotal-row" style="font-size:16px;"><b>${t('cart_subtotal')}</b><b class="mono">${fmtVND(cartSubtotal())}</b></div>
    <button class="btn btn-solid btn-block" ${cart.length===0?'disabled':''} onclick="openOrderForm('cart')">${t(CONFIG.orderMode==='chat' ? 'pd_buy_now' : 'cart_submit')}</button>
  `;
}
function changeCartQty(i, delta){ cart[i].qty=Math.max(1,cart[i].qty+delta); updateCounts(); renderCartDrawer(); }
function removeCartLine(i){ cart.splice(i,1); updateCounts(); renderCartDrawer(); }
function updateCounts(){
  const cartTotal = cart.reduce((s,l)=>s+l.qty,0);
  // Số = 0 thì ẩn hẳn chấm số (class is-zero) — hiện "0" trông rối và kém chuyên nghiệp
  const setBadge = (el, n)=>{ if(!el) return; el.textContent = n; el.classList.toggle('is-zero', !n); };
  setBadge(document.getElementById('cartCount'), cartTotal);
  setBadge(document.getElementById('stickyCartCount'), cartTotal); // icon giỏ hàng ở thanh sticky (trang chi tiết sản phẩm)
  setBadge(document.getElementById('wishCount'), wishlist.length);
  const mnavWish = document.getElementById('mnavWishCount');
  if(mnavWish) mnavWish.textContent = wishlist.length ? String(wishlist.length) : ''; // số yêu thích ở chân menu mobile
  // Tim ở header: đầy khi có ít nhất 1 sản phẩm yêu thích (js/heart-lottie.js phát animation)
  const hdrHeart = document.querySelector('.icon-btn.js-heart');
  if(hdrHeart) hdrHeart.classList.toggle('active', wishlist.length>0);
}

