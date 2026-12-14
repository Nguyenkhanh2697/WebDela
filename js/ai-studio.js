/* ============================================================
   STUDIO AI (admin) — Gemini: tạo ảnh bán hàng, tạo video, viết bài đăng bán, lập báo giá.
   Chỉ chạy trong admin.html. Gọi /api/gemini (xem functions/api/gemini.js).
   - Ảnh/video AI chỉ là bản xem trước: bấm "Thêm vào sản phẩm" mới đưa lên web.
   - Báo giá tính tiền ngay trên trình duyệt (không do AI tính); AI chỉ viết lời, và là tuỳ chọn.
============================================================ */
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => dlEsc(s);
  const vnd = n => Number(n || 0).toLocaleString('vi-VN') + '₫';
  const toast = m => (typeof showToast === 'function' ? showToast(m) : alert(m));
  const products = () => (typeof liveProducts !== 'undefined' ? liveProducts : []);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const uid = () => Math.random().toString(36).slice(2, 9);

  const IMG_PRESETS = [
    ['model', '👗', 'Người mẫu mặc', 'Mẫu ảo mặc đúng sản phẩm của bạn', true, 'VD: tóc búi cao, nền phòng khách sáng, dáng đứng nghiêng nhẹ'],
    ['street', '🌆', 'Đường phố', 'Ảnh lifestyle ngoài trời, giờ vàng', true, 'VD: phố cổ Hà Nội, buổi sáng, tay cầm ly cà phê'],
    ['studio', '⬜', 'Studio nền trắng', 'Ảnh sản phẩm sạch kiểu sàn TMĐT', true, 'VD: thêm bóng đổ nhẹ dưới chân'],
    ['flatlay', '🧺', 'Trải phẳng (flatlay)', 'Nhìn từ trên xuống, phụ kiện tối giản', true, 'VD: thêm túi xách nhỏ và kính râm'],
    ['detail', '🔍', 'Cận chất liệu', 'Cận cảnh vải, đường may', true, 'VD: tập trung vào hoạ tiết hoa'],
    ['banner', '🎀', 'Banner quảng cáo', 'Ảnh ngang, chừa chỗ ghi chữ', true, 'VD: tông hồng pastel, chừa trống bên trái'],
    ['bg', '🏞', 'Đổi nền', 'Giữ người & váy, chỉ đổi nền', true, 'Ghi nền mới. VD: bãi biển lúc hoàng hôn'],
    ['custom', '✍️', 'Tự do', 'Tự mô tả bất kỳ ảnh nào', false, 'VD: poster sale mùa đông, tông đỏ và vàng, chừa chỗ ghi chữ']
  ];
  const VID_PRESETS = [
    ['runway', '🚶', 'Catwalk', 'Mẫu đi chậm về phía camera, vải bay', true, 'VD: nền xưởng may, ánh sáng điện ảnh'],
    ['twirl', '🔄', 'Xoay người', 'Xoay lưng để khoe form và độ rũ vải', true, ''],
    ['detail', '🔍', 'Cận chất liệu', 'Camera lướt trên vải, đường may', true, ''],
    ['tiktok', '📱', 'Quảng cáo TikTok', 'Chuyển cảnh nhanh, 3 dáng pose', true, ''],
    ['custom', '✍️', 'Tự do', 'Tự mô tả cảnh quay', false, 'VD: cô gái bước ra khỏi quán cà phê, váy tung nhẹ trong gió']
  ];
  const ASPECTS_IMG = [['3:4', '3:4 · ảnh sản phẩm'], ['1:1', '1:1 · vuông'], ['4:5', '4:5 · Facebook'], ['9:16', '9:16 · Story/Reels'], ['16:9', '16:9 · banner ngang']];

  const S = {
    tab: 'image', enabled: null, models: {}, built: false,
    img: {refs: [], preset: 'model', aspect: '3:4', size: '2K', count: 1, results: [], busy: false},
    cap: {refs: [], busy: false},
    vid: {refs: [], preset: 'runway', aspect: '9:16', dur: 8, results: [], busy: false, timer: 0},
    q: {lines: [], customer: '', phone: '', mode: 'retail', valid: 7, discType: 'pct', discVal: 0, ship: 0, notes: '', filter: '',
        no: '', greeting: '', closing: '', terms: [], shop: {name: 'Déla Studio', phone: '0981410897', web: 'delastudio.com.vn'}}
  };
  const DEF_GREETING = 'Cảm ơn bạn đã quan tâm đến sản phẩm của Déla Studio. Shop xin gửi bạn bảng báo giá chi tiết bên dưới.';
  const DEF_CLOSING = 'Bạn xác nhận giúp shop để Déla chuẩn bị đơn nhé. Cần tư vấn thêm cứ nhắn shop bất cứ lúc nào ạ.';
  const DEF_TERMS = ['Giá đã bao gồm VAT nếu có, chưa gồm phí vận chuyển (nếu có ghi riêng).', 'Giao COD toàn quốc, khách được kiểm tra hàng trước khi thanh toán.', 'Miễn phí đổi size trong thời gian quy định của shop.'];

  /* ---------- gọi API ---------- */
  async function api(task, body){
    const r = await fetch('/api/gemini', {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({task, ...body})});
    const j = await r.json().catch(() => ({}));
    if(!r.ok || j.error) throw new Error(j.error || ('Lỗi ' + r.status));
    return j;
  }
  async function loadStatus(){
    try{
      const r = await fetch('/api/gemini', {credentials: 'same-origin'}); const j = await r.json();
      S.enabled = !!j.enabled; S.models = j.models || {};
    }catch(e){ S.enabled = false; }
    const b = $('aisStatus'); if(!b) return;
    b.className = 'ais-status ' + (S.enabled ? 'on' : 'off');
    b.innerHTML = S.enabled
      ? `<i></i> Gemini đã kết nối <small>ảnh: ${esc(S.models.image || '')} · video: ${esc(S.models.video || '')}</small>`
      : `<i></i> Chưa gắn khoá Gemini <small>Cloudflare Pages → Settings → Variables and Secrets → thêm secret <b>GEMINI_API_KEY</b>, rồi deploy lại. Báo giá vẫn dùng được (không có nút AI).</small>`;
  }

  /* ---------- ảnh: tiện ích ---------- */
  function loadImg(src){
    return new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error('Không mở được ảnh')); i.src = src; });
  }
  async function shrink(src, max, q){
    const im = await loadImg(src), k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q || 0.9);
  }
  const fileToURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('Không đọc được file')); r.readAsDataURL(f); });
  function download(url, name){ const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  const dataToBlob = async u => (await fetch(u)).blob();

  /* ---------- vỏ giao diện ---------- */
  function build(){
    if(S.built) return; S.built = true;
    $('aiStudioRoot').innerHTML = `
      <div class="hc-toolbar"><div class="hc-toolbar-text"><h3>Studio AI</h3>
        <p>Tạo ảnh bán hàng, video quảng cáo và bảng báo giá chỉ vài cú bấm. Ảnh/video là bản xem trước, bạn duyệt rồi mới đưa lên web.</p></div></div>
      <div class="ais-status off" id="aisStatus"></div>
      <div class="ais-tabs" id="aisTabs">
        <button data-t="image" class="active">🖼 Tạo ảnh bán hàng</button>
        <button data-t="video">🎬 Tạo video</button>
        <button data-t="caption">✍️ Viết bài đăng bán</button>
        <button data-t="quote">🧾 Báo giá</button>
      </div>
      <div class="ais-pane active" data-p="image" id="aisImage"></div>
      <div class="ais-pane" data-p="video" id="aisVideo"></div>
      <div class="ais-pane" data-p="caption" id="aisCaption"></div>
      <div class="ais-pane" data-p="quote" id="aisQuote"></div>`;
    $('aisTabs').onclick = e => { const b = e.target.closest('button'); if(b) setTab(b.dataset.t); };
    buildMedia('img'); buildMedia('vid'); buildCaption(); buildQuote();
    loadStatus();
  }
  function setTab(t){
    S.tab = t;
    document.querySelectorAll('#aisTabs button').forEach(b => b.classList.toggle('active', b.dataset.t === t));
    document.querySelectorAll('#aiStudioRoot .ais-pane').forEach(p => p.classList.toggle('active', p.dataset.p === t));
    if(t === 'quote') qRenderAll();
  }
  function needKey(){ if(S.enabled === false){ toast('Chưa gắn khoá Gemini (GEMINI_API_KEY) trong Cloudflare'); return true; } return false; }

  /* ============================================================
     TẠO ẢNH & TẠO VIDEO (chung bộ chọn ảnh tham chiếu + kiểu)
  ============================================================ */
  function buildMedia(k){
    const isImg = k === 'img', st = S[k], root = $(isImg ? 'aisImage' : 'aisVideo'), P = isImg ? IMG_PRESETS : VID_PRESETS, maxRefs = isImg ? 4 : 3;
    root.innerHTML = `
      <div class="ais-grid">
        <div class="ais-col">
          <h4><span>1</span> Ảnh sản phẩm <small>để AI giữ đúng mẫu (tối đa ${maxRefs})</small></h4>
          <div class="ais-refs" id="${k}Refs"></div>
          <div class="ais-row">
            <button class="a-btn" id="${k}Add">＋ Tải ảnh từ máy</button>
            <select id="${k}Prod"><option value="">— hoặc lấy ảnh từ sản phẩm —</option></select>
            <input type="file" id="${k}File" accept="image/*" multiple hidden>
          </div>
          <div class="ais-pics" id="${k}Pics"></div>
          <h4><span>2</span> Chọn kiểu ${isImg ? 'ảnh' : 'video'}</h4>
          <div class="ais-presets" id="${k}Presets">${P.map(([id, ic, n, d]) => `<button data-p="${id}" class="${id === st.preset ? 'active' : ''}"><i>${ic}</i><b>${n}</b><span>${d}</span></button>`).join('')}</div>
          <h4><span>3</span> Mô tả thêm <small>không bắt buộc, trừ kiểu “Tự do” và “Đổi nền”</small></h4>
          <textarea id="${k}Prompt" rows="3"></textarea>
          <div class="ais-row"><button class="a-btn a-btn-mini ai-mini" id="${k}Help">✨ AI viết giúp (từ ý tưởng tiếng Việt)</button></div>
          ${isImg ? `
          <h4><span>4</span> Khổ ảnh &amp; chất lượng</h4>
          <div class="ais-chips" id="imgAspect">${ASPECTS_IMG.map(([v, n]) => `<button data-v="${v}" class="${v === st.aspect ? 'active' : ''}">${n}</button>`).join('')}</div>
          <div class="ais-chips" id="imgSize">${[['1K', '1K · nhanh'], ['2K', '2K · nét (khuyên dùng)'], ['4K', '4K · rất nét']].map(([v, n]) => `<button data-v="${v}" class="${v === st.size ? 'active' : ''}">${n}</button>`).join('')}</div>
          <div class="ais-chips" id="imgCount">${[1, 2, 3, 4].map(n => `<button data-v="${n}" class="${n === st.count ? 'active' : ''}">${n} ảnh</button>`).join('')}</div>` : `
          <h4><span>4</span> Khổ video &amp; độ dài</h4>
          <div class="ais-chips" id="vidAspect">${[['9:16', '9:16 · dọc (TikTok/Reels)'], ['16:9', '16:9 · ngang']].map(([v, n]) => `<button data-v="${v}" class="${v === st.aspect ? 'active' : ''}">${n}</button>`).join('')}</div>
          <label class="ais-lbl">Độ dài: <b id="vidDurV">${st.dur}</b> giây</label>
          <input type="range" id="vidDur" min="3" max="15" value="${st.dur}">`}
          <button class="a-btn a-btn-primary ais-go" id="${k}Go">${isImg ? '✨ Tạo ảnh' : '🎬 Tạo video (khoảng 1–2 phút)'}</button>
          <p class="ais-note" id="${k}Note"></p>
        </div>
        <div class="ais-col ais-out"><div class="ais-results" id="${k}Out"></div></div>
      </div>`;
    const prodSel = $(k + 'Prod');
    prodSel.onfocus = () => fillProdSelect(k);
    prodSel.onchange = () => showProdPics(k);
    $(k + 'Add').onclick = () => $(k + 'File').click();
    $(k + 'File').onchange = async e => { const fs = Array.from(e.target.files || []); e.target.value = ''; await addRefFiles(k, fs); };
    if(typeof initFileDropZone === 'function') initFileDropZone(k + 'Refs', 'image/', e => addRefFiles(k, Array.from(e.target.files)));
    $(k + 'Presets').onclick = e => { const b = e.target.closest('button'); if(!b) return; st.preset = b.dataset.p; $(k + 'Presets').querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b)); syncPresetUI(k); };
    const chip = (id, key, conv) => { const el = $(id); if(!el) return; el.onclick = e => { const b = e.target.closest('button'); if(!b) return; st[key] = conv ? conv(b.dataset.v) : b.dataset.v; el.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b)); }; };
    if(isImg){ chip('imgAspect', 'aspect'); chip('imgSize', 'size'); chip('imgCount', 'count', Number); }
    else { chip('vidAspect', 'aspect'); $('vidDur').oninput = () => { st.dur = +$('vidDur').value; $('vidDurV').textContent = st.dur; }; }
    $(k + 'Help').onclick = () => aiHelp(k);
    $(k + 'Go').onclick = () => (isImg ? genImages() : genVideo());
    renderRefs(k); renderResults(k); syncPresetUI(k);
  }
  function syncPresetUI(k){
    const P = k === 'img' ? IMG_PRESETS : VID_PRESETS, p = P.find(x => x[0] === S[k].preset) || P[0];
    $(k + 'Prompt').placeholder = p[5] || 'Mô tả thêm (không bắt buộc)';
    $(k + 'Note').textContent = p[4] ? 'Kiểu này cần ít nhất 1 ảnh sản phẩm ở bước 1.' : '';
  }
  function renderRefs(k){
    const st = S[k], box = $(k + 'Refs');
    box.innerHTML = st.refs.length
      ? st.refs.map((r, i) => `<div class="ais-ref"><img src="${esc(r.url)}" alt=""><button data-x="${i}" title="Bỏ ảnh">✕</button></div>`).join('')
      : '<p class="ais-empty">Kéo ảnh sản phẩm vào đây, hoặc bấm “Tải ảnh từ máy”.</p>';
    box.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { st.refs.splice(+b.dataset.x, 1); renderRefs(k); });
  }
  async function addRef(k, src){
    const max = k === 'img' ? 4 : 3;
    if(S[k].refs.length >= max){ toast('Tối đa ' + max + ' ảnh'); return; }
    try{ S[k].refs.push({url: await shrink(src, 1536, 0.9)}); renderRefs(k); }catch(e){ toast(e.message); }
  }
  async function addRefFiles(k, files){
    files = files.filter(f => f.type.indexOf('image/') === 0);
    for(const f of files) await addRef(k, await fileToURL(f));
  }
  function fillProdSelect(k){
    const sel = $(k + 'Prod'); if(sel.dataset.filled === String(products().length)) return;
    sel.dataset.filled = String(products().length);
    sel.innerHTML = '<option value="">— hoặc lấy ảnh từ sản phẩm —</option>' + products().map(p => `<option value="${esc(p.id)}">${esc((p.code ? p.code + ' · ' : '') + p.name)}</option>`).join('');
  }
  function showProdPics(k){
    const p = products().find(x => String(x.id) === $(k + 'Prod').value), box = $(k + 'Pics');
    if(!p){ box.innerHTML = ''; return; }
    const imgs = (p.images || []).slice(0, 10);
    box.innerHTML = imgs.map((u, i) => `<button data-i="${i}" title="Thêm làm ảnh tham chiếu"><img src="${esc(u)}" alt=""></button>`).join('') || '<p class="ais-empty">Sản phẩm chưa có ảnh.</p>';
    box.querySelectorAll('button').forEach(b => b.onclick = () => addRef(k, imgs[+b.dataset.i]));
  }
  async function aiHelp(k){
    if(needKey()) return;
    const ta = $(k + 'Prompt'), idea = ta.value.trim();
    if(!idea){ toast('Gõ ý tưởng ngắn trước (tiếng Việt cũng được), AI sẽ viết thành mô tả chi tiết'); return; }
    const b = $(k + 'Help'); b.disabled = true; const old = b.textContent; b.textContent = '⏳ Đang viết…';
    try{ ta.value = (await api('prompt', {kind: k === 'img' ? 'image' : 'video', idea})).prompt; }
    catch(e){ toast(e.message); }
    finally{ b.disabled = false; b.textContent = old; }
  }

  /* ---------- kết quả ---------- */
  function renderResults(k){
    const st = S[k], box = $(k + 'Out');
    if(!st.results.length && !st.busy){
      box.innerHTML = `<div class="ais-placeholder"><div>${k === 'img' ? '🖼' : '🎬'}</div><b>${k === 'img' ? 'Ảnh AI sẽ hiện ở đây' : 'Video AI sẽ hiện ở đây'}</b><span>Chọn ảnh sản phẩm, chọn kiểu rồi bấm tạo.</span></div>`; return;
    }
    box.innerHTML = (st.busy ? `<div class="ais-card ais-loading"><span class="ais-spin"></span><b id="${k}Prog">Đang tạo…</b></div>` : '') + st.results.map(r => `
      <div class="ais-card" data-id="${r.id}">
        ${k === 'img' ? `<img src="${esc(r.url)}" alt="">` : `<video src="${esc(r.url)}" controls playsinline loop></video>`}
        <div class="ais-acts">
          <button data-a="dl">⬇ Tải về</button>
          ${k === 'img' ? '<button data-a="edit">🖌 Chỉnh sửa</button><button data-a="ref">↻ Làm tiếp từ ảnh này</button>' : ''}
          <button data-a="add" class="pri">➕ Thêm vào sản phẩm…</button>
          <button data-a="del" title="Bỏ">✕</button>
        </div>
      </div>`).join('');
    box.querySelectorAll('.ais-card[data-id]').forEach(card => {
      const r = st.results.find(x => x.id === card.dataset.id);
      card.querySelectorAll('button[data-a]').forEach(b => b.onclick = () => resultAction(k, r, b.dataset.a));
    });
  }
  async function resultAction(k, r, a){
    const st = S[k];
    if(a === 'dl') download(r.url, (k === 'img' ? 'anh-ai-' : 'video-ai-') + r.id + (k === 'img' ? '.jpg' : '.mp4'));
    else if(a === 'del'){ st.results = st.results.filter(x => x !== r); if(k === 'vid') URL.revokeObjectURL(r.url); renderResults(k); }
    else if(a === 'ref'){ await addRef('img', r.url); toast('Đã thêm làm ảnh tham chiếu ở bước 1'); }
    else if(a === 'edit'){
      if(!window.PhotoEditor){ toast('Chưa tải trình chỉnh ảnh'); return; }
      PhotoEditor.open(r.url, (file, url) => { r.url = url; renderResults('img'); toast('Đã lưu chỉnh sửa'); });
    }
    else if(a === 'add') addToProduct(k, r);
  }

  async function genImages(){
    const st = S.img; if(st.busy || needKey()) return;
    const P = IMG_PRESETS.find(x => x[0] === st.preset), prompt = $('imgPrompt').value.trim();
    if(P[4] && !st.refs.length){ toast('Kiểu này cần ít nhất 1 ảnh sản phẩm ở bước 1'); return; }
    if((st.preset === 'custom' || st.preset === 'bg') && !prompt){ toast(st.preset === 'bg' ? 'Ghi nền mới muốn đổi sang' : 'Hãy mô tả ảnh muốn tạo'); return; }
    st.busy = true; renderResults('img'); $('imgGo').disabled = true;
    let ok = 0;
    for(let i = 0; i < st.count; i++){
      const p = $('imgProg'); if(p) p.textContent = `Đang tạo ảnh ${i + 1}/${st.count}… (10–40 giây mỗi ảnh)`;
      try{
        const j = await api('image', {preset: st.preset, prompt, refs: st.refs.map(r => r.url), aspect: st.aspect, size: st.size});
        st.results.unshift({id: uid(), url: j.image}); ok++; st.busy = i < st.count - 1; renderResults('img'); st.busy = true;
      }catch(e){ toast('Tạo ảnh: ' + e.message); break; }
    }
    st.busy = false; renderResults('img'); $('imgGo').disabled = false;
    if(ok) toast('Đã tạo ' + ok + ' ảnh. Duyệt rồi bấm “Thêm vào sản phẩm” nếu ưng.');
  }

  async function genVideo(){
    const st = S.vid; if(st.busy || needKey()) return;
    const P = VID_PRESETS.find(x => x[0] === st.preset), prompt = $('vidPrompt').value.trim();
    if(P[4] && !st.refs.length){ toast('Kiểu này cần ít nhất 1 ảnh sản phẩm ở bước 1'); return; }
    if(st.preset === 'custom' && !prompt){ toast('Hãy mô tả cảnh quay'); return; }
    st.busy = true; renderResults('vid'); $('vidGo').disabled = true;
    const t0 = Date.now();
    st.timer = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000), p = $('vidProg'); if(p) p.textContent = `Đang tạo video… ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} (thường 1–2 phút, đừng đóng trang)`; }, 1000);
    try{
      const j = await api('video', {preset: st.preset, prompt, refs: st.refs.map(r => r.url), aspect: st.aspect, duration: st.dur});
      const blob = await dataToBlob(j.video);
      st.results.unshift({id: uid(), url: URL.createObjectURL(blob), blob});
      toast('Video đã xong. Xem thử rồi bấm “Thêm vào sản phẩm” nếu ưng.');
    }catch(e){ toast('Tạo video: ' + e.message); }
    finally{ clearInterval(st.timer); st.busy = false; renderResults('vid'); $('vidGo').disabled = false; }
  }

  /* ============================================================
     VIẾT BÀI ĐĂNG BÁN — AI nhìn ảnh, viết theo khuôn mẫu của shop (tên, giá, chất liệu, thiết kế, ứng dụng)
  ============================================================ */
  function buildCaption(){
    $('aisCaption').innerHTML = `
      <div class="ais-grid">
        <div class="ais-col">
          <h4><span>1</span> Ảnh sản phẩm <small>1–3 ảnh, nhiều góc càng tốt</small></h4>
          <div class="ais-refs" id="capRefs"></div>
          <div class="ais-row">
            <button class="a-btn" id="capAdd">＋ Tải ảnh từ máy</button>
            <select id="capProd"><option value="">— hoặc lấy ảnh từ sản phẩm —</option></select>
            <input type="file" id="capFile" accept="image/*" multiple hidden>
          </div>
          <div class="ais-pics" id="capPics"></div>
          <h4><span>2</span> Giá bán <small>để trống thì AI dùng giá chuẩn: váy ngắn 545.000đ · maxi 685.000đ · set 685.000đ</small></h4>
          <input id="capPrice" placeholder="VD: 685.000đ/SET ( lẻ áo: 525.000đ - lẻ váy: 450.000đ )">
          <h4><span>3</span> Thông tin thêm <small>không bắt buộc, AI ưu tiên thông tin này hơn đoán từ ảnh</small></h4>
          <input id="capName" placeholder="Tên muốn đặt (VD: LEOPARD MUSE MAXI DRESS)">
          <textarea id="capNotes" rows="3" placeholder="VD: vải voan lụa, có lót trong, 2 màu đen/be, size S M L"></textarea>
          <button class="a-btn a-btn-primary ais-go" id="capGo">✍️ Viết bài</button>
          <p class="ais-note">AI đoán chất liệu từ ảnh, nên đọc lại và sửa cho đúng trước khi đăng.</p>
        </div>
        <div class="ais-col ais-out">
          <h4>Bài đăng <small>sửa trực tiếp được</small></h4>
          <textarea id="capOut" rows="16" placeholder="Bài viết sẽ hiện ở đây."></textarea>
          <div class="ais-row"><button class="a-btn a-btn-primary" id="capCopy">📋 Sao chép</button><button class="a-btn" id="capAgain">↻ Viết lại</button></div>
        </div>
      </div>`;
    const prodSel = $('capProd');
    prodSel.onfocus = () => fillProdSelect('cap');
    prodSel.onchange = () => showProdPics('cap');
    $('capAdd').onclick = () => $('capFile').click();
    $('capFile').onchange = async e => { const fs = Array.from(e.target.files || []); e.target.value = ''; await addRefFiles('cap', fs); };
    if(typeof initFileDropZone === 'function') initFileDropZone('capRefs', 'image/', e => addRefFiles('cap', Array.from(e.target.files)));
    $('capGo').onclick = $('capAgain').onclick = genCaption;
    $('capCopy').onclick = async () => {
      const t = $('capOut').value.trim(); if(!t){ toast('Chưa có bài để sao chép'); return; }
      try{ await navigator.clipboard.writeText(t); toast('Đã sao chép, dán vào Facebook/Zalo là xong'); }
      catch(e){ $('capOut').select(); document.execCommand('copy'); toast('Đã sao chép'); }
    };
    renderRefs('cap');
  }
  async function genCaption(){
    const st = S.cap; if(st.busy || needKey()) return;
    if(!st.refs.length){ toast('Thêm ít nhất 1 ảnh sản phẩm ở bước 1'); return; }
    st.busy = true; const b = $('capGo'), old = b.textContent; b.disabled = $('capAgain').disabled = true; b.textContent = '⏳ AI đang xem ảnh và viết… (khoảng 30–60 giây)';
    try{
      const j = await api('caption', {refs: st.refs.map(r => r.url), price: $('capPrice').value.trim(), name: $('capName').value.trim(), notes: $('capNotes').value.trim()});
      $('capOut').value = j.caption;
    }catch(e){ toast('Viết bài: ' + e.message); }
    finally{ st.busy = false; b.disabled = $('capAgain').disabled = false; b.textContent = old; }
  }

  /* ---------- đưa vào sản phẩm ---------- */
  function pickProduct(kind){
    return new Promise(resolve => {
      const list = products();
      if(!list.length){ toast('Chưa có sản phẩm nào'); resolve(null); return; }
      const m = document.createElement('div'); m.className = 'ais-modal';
      m.innerHTML = `<div class="ais-modal-box"><h3>Thêm ${kind === 'img' ? 'ảnh' : 'video'} vào sản phẩm nào?</h3>
        <input type="search" id="aisPickQ" placeholder="Tìm theo tên hoặc mã…">
        <div class="ais-picklist" id="aisPickList"></div>
        <p class="ais-note">${kind === 'img' ? 'Ảnh được thêm vào cuối danh sách ảnh của sản phẩm (tối đa 10 ảnh).' : 'Video được thêm vào danh sách video của sản phẩm (tối đa 5 video).'}</p>
        <div class="ais-row ais-end"><button class="a-btn" id="aisPickCancel">Huỷ</button></div></div>`;
      document.body.appendChild(m);
      const done = v => { m.remove(); resolve(v); };
      const draw = () => {
        const q = $('aisPickQ').value.trim().toLowerCase();
        $('aisPickList').innerHTML = list.filter(p => !q || (p.name + ' ' + (p.code || '')).toLowerCase().includes(q)).slice(0, 60).map(p => `<button data-id="${esc(p.id)}"><img src="${esc((p.images || [])[0] || '')}" alt=""><span><b>${esc(p.name)}</b><small>${esc(p.code || '')} · ${vnd(p.price)}</small></span></button>`).join('') || '<p class="ais-empty">Không tìm thấy.</p>';
        $('aisPickList').querySelectorAll('button').forEach(b => b.onclick = () => done(b.dataset.id));
      };
      $('aisPickQ').oninput = draw; $('aisPickCancel').onclick = () => done(null); m.onclick = e => { if(e.target === m) done(null); };
      draw(); $('aisPickQ').focus();
    });
  }
  async function addToProduct(kind, r){
    const pid = await pickProduct(kind); if(!pid) return;
    const p = products().find(x => String(x.id) === String(pid)); if(!p) return;
    const key = kind === 'img' ? 'images' : 'videos', cur = p[key] || [], max = kind === 'img' ? 10 : 5;
    if(cur.length >= max){ toast(`Sản phẩm đã đủ ${max} ${kind === 'img' ? 'ảnh' : 'video'}, xoá bớt trước`); return; }
    try{
      toast('Đang tải lên…');
      const blob = kind === 'img' ? await dataToBlob(r.url) : r.blob;
      const file = new File([blob], (kind === 'img' ? 'ai-' : 'ai-video-') + r.id + (kind === 'img' ? '.jpg' : '.mp4'), {type: blob.type || (kind === 'img' ? 'image/jpeg' : 'video/mp4')});
      const up = await API.uploadFile(file);
      await API.saveProduct({...p, [key]: [...cur, up.url]});
      if(typeof watchLiveProducts === 'function') await watchLiveProducts();
      toast(`Đã thêm vào “${p.name}”. Mở sản phẩm để kéo lên làm ảnh bìa nếu muốn.`);
    }catch(e){ console.error(e); toast('Không thêm được: ' + e.message); }
  }

  /* ============================================================
     BÁO GIÁ
  ============================================================ */
  const qTotals = () => {
    const q = S.q, sub = q.lines.reduce((s, l) => s + l.qty * l.price, 0);
    let disc = q.discType === 'pct' ? Math.round(sub * clamp(q.discVal, 0, 100) / 100) : clamp(Math.round(q.discVal), 0, sub);
    return {sub, disc, ship: Math.max(0, Math.round(q.ship)), total: sub - disc + Math.max(0, Math.round(q.ship))};
  };
  function qNewNo(){ const d = new Date(), p = n => String(n).padStart(2, '0'); return 'BG' + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '-' + Math.floor(100 + Math.random() * 900); }

  function buildQuote(){
    try{ const s = JSON.parse(localStorage.getItem('dela_quote_shop') || 'null'); if(s) Object.assign(S.q.shop, s); }catch(e){}
    S.q.no = qNewNo(); S.q.greeting = DEF_GREETING; S.q.closing = DEF_CLOSING; S.q.terms = DEF_TERMS.slice();
    $('aisQuote').innerHTML = `
      <div class="ais-grid">
        <div class="ais-col">
          <h4><span>1</span> Khách hàng</h4>
          <div class="ais-2"><label>Tên khách<input id="qCust" placeholder="VD: Chị Lan"></label><label>Số điện thoại<input id="qPhone" placeholder="09xx xxx xxx"></label></div>
          <div class="ais-2"><label>Loại báo giá<select id="qMode"><option value="retail">Khách lẻ</option><option value="wholesale">Sỉ / số lượng lớn</option></select></label><label>Hiệu lực (ngày)<input id="qValid" type="number" min="1" max="365" value="7"></label></div>
          <h4><span>2</span> Sản phẩm</h4>
          <input type="search" id="qSearch" placeholder="Tìm sản phẩm theo tên hoặc mã để thêm…">
          <div class="ais-picklist ais-mini" id="qResults"></div>
          <div id="qLines"></div>
          <h4><span>3</span> Giảm giá &amp; phí ship</h4>
          <div class="ais-3"><label>Giảm giá<input id="qDisc" type="number" min="0" value="0"></label><label>Kiểu<select id="qDiscType"><option value="pct">%</option><option value="amt">₫ (số tiền)</option></select></label><label>Phí ship (₫)<input id="qShip" type="number" min="0" value="0"></label></div>
          <label class="ais-block">Ghi chú thêm<textarea id="qNotes" rows="2" placeholder="VD: đặt cọc 30%, giao trong 3 ngày"></textarea></label>
          <h4><span>4</span> Lời báo giá <button class="a-btn a-btn-mini ai-mini" id="qAi">✨ AI viết lời</button></h4>
          <label class="ais-block">Lời chào<textarea id="qGreet" rows="2"></textarea></label>
          <label class="ais-block">Điều khoản (mỗi dòng 1 ý)<textarea id="qTerms" rows="4"></textarea></label>
          <label class="ais-block">Lời kết<textarea id="qClose" rows="2"></textarea></label>
          <details class="ais-det"><summary>Thông tin shop trên báo giá</summary>
            <div class="ais-2"><label>Tên shop<input id="qShopName"></label><label>Hotline<input id="qShopPhone"></label></div>
            <label class="ais-block">Website / địa chỉ<input id="qShopWeb"></label></details>
        </div>
        <div class="ais-col">
          <div class="ais-qbar">
            <button class="a-btn a-btn-primary" id="qPng">🖼 Tải ảnh báo giá</button>
            <button class="a-btn" id="qPrint">🖨 In / lưu PDF</button>
            <button class="a-btn" id="qCopy">📋 Copy gửi Zalo/Messenger</button>
            <button class="a-btn" id="qNew">＋ Báo giá mới</button>
          </div>
          <div class="qd-wrap"><div class="qd" id="qPreview"></div></div>
        </div>
      </div>`;
    const bind = (id, fn, ev) => $(id).addEventListener(ev || 'input', () => { fn($(id)); qRenderPreview(); });
    bind('qCust', e => S.q.customer = e.value); bind('qPhone', e => S.q.phone = e.value);
    bind('qMode', e => S.q.mode = e.value, 'change'); bind('qValid', e => S.q.valid = clamp(+e.value || 7, 1, 365));
    bind('qDisc', e => S.q.discVal = Math.max(0, +e.value || 0)); bind('qDiscType', e => S.q.discType = e.value, 'change');
    bind('qShip', e => S.q.ship = Math.max(0, +e.value || 0)); bind('qNotes', e => S.q.notes = e.value);
    bind('qGreet', e => S.q.greeting = e.value); bind('qClose', e => S.q.closing = e.value);
    bind('qTerms', e => S.q.terms = e.value.split('\n').map(s => s.trim()).filter(Boolean));
    ['Name', 'Phone', 'Web'].forEach(k => $('qShop' + k).addEventListener('input', () => { S.q.shop[k.toLowerCase()] = $('qShop' + k).value; try{ localStorage.setItem('dela_quote_shop', JSON.stringify(S.q.shop)); }catch(e){} qRenderPreview(); }));
    $('qSearch').oninput = qDrawResults; $('qSearch').onfocus = qDrawResults;
    $('qAi').onclick = qAiWrite; $('qPng').onclick = qDownloadPng; $('qPrint').onclick = qPrint; $('qCopy').onclick = qCopyText;
    $('qNew').onclick = () => { if(!S.q.lines.length || confirm('Bắt đầu báo giá mới? Báo giá hiện tại sẽ bị xoá.')){ const shop = S.q.shop; S.q = {...S.q, lines: [], customer: '', phone: '', discVal: 0, ship: 0, notes: '', no: qNewNo(), greeting: DEF_GREETING, closing: DEF_CLOSING, terms: DEF_TERMS.slice(), shop}; qRenderAll(); } };
    qRenderAll();
  }
  function qRenderAll(){
    const q = S.q;
    $('qCust').value = q.customer; $('qPhone').value = q.phone; $('qMode').value = q.mode; $('qValid').value = q.valid;
    $('qDisc').value = q.discVal; $('qDiscType').value = q.discType; $('qShip').value = q.ship; $('qNotes').value = q.notes;
    $('qGreet').value = q.greeting; $('qClose').value = q.closing; $('qTerms').value = q.terms.join('\n');
    $('qShopName').value = q.shop.name; $('qShopPhone').value = q.shop.phone; $('qShopWeb').value = q.shop.web;
    qRenderLines(); qRenderPreview();
  }
  function qDrawResults(){
    const q = $('qSearch').value.trim().toLowerCase(), list = products().filter(p => !q || (p.name + ' ' + (p.code || '')).toLowerCase().includes(q)).slice(0, 8);
    $('qResults').innerHTML = list.map(p => `<button data-id="${esc(p.id)}"><img src="${esc((p.images || [])[0] || '')}" alt=""><span><b>${esc(p.name)}</b><small>${esc(p.code || '')} · ${vnd(p.price)}</small></span><em>＋</em></button>`).join('') || '<p class="ais-empty">Không có sản phẩm phù hợp.</p>';
    $('qResults').querySelectorAll('button').forEach(b => b.onclick = () => {
      const p = products().find(x => String(x.id) === b.dataset.id); if(!p) return;
      const ex = S.q.lines.find(l => l.pid === String(p.id));
      if(ex) ex.qty++; else S.q.lines.push({pid: String(p.id), code: p.code || '', name: p.name, img: (p.images || [])[0] || '', qty: 1, price: p.price || 0, note: ''});
      qRenderLines(); qRenderPreview();
    });
  }
  function qRenderLines(){
    const box = $('qLines');
    if(!S.q.lines.length){ box.innerHTML = '<p class="ais-empty">Chưa có sản phẩm. Gõ tên/mã vào ô tìm kiếm ở trên rồi bấm sản phẩm để thêm.</p>'; return; }
    box.innerHTML = S.q.lines.map((l, i) => `
      <div class="ais-line">
        <img src="${esc(l.img)}" alt="">
        <div class="ais-line-main"><b>${esc(l.name)}</b>
          <div class="ais-line-f"><label>SL<input type="number" min="1" value="${l.qty}" data-i="${i}" data-k="qty"></label><label>Đơn giá (₫)<input type="number" min="0" value="${l.price}" data-i="${i}" data-k="price"></label></div>
          <input class="ais-line-note" placeholder="Ghi chú dòng này (size, màu…)" value="${esc(l.note)}" data-i="${i}" data-k="note"></div>
        <button data-del="${i}" title="Bỏ">✕</button>
      </div>`).join('');
    box.querySelectorAll('input[data-k]').forEach(inp => inp.oninput = () => {
      const l = S.q.lines[+inp.dataset.i], k = inp.dataset.k;
      l[k] = k === 'note' ? inp.value : Math.max(k === 'qty' ? 1 : 0, Math.round(+inp.value || 0)); qRenderPreview();
    });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { S.q.lines.splice(+b.dataset.del, 1); qRenderLines(); qRenderPreview(); });
  }
  const absURL = u => { try{ return new URL(u, location.href).href; }catch(e){ return ''; } };

  /* HTML của bảng báo giá (dùng cho xem trước và in) */
  function quoteHTML(){
    const q = S.q, t = qTotals(), d = new Date();
    const rows = q.lines.map((l, i) => `<tr><td class="c">${i + 1}</td><td class="im">${l.img ? `<img src="${esc(absURL(l.img))}" alt="">` : ''}</td><td><b>${esc(l.name)}</b>${l.code ? `<small>Mã ${esc(l.code)}</small>` : ''}${l.note ? `<small>${esc(l.note)}</small>` : ''}</td><td class="c">${l.qty}</td><td class="r">${vnd(l.price)}</td><td class="r"><b>${vnd(l.qty * l.price)}</b></td></tr>`).join('')
      || '<tr><td colspan="6" class="c qd-empty">Thêm sản phẩm ở cột bên trái để bắt đầu</td></tr>';
    return `
      <div class="qd-head"><div><img class="qd-logo" src="${esc(absURL('images/logo-dela.png'))}" alt="${esc(q.shop.name)}"><div class="qd-shop">${esc(q.shop.name)}${q.shop.phone ? ' · ' + esc(q.shop.phone) : ''}${q.shop.web ? '<br>' + esc(q.shop.web) : ''}</div></div>
        <div class="qd-title"><h2>BẢNG BÁO GIÁ</h2><span>Số: ${esc(q.no)}</span><span>Ngày: ${d.toLocaleDateString('vi-VN')}</span><span>Hiệu lực: ${q.valid} ngày</span></div></div>
      <div class="qd-cust"><b>Kính gửi:</b> ${esc(q.customer || '………………')}${q.phone ? ' · ' + esc(q.phone) : ''}</div>
      ${q.greeting ? `<p class="qd-p">${esc(q.greeting)}</p>` : ''}
      <table class="qd-t"><thead><tr><th>#</th><th></th><th>Sản phẩm</th><th>SL</th><th>Đơn giá</th><th>Thành tiền</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="qd-sum"><div><span>Tạm tính</span><b>${vnd(t.sub)}</b></div>
        ${t.disc ? `<div><span>Giảm giá${q.discType === 'pct' ? ' ' + clamp(q.discVal, 0, 100) + '%' : ''}</span><b>-${vnd(t.disc)}</b></div>` : ''}
        <div><span>Phí vận chuyển</span><b>${t.ship ? vnd(t.ship) : 'Miễn phí'}</b></div>
        <div class="tot"><span>TỔNG CỘNG</span><b>${vnd(t.total)}</b></div></div>
      ${q.notes ? `<p class="qd-p"><b>Ghi chú:</b> ${esc(q.notes)}</p>` : ''}
      ${q.terms.length ? `<div class="qd-terms"><b>Điều khoản</b><ul>${q.terms.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      ${q.closing ? `<p class="qd-p qd-close">${esc(q.closing)}</p>` : ''}`;
  }
  function qRenderPreview(){ const p = $('qPreview'); if(p) p.innerHTML = quoteHTML(); }

  async function qAiWrite(){
    if(needKey()) return;
    const q = S.q; if(!q.lines.length){ toast('Thêm ít nhất 1 sản phẩm trước nhé'); return; }
    const b = $('qAi'); b.disabled = true; const old = b.textContent; b.textContent = '⏳ Đang viết…';
    try{
      const t = qTotals();
      const j = await api('quote', {customer: q.customer, mode: q.mode, validDays: q.valid, notes: q.notes,
        items: q.lines.map(l => ({name: l.name, qty: l.qty, price: l.price})), totals: {subtotal: t.sub, discount: t.disc, shipping: t.ship, total: t.total}});
      if(j.greeting) q.greeting = j.greeting; if(j.closing) q.closing = j.closing; if(j.terms && j.terms.length) q.terms = j.terms;
      $('qGreet').value = q.greeting; $('qClose').value = q.closing; $('qTerms').value = q.terms.join('\n'); qRenderPreview();
      toast('AI đã viết xong, bạn sửa lại trực tiếp nếu cần');
    }catch(e){ toast('AI viết lời: ' + e.message); }
    finally{ b.disabled = false; b.textContent = old; }
  }

  function qText(){
    const q = S.q, t = qTotals();
    const L = [`BẢNG BÁO GIÁ ${q.no}`, `${q.shop.name}${q.shop.phone ? ' · ' + q.shop.phone : ''}`, ''];
    if(q.customer) L.push(`Kính gửi: ${q.customer}`, '');
    if(q.greeting) L.push(q.greeting, '');
    q.lines.forEach((l, i) => L.push(`${i + 1}. ${l.name}${l.note ? ' (' + l.note + ')' : ''}`, `   ${l.qty} × ${vnd(l.price)} = ${vnd(l.qty * l.price)}`));
    L.push('', `Tạm tính: ${vnd(t.sub)}`);
    if(t.disc) L.push(`Giảm giá: -${vnd(t.disc)}`);
    L.push(`Phí ship: ${t.ship ? vnd(t.ship) : 'Miễn phí'}`, `TỔNG CỘNG: ${vnd(t.total)}`, `(Báo giá có hiệu lực ${q.valid} ngày)`);
    if(q.notes) L.push('', 'Ghi chú: ' + q.notes);
    if(q.terms.length) L.push('', 'Điều khoản:', ...q.terms.map(x => '• ' + x));
    if(q.closing) L.push('', q.closing);
    return L.join('\n');
  }
  async function qCopyText(){
    if(!S.q.lines.length){ toast('Chưa có sản phẩm trong báo giá'); return; }
    try{ await navigator.clipboard.writeText(qText()); toast('Đã copy, dán vào Zalo/Messenger gửi khách'); }
    catch(e){ const ta = document.createElement('textarea'); ta.value = qText(); document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('Đã copy'); }
  }
  function qPrint(){
    if(!S.q.lines.length){ toast('Chưa có sản phẩm trong báo giá'); return; }
    const w = window.open('', '_blank');
    if(!w){ toast('Trình duyệt đang chặn cửa sổ mới, hãy cho phép rồi thử lại'); return; }
    w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Bao gia ${esc(S.q.no)}</title><link rel="stylesheet" href="${esc(absURL('css/ai-studio.css'))}"></head><body class="qd-print"><div class="qd">${quoteHTML()}</div></body></html>`);
    w.document.close(); w.onload = () => setTimeout(() => w.print(), 300); setTimeout(() => { try{ w.print(); }catch(e){} }, 1500);
  }

  /* Ảnh PNG báo giá (gửi Zalo/Messenger tiện nhất) */
  function wrapText(ctx, text, maxW){
    const out = [];
    String(text).split('\n').forEach(par => {
      let line = ''; par.split(' ').forEach(w => { const t = line ? line + ' ' + w : w; if(ctx.measureText(t).width > maxW && line){ out.push(line); line = w; } else line = t; }); out.push(line);
    }); return out;
  }
  async function drawQuote(withImages){
    const q = S.q, t = qTotals(), W = 1080, P = 56, IW = W - P * 2, RH = 112;
    const m = document.createElement('canvas').getContext('2d');
    const SANS = '"Segoe UI", Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
    m.font = `26px ${SANS}`; const greet = q.greeting ? wrapText(m, q.greeting, IW) : [], closing = q.closing ? wrapText(m, q.closing, IW) : [];
    const notes = q.notes ? wrapText(m, 'Ghi chú: ' + q.notes, IW) : [], terms = q.terms.flatMap(x => wrapText(m, '• ' + x, IW - 10));
    const imgs = withImages ? await Promise.all(q.lines.map(l => l.img ? loadImg(absURL(l.img)).catch(() => null) : null)) : [];
    const logo = withImages ? await loadImg(absURL('images/logo-dela.png')).catch(() => null) : null;
    const H = 330 + (greet.length ? greet.length * 36 + 20 : 0) + 56 + Math.max(1, q.lines.length) * RH + 30 + (t.disc ? 46 : 0) + 3 * 46 + 30 + (notes.length ? notes.length * 36 + 20 : 0) + (terms.length ? 50 + terms.length * 34 : 0) + (closing.length ? closing.length * 36 + 30 : 0) + 90;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#19110B'; g.textBaseline = 'alphabetic';
    let y = P + 10;
    if(logo){ const h = 56, w = logo.naturalWidth / logo.naturalHeight * h; g.drawImage(logo, P, y - 6, w, h); }
    else { g.font = `700 40px ${SERIF}`; g.fillText(q.shop.name, P, y + 38); }
    g.font = `22px ${SANS}`; g.fillStyle = '#6b6560'; g.fillText([q.shop.phone, q.shop.web].filter(Boolean).join(' · '), P, y + 86);
    g.textAlign = 'right'; g.fillStyle = '#19110B'; g.font = `700 42px ${SERIF}`; g.fillText('BẢNG BÁO GIÁ', W - P, y + 34);
    g.font = `22px ${SANS}`; g.fillStyle = '#6b6560'; g.fillText(`Số ${q.no} · ${new Date().toLocaleDateString('vi-VN')} · hiệu lực ${q.valid} ngày`, W - P, y + 76); g.textAlign = 'left';
    y += 120; g.strokeStyle = '#19110B'; g.lineWidth = 2; g.beginPath(); g.moveTo(P, y); g.lineTo(W - P, y); g.stroke(); y += 46;
    g.fillStyle = '#19110B'; g.font = `600 28px ${SANS}`; g.fillText('Kính gửi: ' + (q.customer || '………………') + (q.phone ? ' · ' + q.phone : ''), P, y); y += 22;
    g.font = `26px ${SANS}`; g.fillStyle = '#3b352f';
    if(greet.length){ y += 30; greet.forEach(l => { g.fillText(l, P, y); y += 36; }); y += 4; }
    y += 14; g.fillStyle = '#F4F1EB'; g.fillRect(P, y, IW, 46); g.fillStyle = '#19110B'; g.font = `600 22px ${SANS}`;
    g.fillText('Sản phẩm', P + 136, y + 31); g.textAlign = 'right'; g.fillText('SL', P + IW - 440, y + 31); g.fillText('Đơn giá', P + IW - 220, y + 31); g.fillText('Thành tiền', P + IW - 12, y + 31); g.textAlign = 'left'; y += 46;
    if(!q.lines.length){ g.fillStyle = '#999'; g.font = `24px ${SANS}`; g.fillText('(chưa có sản phẩm)', P + 12, y + 60); y += RH; }
    q.lines.forEach((l, i) => {
      g.strokeStyle = '#E8E4DC'; g.lineWidth = 1; g.beginPath(); g.moveTo(P, y + RH); g.lineTo(W - P, y + RH); g.stroke();
      const im = imgs[i]; if(im){ const s = Math.max(88 / im.naturalWidth, 96 / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s; g.save(); g.beginPath(); g.rect(P + 8, y + 8, 88, 96); g.clip(); g.drawImage(im, P + 8 + (88 - dw) / 2, y + 8 + (96 - dh) / 2, dw, dh); g.restore(); }
      g.fillStyle = '#19110B'; g.font = `600 24px ${SANS}`;
      const nm = wrapText(g, l.name, 360).slice(0, 2); nm.forEach((s, k) => g.fillText(s, P + 112, y + 42 + k * 30));
      g.font = `20px ${SANS}`; g.fillStyle = '#7a7268'; const sub = [l.code && 'Mã ' + l.code, l.note].filter(Boolean).join(' · '); if(sub) g.fillText(sub.slice(0, 40), P + 112, y + 42 + nm.length * 30);
      g.fillStyle = '#19110B'; g.font = `24px ${SANS}`; g.textAlign = 'right'; g.fillText(String(l.qty), P + IW - 440, y + 64); g.fillText(vnd(l.price), P + IW - 220, y + 64);
      g.font = `700 24px ${SANS}`; g.fillText(vnd(l.qty * l.price), P + IW - 12, y + 64); g.textAlign = 'left'; y += RH;
    });
    y += 30; const line = (a, b, bold) => { g.font = `${bold ? '700 34px' : '26px'} ${SANS}`; g.fillStyle = bold ? '#B0272A' : '#19110B'; g.textAlign = 'left'; g.fillText(a, P + IW - 480, y); g.textAlign = 'right'; g.fillText(b, P + IW - 12, y); g.textAlign = 'left'; y += bold ? 52 : 46; };
    line('Tạm tính', vnd(t.sub)); if(t.disc) line('Giảm giá' + (q.discType === 'pct' ? ' ' + clamp(q.discVal, 0, 100) + '%' : ''), '-' + vnd(t.disc)); line('Phí vận chuyển', t.ship ? vnd(t.ship) : 'Miễn phí');
    g.strokeStyle = '#19110B'; g.lineWidth = 2; g.beginPath(); g.moveTo(P + IW - 480, y - 34); g.lineTo(W - P, y - 34); g.stroke(); y += 6; line('TỔNG CỘNG', vnd(t.total), true);
    g.fillStyle = '#3b352f'; g.font = `24px ${SANS}`;
    if(notes.length){ y += 6; notes.forEach(l => { g.fillText(l, P, y); y += 36; }); }
    if(terms.length){ y += 20; g.font = `700 24px ${SANS}`; g.fillStyle = '#19110B'; g.fillText('Điều khoản', P, y); y += 38; g.font = `22px ${SANS}`; g.fillStyle = '#3b352f'; terms.forEach(l => { g.fillText(l, P + 10, y); y += 34; }); }
    if(closing.length){ y += 22; g.font = `italic 26px ${SERIF}`; g.fillStyle = '#19110B'; closing.forEach(l => { g.fillText(l, P, y); y += 36; }); }
    return cv;
  }
  async function qDownloadPng(){
    if(!S.q.lines.length){ toast('Chưa có sản phẩm trong báo giá'); return; }
    const b = $('qPng'); b.disabled = true;
    try{
      let cv = await drawQuote(true), url;
      try{ url = await new Promise((res, rej) => cv.toBlob(bl => bl ? res(URL.createObjectURL(bl)) : rej(new Error('x')), 'image/png')); }
      catch(e){ cv = await drawQuote(false); url = await new Promise(res => cv.toBlob(bl => res(URL.createObjectURL(bl)), 'image/png')); toast('Một số ảnh sản phẩm không chèn được vào ảnh báo giá'); }
      download(url, 'bao-gia-' + S.q.no + '.png'); setTimeout(() => URL.revokeObjectURL(url), 30000);
    }catch(e){ console.error(e); toast('Không tạo được ảnh báo giá: ' + e.message); }
    finally{ b.disabled = false; }
  }

  /* ---------- vào mục ---------- */
  window.AIStudio = {
    onOpen(){ const first = !S.built; build(); if(!first) loadStatus(); ['img', 'vid'].forEach(k => { const s = $(k + 'Prod'); if(s) delete s.dataset.filled; }); if(S.tab === 'quote') qRenderAll(); }
  };
})();
