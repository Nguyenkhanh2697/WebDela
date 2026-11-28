/* ============================================================
   API CLIENT — thay thế hoàn toàn js/firebase-init.js.
   Gọi tới các hàm Cloudflare Pages Functions trong thư mục /functions
   (đã deploy cùng domain với web nên chỉ cần fetch đường dẫn tương đối).
   Cookie phiên đăng nhập admin được trình duyệt tự đính kèm
   (credentials:'same-origin') nên không cần tự quản lý token thủ công.
============================================================ */
const API = {
  async getProducts(){
    const res = await fetch('/api/products');
    if(!res.ok) throw new Error('Không tải được danh sách sản phẩm');
    return res.json();
  },

  async saveProduct(product){
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      credentials: 'same-origin',
      body: JSON.stringify(product)
    });
    if(!res.ok){ const e = await res.json().catch(()=>({})); throw new Error(e.error || 'Lưu sản phẩm thất bại'); }
    return res.json();
  },

  async deleteProduct(id){
    const res = await fetch(`/api/products/${encodeURIComponent(id)}`, {
      method: 'DELETE', credentials: 'same-origin'
    });
    if(!res.ok){ const e = await res.json().catch(()=>({})); throw new Error(e.error || 'Xoá sản phẩm thất bại'); }
    return res.json();
  },

  async uploadFile(file, onProgress){
    // Dùng XMLHttpRequest thay vì fetch để lấy được % tiến độ upload (giống task.on('state_changed') của Firebase)
    return new Promise((resolve, reject)=>{
      const form = new FormData();
      form.append('file', file);
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/upload');
      xhr.withCredentials = true;
      xhr.upload.onprogress = (e)=>{
        if(onProgress && e.lengthComputable) onProgress(Math.round((e.loaded/e.total)*100));
      };
      xhr.onload = ()=>{
        if(xhr.status>=200 && xhr.status<300){
          resolve(JSON.parse(xhr.responseText));
        } else {
          reject(new Error('Upload thất bại: '+xhr.status));
        }
      };
      xhr.onerror = ()=> reject(new Error('Lỗi mạng khi upload'));
      xhr.send(form);
    });
  },

  async getOrders(){
    const res = await fetch('/api/orders', {credentials:'same-origin'});
    if(!res.ok) throw new Error('Không tải được đơn hàng');
    return res.json();
  },

  async submitOrder(order){
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(order)
    });
    if(!res.ok) throw new Error('Gửi đơn hàng thất bại');
    return res.json();
  },

  // Đổi trạng thái / thêm ghi chú cho 1 hay nhiều đơn: {ids, status, note}
  async updateOrders(ids, status, note){
    const res = await fetch('/api/orders', {
      method: 'PATCH', credentials: 'same-origin',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ids, status: status || undefined, note: note || undefined})
    });
    const j = await res.json().catch(()=>({}));
    if(!res.ok) throw new Error(j.error || 'Cập nhật đơn hàng thất bại');
    return j;
  },

  async deleteOrder(id){
    const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
      method: 'DELETE', credentials: 'same-origin'
    });
    if(!res.ok){ const e = await res.json().catch(()=>({})); throw new Error(e.error || 'Xoá đơn hàng thất bại'); }
    return res.json();
  },

  async getReviews(productId){
    const res = await fetch(`/api/reviews?productId=${encodeURIComponent(productId)}`);
    if(!res.ok) throw new Error('Không tải được đánh giá');
    return res.json();
  },

  async getAllReviews(){
    const res = await fetch('/api/reviews', {credentials:'same-origin'});
    if(!res.ok) throw new Error('Không tải được đánh giá');
    return res.json();
  },

  async addReview(review){
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      credentials: 'same-origin',
      body: JSON.stringify(review)
    });
    if(!res.ok){ const e = await res.json().catch(()=>({})); throw new Error(e.error || 'Thêm đánh giá thất bại'); }
    return res.json();
  },

  async updateReview(id, review){
    const res = await fetch(`/api/reviews/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      credentials: 'same-origin',
      body: JSON.stringify(review)
    });
    if(!res.ok){ const e = await res.json().catch(()=>({})); throw new Error(e.error || 'Sửa đánh giá thất bại'); }
    return res.json();
  },

  async deleteReview(id){
    const res = await fetch(`/api/reviews/${encodeURIComponent(id)}`, {
      method: 'DELETE', credentials: 'same-origin'
    });
    if(!res.ok){ const e = await res.json().catch(()=>({})); throw new Error(e.error || 'Xoá đánh giá thất bại'); }
    return res.json();
  },

  async login(email, password){
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      credentials: 'same-origin',
      body: JSON.stringify({email, password})
    });
    if(!res.ok){ const e = await res.json().catch(()=>({})); throw new Error(e.error || 'invalid_credentials'); }
    return res.json();
  },

  async logout(){
    await fetch('/api/logout', {method:'POST', credentials:'same-origin'});
  },

  async me(){
    const res = await fetch('/api/me', {credentials:'same-origin'});
    if(!res.ok) return {loggedIn:false};
    return res.json();
  },

  async getSiteContent(){
    const res = await fetch('/api/site-content');
    if(!res.ok) throw new Error('Không tải được nội dung trang chủ');
    return res.json();
  },

  async saveSiteContent(data){
    const res = await fetch('/api/site-content', {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      credentials: 'same-origin',
      body: JSON.stringify(data)
    });
    if(!res.ok){ const e = await res.json().catch(()=>({})); throw new Error(e.error || 'Lưu nội dung thất bại'); }
    return res.json();
  }
};
