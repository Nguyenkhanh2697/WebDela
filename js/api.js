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

  /* Nén ảnh ngay trên máy trước khi upload: cạnh dài tối đa 1600px, JPEG chất lượng 85% (ảnh có nền
     trong suốt thì dùng WebP để giữ trong suốt). Ảnh gốc từ điện thoại/AI thường 1–3MB → còn khoảng
     150–300KB, khách tải web nhanh hơn hẳn. Ảnh đã nhỏ / GIF / SVG / video giữ nguyên. Nén mà không
     nhẹ hơn thì cũng giữ ảnh gốc. Lỗi gì cũng quay về ảnh gốc — không bao giờ làm hỏng việc upload. */
  async compressImage(file){
    const MAX = 2400, Q = 0.9;   // đủ nét cho màn hình retina/zoom ảnh sản phẩm, vẫn nhẹ hơn ảnh gốc nhiều
    if(!file || !/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type)) return file;
    try{
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
      if(scale === 1 && file.size < 600*1024){ bmp.close && bmp.close(); return file; }
      const w = Math.round(bmp.width*scale), h = Math.round(bmp.height*scale);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bmp, 0, 0, w, h); bmp.close && bmp.close();
      let alpha = false;
      if(/png|webp/i.test(file.type)){
        const d = ctx.getImageData(0, 0, w, h).data;
        for(let i = 3; i < d.length; i += 16){ if(d[i] < 250){ alpha = true; break; } }
      }
      const type = alpha ? 'image/webp' : 'image/jpeg';
      const blob = await new Promise(r=>cv.toBlob(r, type, Q));
      if(!blob || blob.size >= file.size) return file;
      const name = file.name.replace(/\.[^.]+$/, '') + (alpha ? '.webp' : '.jpg');
      return new File([blob], name, {type, lastModified: Date.now()});
    }catch(e){ console.warn('[Déla] Không nén được ảnh, upload ảnh gốc:', e); return file; }
  },

  async uploadFile(file, onProgress){
    file = await this.compressImage(file);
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

  async translate(texts, html=false){
    const res = await fetch('/api/translate', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, credentials: 'same-origin',
      body: JSON.stringify({texts, html})
    });
    const j = await res.json().catch(()=>({}));
    if(!res.ok) throw new Error(j.error || 'Dịch thất bại');
    return j.translations || [];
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

/* ============================================================
   HÀM LÀM SẠCH DỮ LIỆU TRƯỚC KHI CHÈN VÀO TRANG (chống XSS)
   dlEsc(s)          : escape để chèn làm CHỮ trong HTML hoặc trong thuộc tính "..."
   dlJs(s)           : escape để đặt trong chuỗi JS '...' nằm trong thuộc tính onclick="..."
   dlSafeURL(u)      : chỉ cho qua đường dẫn ảnh/web an toàn (/..., images/..., http(s)://...), còn lại trả ''
   dlSanitizeHTML(h) : giữ định dạng HTML cơ bản nhưng bỏ <script>, <iframe>, on*=..., javascript:...
   Đặt tên dl* để không đụng với escHTML có sẵn trong admin.html.
============================================================ */
function dlEsc(s){
  return String(s == null ? '' : s).replace(/[&<>"'`]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','`':'&#96;'}[c]));
}
function dlJs(s){
  return String(s == null ? '' : s).replace(/[^\w\-.\/:?=#%~+@ ]/g, c => {
    const h = c.charCodeAt(0);
    return h < 256 ? '\\x' + h.toString(16).padStart(2, '0') : '\\u' + h.toString(16).padStart(4, '0');
  });
}
function dlSafeURL(u){
  const s = String(u == null ? '' : u).trim();
  if(!s || /^\s*(javascript|data|vbscript|file|blob):/i.test(s)) return '';
  if(/^https?:\/\//i.test(s) || /^\/(?!\/)/.test(s) || /^[\w.\-\u00C0-\u1EF9][^:]*$/.test(s)) return s;
  return '';
}
function dlSanitizeHTML(html){
  const doc = new DOMParser().parseFromString('<body>' + String(html == null ? '' : html) + '</body>', 'text/html');
  doc.body.querySelectorAll('script,iframe,frame,frameset,object,embed,link,meta,base,form,style,svg,math,template,noscript').forEach(n => n.remove());
  doc.body.querySelectorAll('*').forEach(el => {
    Array.from(el.attributes).forEach(a => {
      const n = a.name.toLowerCase();
      if(n.startsWith('on') || n === 'srcdoc' || n === 'formaction') return el.removeAttribute(a.name);
      if((n === 'href' || n === 'src' || n === 'xlink:href' || n === 'action') && !dlSafeURL(a.value) && !/^(mailto:|tel:|#)/i.test(a.value.trim())) el.removeAttribute(a.name);
    });
    if(el.tagName === 'A' && el.getAttribute('target') === '_blank') el.setAttribute('rel', 'noopener noreferrer');
  });
  return doc.body.innerHTML;
}
