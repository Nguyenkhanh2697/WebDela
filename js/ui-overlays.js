/* ============ MODALS / DRAWERS / OVERLAYS ============ */
function openCart(){ closeAllOverlays(); renderCartDrawer(); document.getElementById('cartDrawer').classList.add('show'); document.getElementById('overlayBg').classList.add('show'); }
function openModal(id){ document.getElementById('overlayBg').classList.add('show'); document.getElementById(id).classList.add('show'); }
function closeAllOverlays(){
  document.querySelectorAll('.drawer, .modal-center, .search-panel').forEach(el=>el.classList.remove('show'));
  document.getElementById('overlayBg').classList.remove('show');
  // Nếu URL đang có ?ty=1 (đổi tạm lúc đặt hàng thành công để quảng cáo nhận diện) mà khách
  // đóng màn/rời đi thì trả URL về "/" bình thường — tránh thanh địa chỉ kẹt lại trong lúc
  // khách tiếp tục lướt các phần khác của web.
  if(location.search.indexOf('ty=1')!==-1) history.replaceState({}, '', '/');
}

