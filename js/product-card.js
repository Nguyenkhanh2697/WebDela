/* Ảnh thứ 2 (đổi ảnh khi rê chuột) chỉ tải trên máy có chuột — điện thoại không rê chuột được nên
   ảnh này luôn ẩn, trước đây vẫn bị tải → mỗi thẻ tốn gấp đôi dung lượng, trang chủ nặng và giật. */
const CARD_CAN_HOVER = !!(window.matchMedia && matchMedia('(hover:hover)').matches);
/* ============ PRODUCT CARD ============ */
/* Nhãn chữ nhỏ phía trên tên sản phẩm (kiểu nhà mốt: "Mới", "Đặt trước", "-20%"...) — thay cho khung badge đè lên ảnh */
function cardTagText(p, allSoldOut){
  if(allSoldOut) return t('badge_soldout');
  const out = [];
  if(p.badge==='sale' && p.oldPrice) out.push('-'+Math.round((1-p.price/p.oldPrice)*100)+'%');
  else if(p.badge==='new' || p.isNew) out.push(t('badge_new'));
  if(p.isPreOrder) out.push(t('badge_preorder'));
  return out.join(' · ');
}
function cardHTML(p){
  const isWished = wishlist.some(w=>String(w)===String(p.id));
  const soldOutList = p.soldOut || [];
  const allSoldOut = p.sizes && p.sizes.length>0 && p.sizes.every(s=>soldOutList.includes(s));
  let badgeHTML = '';
  if(allSoldOut){
    badgeHTML = `<span class="badge soldout">${t('badge_soldout')}</span>`;
  } else {
    if(p.badge==='sale') badgeHTML += `<span class="badge sale">-${Math.round((1-p.price/p.oldPrice)*100)}%</span>`;
    else if(p.badge==='new') badgeHTML += `<span class="badge new">${t('badge_new')}</span>`;
    if(p.isPreOrder) badgeHTML += `<span class="badge preorder">${t('badge_preorder')}</span>`;
    if(p.stock<=4) badgeHTML += `<span class="badge low">${t('badge_low')} ${p.stock}</span>`;
  }
  return `
  <div class="card ${allSoldOut?'is-soldout':''}">
    <div class="card-img" onclick="openProduct('${p.id}')" style="cursor:pointer;">
      <img class="img1" src="${p.img1}" alt="${productName(p)}" loading="lazy" decoding="async" onload="this.parentElement.classList.add('img-loaded')" onerror="this.parentElement.classList.add('img-loaded')">
      ${CARD_CAN_HOVER && p.img2 && p.img2!==p.img1 ? `<img class="img2" src="${p.img2}" alt="" loading="lazy" decoding="async">` : ''}
      <div class="card-badges">${badgeHTML}</div>
      <button class="card-wish ${isWished?'active':''}" data-pid="${p.id}" onclick="event.stopPropagation();toggleWishlist('${p.id}')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12.1 8.64l-.1.1-.11-.1C10.14 6.9 7.1 7.13 5.36 9.03c-1.6 1.74-1.55 4.42.14 6.1L12 21.35l6.5-6.22c1.69-1.68 1.74-4.36.14-6.1-1.74-1.9-4.78-2.13-6.54-.39z"/></svg>
      </button>
      <button class="card-quick" title="${t('quick_view')}" onclick="event.stopPropagation();openQuickBuyPage('${p.id}')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 7h15l-1.5 9.5a2 2 0 01-2 1.5H8.5a2 2 0 01-2-1.5L5 4H2"/><circle cx="9" cy="21" r="1"/><circle cx="18" cy="21" r="1"/></svg>
      </button>
    </div>
    <div class="card-info">
      <div class="cat">${catName(p.cat)}</div>
      <div class="card-tag">${cardTagText(p, allSoldOut)}</div>
      <h3>${productName(p)}</h3>
      <div class="price-row">
        ${p.oldPrice?`<span class="price-old">${fmtVND(p.oldPrice)}</span>`:''}
        <span class="${p.oldPrice?'price-new':''}">${fmtVND(p.price)}</span>
        ${p.isPreOrder?`<span class="price-preorder-tag">${t('badge_preorder')}</span>`:''}
      </div>
      <div class="swatches">${p.colors.map(c=>`<span class="swatch" style="background:${colorHex(c)}"></span>`).join('')}</div>
    </div>
  </div>`;
}

