/* ============ WISHLIST ============ */
function toggleWishlist(pid){
  pid = String(pid);
  const idx = wishlist.findIndex(w=>String(w)===pid);
  // Không hiện thông báo mỗi lần tích/bỏ tích — icon tim + số đếm đã đổi ngay tại chỗ
  if(idx>-1) wishlist.splice(idx,1);
  else wishlist.push(pid);
  updateCounts();
  updateWishIconsForProduct(pid);
  // Trang "Yêu thích" là ngoại lệ duy nhất — vì trang đó CHỈ hiện đúng sản phẩm đã thích, nên
  // khi bỏ thích 1 món phải XOÁ HẲN thẻ đó khỏi danh sách (không chỉ đổi icon) — buộc phải
  // render lại đúng trang này. Các nơi khác (Sản phẩm nổi bật, Tuyển chọn cho bạn, Tổng hợp
  // sản phẩm...) chỉ cần đổi icon tại chỗ, KHÔNG cần dựng lại cả danh sách.
  if(document.getElementById('view-wishlist').classList.contains('active')) renderWishlistPage();
}
/* Cập nhật TẠI CHỖ đúng icon tim của đúng 1 sản phẩm — ở MỌI nơi đang hiện sản phẩm đó cùng
   lúc trên trang (có thể xuất hiện ở nhiều khối cùng lúc: Sản phẩm nổi bật, Tuyển chọn cho
   bạn, Có thể bạn cũng thích...) — không đụng tới DOM của các thẻ sản phẩm KHÁC. Trước đây
   mỗi lần bấm tim sẽ dựng lại TOÀN BỘ HTML của cả danh sách (kể cả ảnh), khiến cả dải sản
   phẩm bị "nháy" lại hết — dù chỉ đổi đúng 1 icon nhỏ. */
function updateWishIconsForProduct(pid){
  const isWished = wishlist.some(w=>String(w)===pid);
  document.querySelectorAll(`.card-wish[data-pid="${pid}"]`).forEach(btn=>{
    btn.classList.toggle('active', isWished);
  });
  if(pdState.product && String(pdState.product.id)===pid) renderWishBtnState();
}
function openWishlistPage(){
  // Ở chế độ landing khoá: nếu giỏ yêu thích ĐANG TRỐNG thì không điều hướng đi đâu cả (mở ra
  // cũng chỉ thấy trang trống, không có gì để xem) — chỉ báo nhẹ bằng toast. Trước đây dù
  // trống vẫn mở trang, và nút duy nhất trên đó ("Về trang chủ") lại bị chính cơ chế khoá
  // landing chặn luôn (goHome() không chạy khi landing-locked) — khiến khách bị KẸT HẲN,
  // không có đường nào thoát ra được nữa.
  if(document.body.classList.contains('landing-locked') && wishlist.length===0){
    showToast(t('wishlist_empty'));
    return;
  }
  closeAllOverlays();
  showView('view-wishlist');
  renderWishlistPage();
}
/* Nút "← Quay lại sản phẩm" — CHỈ hiện khi đang ở chế độ landing khoá (xem CSS .landing-locked
   #wishlistBackBtn trong base.css). Để khách xem xong giỏ yêu thích có đường quay lại đúng
   sản phẩm đang xem, KHÔNG dùng goHome() (bị khoá cố ý ở landing) — mà điều hướng thẳng về
   lại view-product, không "đi lạc" sang trang chủ/duyệt sản phẩm khác. */
function backToProductFromWishlist(){
  if(pdState.product) showView('view-product');
  else showView('view-home');
}
function renderWishlistPage(){
  const grid = document.getElementById('wishlistGrid');
  const isLanding = document.body.classList.contains('landing-locked');
  // Ở chế độ landing khoá: nút CTA khi giỏ trống dùng backToProductFromWishlist() (quay lại
  // đúng sản phẩm đang xem) thay vì goHome() (bị khoá cố ý, không chạy được) — phòng trường
  // hợp khách bỏ thích hết ngay TRONG LÚC đang xem trang này (giỏ về trống tại chỗ).
  if(wishlist.length===0){
    const backFn = isLanding ? 'backToProductFromWishlist()' : 'goHome()';
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">${t('wishlist_empty')}<br><br><a class="btn btn-solid" href="#" onclick="${backFn};return false;">${t('wishlist_cta')}</a></div>`;
    return;
  }
  grid.innerHTML = wishlist.map(pid=>cardHTML(findProduct(pid))).join('');
}

