/* ============================================================
   TRÌNH CHỈNH ẢNH TRONG ADMIN — chạy hoàn toàn trên máy, miễn phí.
   - Xoá vật thể: tô lên vật cần xoá -> AI MI-GAN (MIT, chạy bằng onnxruntime-web ngay
     trong trình duyệt) vẽ lại nền. Model để ở R2: /media/models/migan_pipeline_v2.onnx.
     Chỉ vùng đã tô bị thay đổi, phần còn lại của ảnh giữ nguyên từng điểm ảnh.
   - Cắt (có tỉ lệ khung), xoay 90°, lật ngang.
   - Chỉnh màu: sáng, tương phản, bão hoà, ấm/lạnh, độ nét.
   - Hoàn tác / làm lại, giữ nút để so sánh với ảnh gốc, phóng to để tô chính xác.
   Dùng: PhotoEditor.open(src, (file, dataUrl) => {...})
============================================================ */
(function(){
  const ORT_URL = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.wasm.min.js';
  const ORT_WASM = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
  const MODEL_URL = '/media/models/migan_pipeline_v2.onnx';
  const MAX_SIDE = 4000;          // ảnh quá lớn thì thu về cạnh dài 4000px cho nhẹ
  const MAX_HISTORY = 12;

  let S = null;                   // trạng thái phiên chỉnh
  let session = null, sessionLoading = null;

  const $ = id => document.getElementById(id);
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const clone = c => { const n = mk(c.width, c.height); n.getContext('2d').drawImage(c, 0, 0); return n; };
  const toast = m => (typeof showToast === 'function' ? showToast(m) : alert(m));

  /* ---------- giao diện ---------- */
  function buildUI(){
    if($('peRoot')) return;
    const d = document.createElement('div');
    d.id = 'peRoot'; d.className = 'pe-root';
    d.innerHTML = `
      <div class="pe-top">
        <b>🖌 Chỉnh ảnh</b>
        <button class="pe-ic" id="peUndo" title="Hoàn tác (Ctrl+Z)">↶</button>
        <button class="pe-ic" id="peRedo" title="Làm lại">↷</button>
        <button class="pe-ghost" id="peCompare" title="Giữ để xem ảnh gốc">👁 Giữ để so sánh</button>
        <span class="pe-zoom"><button class="pe-ic" id="peZoomOut">−</button><span id="peZoomVal">100%</span><button class="pe-ic" id="peZoomIn">+</button><button class="pe-ghost" id="peZoomFit">Vừa khung</button></span>
        <span style="flex:1"></span>
        <button class="pe-ghost" id="peCancel">Huỷ</button>
        <button class="pe-save" id="peSave">✓ Lưu ảnh</button>
      </div>
      <div class="pe-main">
        <aside class="pe-side">
          <div class="pe-tabs">
            <button data-t="erase" class="active">✨ Xoá vật thể</button>
            <button data-t="crop">✂️ Cắt &amp; xoay</button>
            <button data-t="adjust">🎨 Chỉnh màu</button>
          </div>
          <section data-p="erase" class="pe-pane active">
            <p class="pe-hint">Tô kín vật muốn xoá (tô rộng hơn vật một chút), rồi bấm <b>Xoá vùng đã tô</b>. Vật to thì xoá từng phần cho đẹp.</p>
            <label class="pe-lbl">Cỡ cọ <span id="peBrushVal"></span></label>
            <input type="range" id="peBrush" min="5" max="200" value="40">
            <div class="pe-row"><button class="pe-ghost" id="peClearMask">Bỏ vùng tô</button></div>
            <button class="pe-primary" id="peErase">✨ Xoá vùng đã tô</button>
            <p class="pe-status" id="peEraseStatus"></p>
          </section>
          <section data-p="crop" class="pe-pane">
            <label class="pe-lbl">Tỉ lệ khung</label>
            <div class="pe-chips" id="peRatios">
              <button data-r="0" class="active">Tự do</button><button data-r="orig">Như ảnh gốc</button>
              <button data-r="1">1:1</button><button data-r="0.75">3:4</button><button data-r="0.8">4:5</button>
              <button data-r="0.5625">9:16</button><button data-r="1.7778">16:9</button>
            </div>
            <p class="pe-hint">Kéo khung hoặc 4 góc để chọn vùng giữ lại.</p>
            <button class="pe-primary" id="peCropApply">✂️ Cắt ảnh</button>
            <label class="pe-lbl" style="margin-top:18px">Xoay &amp; lật</label>
            <div class="pe-row"><button class="pe-ghost" id="peRotL">⟲ Xoay trái</button><button class="pe-ghost" id="peRotR">⟳ Xoay phải</button><button class="pe-ghost" id="peFlip">⇋ Lật ngang</button></div>
          </section>
          <section data-p="adjust" class="pe-pane">
            ${[['bright','Độ sáng'],['contrast','Tương phản'],['sat','Độ đậm màu'],['warm','Ấm ↔ Lạnh'],['sharp','Độ nét']].map(([k,l])=>`
              <label class="pe-lbl">${l} <span id="peV_${k}">0</span></label>
              <input type="range" id="peA_${k}" min="${k==='sharp'?0:-100}" max="100" value="0">`).join('')}
            <div class="pe-row"><button class="pe-ghost" id="peAdjReset">Về 0</button></div>
            <button class="pe-primary" id="peAdjApply">✓ Áp dụng màu</button>
          </section>
        </aside>
        <div class="pe-stage" id="peStage">
          <div class="pe-wrap" id="peWrap">
            <canvas id="peView"></canvas>
            <canvas id="peMask" class="pe-mask"></canvas>
            <div class="pe-crop" id="peCrop" hidden><i data-h="nw"></i><i data-h="ne"></i><i data-h="sw"></i><i data-h="se"></i></div>
            <div class="pe-cursor" id="peCursor" hidden></div>
          </div>
          <div class="pe-busy" id="peBusy" hidden><div><span class="pe-spin"></span><b id="peBusyText">Đang xử lý…</b></div></div>
        </div>
      </div>`;
    document.body.appendChild(d);

    d.querySelectorAll('.pe-tabs button').forEach(b=> b.onclick = ()=> setTool(b.dataset.t));
    $('peUndo').onclick = undo; $('peRedo').onclick = redo;
    $('peCancel').onclick = ()=> { if(!S || S.hist.length <= 1 || confirm('Bỏ các chỉnh sửa và đóng?')) close(); };
    $('peSave').onclick = save;
    const cmp = $('peCompare');
    const showOrig = on => { if(!S) return; S.comparing = on; render(); };
    cmp.onmousedown = cmp.ontouchstart = e => { e.preventDefault(); showOrig(true); };
    cmp.onmouseup = cmp.onmouseleave = cmp.ontouchend = ()=> showOrig(false);
    $('peZoomIn').onclick = ()=> setZoom(S.zoom * 1.25);
    $('peZoomOut').onclick = ()=> setZoom(S.zoom / 1.25);
    $('peZoomFit').onclick = ()=> setZoom(fitZoom());
    $('peBrush').oninput = ()=> { $('peBrushVal').textContent = $('peBrush').value + 'px'; };
    $('peClearMask').onclick = clearMask;
    $('peErase').onclick = erase;
    $('peRatios').onclick = e => { const b = e.target.closest('button'); if(!b) return;
      $('peRatios').querySelectorAll('button').forEach(x=> x.classList.toggle('active', x===b));
      S.ratio = b.dataset.r === 'orig' ? S.cur.width / S.cur.height : +b.dataset.r; resetCrop(); };
    $('peCropApply').onclick = applyCrop;
    $('peRotL').onclick = ()=> rotate(-1); $('peRotR').onclick = ()=> rotate(1); $('peFlip').onclick = flip;
    ['bright','contrast','sat','warm','sharp'].forEach(k=> $('peA_'+k).oninput = ()=> { $('peV_'+k).textContent = $('peA_'+k).value; previewAdjust(); });
    $('peAdjReset').onclick = ()=> { resetAdjust(); render(); };
    $('peAdjApply').onclick = applyAdjust;
    initMaskPainting(); initCropDrag();
    document.addEventListener('keydown', e=>{
      if(!S || !$('peRoot').classList.contains('show')) return;
      if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='z'){ e.preventDefault(); e.shiftKey ? redo() : undo(); }
      if(e.key === 'Escape') $('peCancel').click();
    });
    window.addEventListener('resize', ()=> { if(S && S.fit) setZoom(fitZoom()); });
  }

  /* ---------- mở / đóng / lưu ---------- */
  function loadImage(src){
    return new Promise((res, rej)=>{
      const img = new Image(); img.crossOrigin = 'anonymous';
      img.onload = ()=> res(img); img.onerror = ()=> rej(new Error('Không mở được ảnh')); img.src = src;
    });
  }
  async function open(src, onSave){
    buildUI();
    busy('Đang mở ảnh…');
    $('peRoot').classList.add('show'); document.body.style.overflow = 'hidden';
    try{
      const img = await loadImage(src);
      const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const c = mk(Math.round(img.naturalWidth*k), Math.round(img.naturalHeight*k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      S = {cur: c, hist: [c], pos: 0, onSave, tool: 'erase', zoom: 1, fit: true, ratio: 0, crop: null, adjPreview: null, comparing: false};
      resetAdjust(); $('peBrushVal').textContent = $('peBrush').value + 'px';
      setTool('erase'); setZoom(fitZoom()); syncHist();
      warmModel();
    }catch(e){ toast(e.message); close(); }
    finally{ busy(false); }
  }
  function close(){ $('peRoot').classList.remove('show'); document.body.style.overflow = ''; S = null; }
  function save(){
    if(!S) return;
    if(S.tool === 'adjust' && adjActive() && !confirm('Màu đang chỉnh chưa bấm "Áp dụng" — lưu ảnh KHÔNG kèm phần màu này?')) return;
    const cb = S.onSave, c = S.cur;
    busy('Đang lưu…');
    c.toBlob(blob=>{
      busy(false);
      const file = new File([blob], 'chinh-anh-' + Date.now() + '.jpg', {type:'image/jpeg'});
      const url = c.toDataURL('image/jpeg', 0.92);
      close(); cb && cb(file, url);
    }, 'image/jpeg', 0.92);
  }
  function busy(msg){ $('peBusy').hidden = !msg; if(msg) $('peBusyText').textContent = msg; }

  /* ---------- lịch sử ---------- */
  function commit(c){
    S.hist = S.hist.slice(0, S.pos + 1); S.hist.push(c);
    if(S.hist.length > MAX_HISTORY) S.hist.splice(1, 1);   // luôn giữ ảnh gốc ở đầu để so sánh
    S.pos = S.hist.length - 1; S.cur = c;
    clearMask(); resetAdjust();
    setZoom(S.fit ? fitZoom() : S.zoom); if(S.tool === 'crop') resetCrop(); syncHist();
  }
  function undo(){ if(!S || S.pos <= 0) return; S.pos--; S.cur = S.hist[S.pos]; afterHist(); }
  function redo(){ if(!S || S.pos >= S.hist.length - 1) return; S.pos++; S.cur = S.hist[S.pos]; afterHist(); }
  function afterHist(){ clearMask(); resetAdjust(); setZoom(S.fit ? fitZoom() : S.zoom); if(S.tool === 'crop') resetCrop(); syncHist(); }
  function syncHist(){ $('peUndo').disabled = S.pos <= 0; $('peRedo').disabled = S.pos >= S.hist.length - 1; }

  /* ---------- hiển thị & phóng to ---------- */
  function fitZoom(){
    const st = $('peStage'); const pad = 40;
    return Math.min((st.clientWidth - pad) / S.cur.width, (st.clientHeight - pad) / S.cur.height, 1);
  }
  function setZoom(z){
    if(!S) return;
    S.zoom = Math.max(0.05, Math.min(z, 4)); S.fit = Math.abs(S.zoom - fitZoom()) < 0.001;
    $('peZoomVal').textContent = Math.round(S.zoom * 100) + '%';
    sizeCanvases(); if(S.tool === 'crop' && S.crop) drawCrop();
  }
  function sizeCanvases(){
    const w = S.cur.width, h = S.cur.height, cw = Math.round(w * S.zoom), ch = Math.round(h * S.zoom);
    const v = $('peView'), m = $('peMask');
    if(v.width !== w || v.height !== h){ v.width = w; v.height = h; }
    if(m.width !== w || m.height !== h){ m.width = w; m.height = h; }
    [v, m].forEach(c=> { c.style.width = cw + 'px'; c.style.height = ch + 'px'; });
    $('peWrap').style.width = cw + 'px'; $('peWrap').style.height = ch + 'px';
    render();
  }
  function render(){
    if(!S) return;
    const v = $('peView'), g = v.getContext('2d');
    const src = S.comparing ? S.hist[0] : (S.adjPreview || S.cur);
    g.clearRect(0, 0, v.width, v.height);
    g.drawImage(src, 0, 0, v.width, v.height);
    $('peMask').style.visibility = S.comparing ? 'hidden' : '';
  }

  function setTool(t){
    S.tool = t;
    document.querySelectorAll('#peRoot .pe-tabs button').forEach(b=> b.classList.toggle('active', b.dataset.t===t));
    document.querySelectorAll('#peRoot .pe-pane').forEach(p=> p.classList.toggle('active', p.dataset.p===t));
    $('peMask').style.display = t === 'erase' ? '' : 'none';
    $('peCrop').hidden = t !== 'crop';
    $('peStage').classList.toggle('pe-brush', t === 'erase');
    if(t === 'crop') resetCrop();
    if(t !== 'adjust'){ S.adjPreview = null; render(); } else previewAdjust();
  }

  /* ---------- XOÁ VẬT THỂ ---------- */
  function initMaskPainting(){
    const m = $('peMask'), cur = $('peCursor');
    let drawing = false, last = null;
    const pt = e => { const r = m.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e;
      return {x: (p.clientX - r.left) / r.width * m.width, y: (p.clientY - r.top) / r.height * m.height, cx: p.clientX - r.left, cy: p.clientY - r.top}; };
    const dot = (a, b) => {
      const g = m.getContext('2d'); const size = +$('peBrush').value / S.zoom;
      g.strokeStyle = g.fillStyle = 'rgba(255,40,90,1)'; g.lineWidth = size; g.lineCap = g.lineJoin = 'round';
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      S.hasMask = true;
    };
    const moveCursor = p => { const s = +$('peBrush').value; Object.assign(cur.style, {width: s+'px', height: s+'px', left: p.cx+'px', top: p.cy+'px'}); };
    const down = e => { if(S.tool !== 'erase' || e.button > 0) return; e.preventDefault(); drawing = true; last = pt(e); dot(last, last); };
    const move = e => { const p = pt(e); if(S.tool==='erase'){ cur.hidden = false; moveCursor(p); }
      if(!drawing) return; e.preventDefault(); dot(last, p); last = p; };
    const up = ()=> { drawing = false; };
    m.addEventListener('mousedown', down); m.addEventListener('touchstart', down, {passive:false});
    window.addEventListener('mousemove', e=> { if(e.target === m || drawing) move(e); else cur.hidden = true; });
    m.addEventListener('touchmove', move, {passive:false});
    window.addEventListener('mouseup', up); m.addEventListener('touchend', up);
    m.addEventListener('mouseleave', ()=> { cur.hidden = true; });
  }
  function clearMask(){ if(!S) return; const m = $('peMask'); m.getContext('2d').clearRect(0, 0, m.width, m.height); S.hasMask = false; }

  function loadScript(src){
    return new Promise((res, rej)=>{ const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = ()=> rej(new Error('Không tải được thư viện AI')); document.head.appendChild(s); });
  }
  function getSession(onProgress){
    if(session) return Promise.resolve(session);
    if(sessionLoading) return sessionLoading;
    sessionLoading = (async ()=>{
      if(!window.ort) await loadScript(ORT_URL);
      ort.env.wasm.wasmPaths = ORT_WASM; ort.env.wasm.numThreads = 1;
      // tải model 28MB (trình duyệt lưu cache, lần sau mở nhanh)
      const res = await fetch(MODEL_URL);
      if(!res.ok) throw new Error('Không tải được model xoá vật thể');
      const total = +res.headers.get('content-length') || 28079181;
      const reader = res.body.getReader(); const chunks = []; let got = 0;
      for(;;){ const {done, value} = await reader.read(); if(done) break; chunks.push(value); got += value.length; onProgress && onProgress(got / total); }
      const buf = new Uint8Array(got); let o = 0; for(const c of chunks){ buf.set(c, o); o += c.length; }
      session = await ort.InferenceSession.create(buf, {executionProviders:['wasm']});
      return session;
    })();
    sessionLoading.catch(()=> { sessionLoading = null; });
    return sessionLoading;
  }
  function warmModel(){ getSession().catch(()=>{}); }   // tải sẵn trong nền khi mở trình chỉnh

  async function erase(){
    if(!S.hasMask){ toast('Tô lên vật cần xoá trước nhé'); return; }
    const st = $('peEraseStatus'); st.textContent = '';
    busy('Đang tải AI xoá vật thể…');
    try{
      const sess = await getSession(p=> busy('Đang tải AI xoá vật thể… ' + Math.round(p*100) + '% (chỉ lần đầu)'));
      busy('AI đang xoá… (vài giây)');
      await new Promise(r=> setTimeout(r, 30));
      const w = S.cur.width, h = S.cur.height, n = w * h;
      const px = S.cur.getContext('2d').getImageData(0, 0, w, h).data;
      const mk_ = $('peMask').getContext('2d').getImageData(0, 0, w, h).data;
      const img = new Uint8Array(3 * n), mask = new Uint8Array(n);
      for(let i = 0; i < n; i++){
        img[i] = px[i*4]; img[n + i] = px[i*4 + 1]; img[2*n + i] = px[i*4 + 2];
        mask[i] = mk_[i*4 + 3] > 20 ? 0 : 255;           // 0 = vùng cần xoá, 255 = giữ nguyên
      }
      const out = await sess.run({
        image: new ort.Tensor('uint8', img, [1, 3, h, w]),
        mask: new ort.Tensor('uint8', mask, [1, 1, h, w])
      });
      const r = out[sess.outputNames[0]].data;
      const c = mk(w, h), g = c.getContext('2d'), id = g.createImageData(w, h), d = id.data;
      for(let i = 0; i < n; i++){
        // chỉ lấy điểm ảnh AI vẽ trong vùng đã tô; ngoài vùng giữ đúng ảnh cũ
        if(mask[i] === 0){ d[i*4] = r[i]; d[i*4+1] = r[n+i]; d[i*4+2] = r[2*n+i]; }
        else { d[i*4] = px[i*4]; d[i*4+1] = px[i*4+1]; d[i*4+2] = px[i*4+2]; }
        d[i*4+3] = 255;
      }
      g.putImageData(id, 0, 0);
      commit(c);
      st.textContent = 'Xong. Chưa ưng thì bấm ↶ hoàn tác hoặc tô xoá tiếp.';
    }catch(e){ console.error(e); toast('Xoá vật thể lỗi: ' + (e.message || e)); }
    finally{ busy(false); }
  }

  /* ---------- CẮT & XOAY ---------- */
  function resetCrop(){
    if(!S) return;
    const W = S.cur.width, H = S.cur.height; let w = W, h = H;
    if(S.ratio){ if(W / H > S.ratio) w = H * S.ratio; else h = W / S.ratio; }
    S.crop = {x: (W - w) / 2, y: (H - h) / 2, w, h};
    drawCrop();
  }
  function drawCrop(){
    const c = S.crop, z = S.zoom, el = $('peCrop');
    Object.assign(el.style, {left: c.x*z+'px', top: c.y*z+'px', width: c.w*z+'px', height: c.h*z+'px'});
  }
  function initCropDrag(){
    const el = $('peCrop'); let drag = null;
    const P = e => { const p = e.touches ? e.touches[0] : e; return {x: p.clientX, y: p.clientY}; };
    const start = e => { e.preventDefault(); e.stopPropagation(); drag = {h: e.target.dataset.h || 'move', p: P(e), c: {...S.crop}}; };
    el.addEventListener('mousedown', start); el.addEventListener('touchstart', start, {passive:false});
    const move = e => {
      if(!drag) return; e.preventDefault();
      const p = P(e), dx = (p.x - drag.p.x) / S.zoom, dy = (p.y - drag.p.y) / S.zoom, W = S.cur.width, H = S.cur.height;
      let {x, y, w, h} = drag.c; const min = 20;
      if(drag.h === 'move'){ x = Math.max(0, Math.min(W - w, x + dx)); y = Math.max(0, Math.min(H - h, y + dy)); }
      else {
        const L = drag.h.includes('w'), T = drag.h.includes('n');
        let x2 = x + w, y2 = y + h;
        if(L) x = Math.max(0, Math.min(x2 - min, x + dx)); else x2 = Math.min(W, Math.max(x + min, x2 + dx));
        if(T) y = Math.max(0, Math.min(y2 - min, y + dy)); else y2 = Math.min(H, Math.max(y + min, y2 + dy));
        w = x2 - x; h = y2 - y;
        if(S.ratio){
          // giữ tỉ lệ: chỉnh theo chiều rộng, rồi co lại nếu chạm mép
          h = w / S.ratio;
          if(T) y = y2 - h;
          if(y < 0){ y = 0; h = y2; w = h * S.ratio; if(L) x = x2 - w; }
          if(y + h > H){ h = H - y; w = h * S.ratio; if(L) x = x2 - w; }
        }
      }
      S.crop = {x, y, w, h}; drawCrop();
    };
    window.addEventListener('mousemove', move); window.addEventListener('touchmove', move, {passive:false});
    window.addEventListener('mouseup', ()=> drag = null); window.addEventListener('touchend', ()=> drag = null);
  }
  function applyCrop(){
    const c = S.crop; if(!c) return;
    const x = Math.round(c.x), y = Math.round(c.y), w = Math.round(c.w), h = Math.round(c.h);
    if(w === S.cur.width && h === S.cur.height){ toast('Kéo khung nhỏ lại để chọn vùng cần giữ'); return; }
    const n = mk(w, h); n.getContext('2d').drawImage(S.cur, x, y, w, h, 0, 0, w, h);
    commit(n); setZoom(fitZoom());
  }
  function rotate(dir){
    const c = S.cur, n = mk(c.height, c.width), g = n.getContext('2d');
    g.translate(n.width / 2, n.height / 2); g.rotate(dir * Math.PI / 2); g.drawImage(c, -c.width / 2, -c.height / 2);
    commit(n); setZoom(fitZoom());
  }
  function flip(){
    const c = S.cur, n = mk(c.width, c.height), g = n.getContext('2d');
    g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); commit(n);
  }

  /* ---------- CHỈNH MÀU ---------- */
  const AK = ['bright','contrast','sat','warm','sharp'];
  const adjVals = () => Object.fromEntries(AK.map(k=> [k, +$('peA_'+k).value]));
  const adjActive = () => AK.some(k=> +$('peA_'+k).value !== 0);
  function resetAdjust(){ AK.forEach(k=> { $('peA_'+k).value = 0; $('peV_'+k).textContent = '0'; }); if(S) S.adjPreview = null; }
  function adjustCanvas(src, v){
    const w = src.width, h = src.height, c = clone(src), g = c.getContext('2d');
    const id = g.getImageData(0, 0, w, h), d = id.data;
    const b = v.bright * 1.2, ct = (100 + v.contrast) / 100, s = (100 + v.sat) / 100, wr = v.warm * 0.35;
    const lut = new Uint8ClampedArray(256);
    for(let i = 0; i < 256; i++) lut[i] = (i - 128) * ct + 128 + b;
    for(let i = 0; i < d.length; i += 4){
      let r = lut[d[i]], gg = lut[d[i+1]], bb = lut[d[i+2]];
      const l = 0.299*r + 0.587*gg + 0.114*bb;
      r = l + (r - l) * s; gg = l + (gg - l) * s; bb = l + (bb - l) * s;
      d[i] = r + wr; d[i+1] = gg + wr * 0.25; d[i+2] = bb - wr;
    }
    if(v.sharp > 0){
      // làm nét kiểu unsharp mask 3x3
      const a = v.sharp / 100 * 1.2, o = new Uint8ClampedArray(d), W4 = w * 4;
      for(let y = 1; y < h - 1; y++) for(let x = 1; x < w - 1; x++){
        const i = y * W4 + x * 4;
        for(let k = 0; k < 3; k++){
          const blur = (o[i-4+k] + o[i+4+k] + o[i-W4+k] + o[i+W4+k]) / 4;
          d[i+k] = o[i+k] + a * (o[i+k] - blur);
        }
      }
    }
    g.putImageData(id, 0, 0); return c;
  }
  let adjTimer = null;
  function previewAdjust(){
    if(!S) return;
    clearTimeout(adjTimer);
    adjTimer = setTimeout(()=>{
      if(!adjActive()){ S.adjPreview = null; render(); return; }
      // xem trước trên bản nhỏ cho mượt, rồi phóng lên khung hiển thị
      const k = Math.min(1, 1400 / Math.max(S.cur.width, S.cur.height));
      const small = mk(Math.round(S.cur.width*k), Math.round(S.cur.height*k));
      small.getContext('2d').drawImage(S.cur, 0, 0, small.width, small.height);
      S.adjPreview = adjustCanvas(small, adjVals()); render();
    }, 40);
  }
  function applyAdjust(){
    if(!adjActive()){ toast('Kéo thanh chỉnh trước nhé'); return; }
    busy('Đang áp dụng…');
    setTimeout(()=>{ const c = adjustCanvas(S.cur, adjVals()); busy(false); commit(c); }, 30);
  }

  window.PhotoEditor = {open};
})();
