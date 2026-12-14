/* ============================================================
   TRÌNH CHỈNH ẢNH TRONG ADMIN — chạy hoàn toàn trên máy, miễn phí, ảnh không gửi đi đâu.
   Bố cục kiểu Hypic / CapCut / Photoshop: thanh công cụ bên trái, bảng tuỳ chọn, ảnh ở giữa.
   Công cụ:
     🎞 Bộ lọc      17 bộ lọc có ảnh xem trước + thanh cường độ
     🎨 Chỉnh màu   sáng, tương phản, vùng sáng/tối, độ đậm, ấm/lạnh, tint, mờ matte, viền tối, hạt film + "Tự động làm đẹp"
     💎 Nét HD      làm nét, chi tiết (clarity), khử nhiễu, phóng to 1.5×/2× + "Tăng nét HD tự động"
     ✂️ Cắt & xoay  tỉ lệ khung, nghiêng chỉnh thẳng, xoay, lật
     ✨ Xoá vật thể tô lên vật cần xoá, AI MI-GAN (onnxruntime-web, model ở R2) vẽ lại nền
     🔤 Chữ & sticker chữ, nhãn SALE/NEW, emoji — kéo thả, đổi cỡ, xoay
     🖼 Khung & nền  mở rộng khung theo tỉ lệ, nền trắng/màu/mờ theo ảnh
     🧩 Ghép ảnh    nhiều bố cục, kéo ảnh trong ô, chỉnh khoảng cách/bo góc/nền
   Hoàn tác/làm lại, giữ nút để so sánh ảnh gốc, phóng to, lưu với 3 mức: nhẹ cho web / HD / gốc tối đa.
   Dùng:
     PhotoEditor.open(src, (file, dataUrl) => {...})
     PhotoEditor.collage([src, src, ...], (file, dataUrl) => {...})   // mở thẳng ở tab Ghép ảnh
============================================================ */
(function(){
  'use strict';
  const ORT_URL = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.wasm.min.js';
  const ORT_WASM = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
  const MODEL_URL = '/media/models/migan_pipeline_v2.onnx';
  const MAX_SIDE = 4096;       // cạnh dài tối đa khi mở / phóng to
  const PROXY = 1400;          // ảnh xem trước thu về cạnh dài này cho kéo thanh trượt mượt
  const MAX_HISTORY = 14;

  let S = null;                // trạng thái phiên chỉnh
  let session = null, sessionLoading = null;

  const $ = id => document.getElementById(id);
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const clone = c => { const n = mk(c.width, c.height); n.getContext('2d').drawImage(c, 0, 0); return n; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const toast = m => (typeof showToast === 'function' ? showToast(m) : alert(m));

  /* ============================================================
     XỬ LÝ ẢNH (thuần canvas, không thư viện)
  ============================================================ */
  const KEYS = ['bright','contrast','hi','sh','fade','sat','vib','warm','tint','bw','vig','grain','sharp','clarity','denoise'];
  const zeroP = () => { const p = {}; KEYS.forEach(k => p[k] = 0); return p; };

  function boxBlurPass(src, dst, w, h, r, horizontal){
    const stride = horizontal ? 4 : w * 4, len = horizontal ? w : h, lines = horizontal ? h : w, lineStep = horizontal ? w * 4 : 4;
    const inv = 1 / (2 * r + 1);
    for(let l = 0; l < lines; l++){
      const base = l * lineStep;
      for(let c = 0; c < 3; c++){
        const o = base + c; let sum = 0;
        for(let k = -r; k <= r; k++) sum += src[o + clamp(k, 0, len - 1) * stride];
        for(let i = 0; i < len; i++){
          dst[o + i * stride] = sum * inv;
          sum += src[o + Math.min(i + r + 1, len - 1) * stride] - src[o + Math.max(i - r, 0) * stride];
        }
      }
    }
  }
  function blurRGB(data, w, h, r, passes){
    let a = new Uint8ClampedArray(data), b = new Uint8ClampedArray(data.length);
    for(let p = 0; p < (passes || 1); p++){ boxBlurPass(a, b, w, h, r, true); boxBlurPass(b, a, w, h, r, false); }
    return a;
  }

  /* Áp toàn bộ chỉnh màu / nét lên 1 canvas, trả canvas mới. P = {bright, contrast, ..., tone:{s,h,a}} */
  function process(src, P){
    const w = src.width, h = src.height, L = Math.max(w, h);
    const out = mk(w, h), g = out.getContext('2d'); g.drawImage(src, 0, 0);
    const id = g.getImageData(0, 0, w, h), d = id.data;
    const ct = Math.max(0, (100 + P.contrast) / 100), br = P.bright * 1.2, sat = Math.max(0, (100 + P.sat) / 100), vib = P.vib / 100;
    const wr = P.warm * 0.35, tn = P.tint * 0.3, hi = P.hi / 100, sh = P.sh / 100;
    const fa = clamp(P.fade, 0, 100) / 100 * 0.22, bw = clamp(P.bw, 0, 100) / 100;
    const tone = P.tone && P.tone.a > 0 ? P.tone : null;
    const lut = new Float32Array(256);
    for(let i = 0; i < 256; i++) lut[i] = (i - 128) * ct + 128 + br;
    for(let i = 0; i < d.length; i += 4){
      let r = lut[d[i]], gr = lut[d[i+1]], b = lut[d[i+2]];
      let l = 0.299 * r + 0.587 * gr + 0.114 * b;
      if(sh || hi){ const t = clamp(l, 0, 255) / 255; const add = sh * (1 - t) * (1 - t) * 80 + hi * t * t * 80; r += add; gr += add; b += add; }
      if(wr || tn){ r += wr + tn * 0.4; b += -wr + tn * 0.4; gr += wr * 0.25 - tn; }
      l = 0.299 * r + 0.587 * gr + 0.114 * b;
      const mx = Math.max(r, gr, b), mn = Math.min(r, gr, b), m = clamp((mx - mn) / 255, 0, 1);
      const f = sat * (1 + vib * (1 - m));
      r = l + (r - l) * f; gr = l + (gr - l) * f; b = l + (b - l) * f;
      if(bw){ r += (l - r) * bw; gr += (l - gr) * bw; b += (l - b) * bw; }
      if(fa){ r = r * (1 - fa) + 102 * fa; gr = gr * (1 - fa) + 102 * fa; b = b * (1 - fa) + 102 * fa; }
      if(tone){
        const t = clamp(l, 0, 255) / 255, a = tone.a * 0.35, ws = (1 - t) * a, wh = t * a;
        r += (tone.s[0] - r) * ws + (tone.h[0] - r) * wh;
        gr += (tone.s[1] - gr) * ws + (tone.h[1] - gr) * wh;
        b += (tone.s[2] - b) * ws + (tone.h[2] - b) * wh;
      }
      d[i] = r; d[i+1] = gr; d[i+2] = b;
    }
    const rad = x => Math.max(1, Math.round(L * x));
    if(P.denoise > 0){
      const bl = blurRGB(d, w, h, rad(0.0009), 1), mix = P.denoise / 100 * 0.75;
      for(let i = 0; i < d.length; i += 4){ d[i] = d[i] * (1 - mix) + bl[i] * mix; d[i+1] = d[i+1] * (1 - mix) + bl[i+1] * mix; d[i+2] = d[i+2] * (1 - mix) + bl[i+2] * mix; }
    }
    if(P.clarity){
      const bl = blurRGB(d, w, h, rad(0.016), 2), amt = P.clarity / 100 * 0.9;
      for(let i = 0; i < d.length; i += 4){ d[i] += amt * (d[i] - bl[i]); d[i+1] += amt * (d[i+1] - bl[i+1]); d[i+2] += amt * (d[i+2] - bl[i+2]); }
    }
    if(P.sharp > 0){
      const bl = blurRGB(d, w, h, rad(0.0007), 1), amt = P.sharp / 100 * 1.8;
      for(let i = 0; i < d.length; i += 4){ d[i] += amt * (d[i] - bl[i]); d[i+1] += amt * (d[i+1] - bl[i+1]); d[i+2] += amt * (d[i+2] - bl[i+2]); }
    }
    if(P.vig > 0 || P.grain > 0){
      const cx = w / 2, cy = h / 2, maxD = Math.hypot(cx, cy), v = P.vig / 100, gn = P.grain * 0.9;
      let seed = 1234567;
      for(let y = 0; y < h; y++) for(let x = 0; x < w; x++){
        const i = (y * w + x) * 4; let k = 1, n = 0;
        if(v > 0){ const t = clamp((Math.hypot(x - cx, y - cy) / maxD - 0.35) / 0.65, 0, 1); k = 1 - v * 0.85 * t * t * (3 - 2 * t); }
        if(gn > 0){ seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; n = (((seed >>> 0) / 4294967295) - 0.5) * gn; }
        d[i] = d[i] * k + n; d[i+1] = d[i+1] * k + n; d[i+2] = d[i+2] * k + n;
      }
    }
    g.putImageData(id, 0, 0);
    return out;
  }
  const hasEffect = P => KEYS.some(k => P[k]) || !!(P.tone && P.tone.a > 0);

  /* Bản thu nhỏ để xem trước mượt (lưu theo từng canvas) */
  const pcache = new WeakMap();
  function proxyOf(c, max){
    max = max || PROXY;
    const key = max === PROXY ? c : null;
    let p = key ? pcache.get(key) : null;
    if(p) return p;
    const k = Math.min(1, max / Math.max(c.width, c.height));
    if(k === 1) p = c;
    else { p = mk(c.width * k, c.height * k); const g = p.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, p.width, p.height); }
    if(key) pcache.set(key, p);
    return p;
  }

  /* ============================================================
     BỘ LỌC — tham số cộng thêm vào chỉnh màu của người dùng
  ============================================================ */
  const FILTERS = [
    {id:'none', n:'Gốc', p:{}},
    {id:'fresh', n:'Tươi sáng', p:{bright:8, contrast:6, sat:12, vib:22, warm:4}},
    {id:'natural', n:'Tự nhiên', p:{contrast:8, vib:14, sh:14, hi:-8}},
    {id:'portrait', n:'Da mịn', p:{bright:7, warm:7, sat:4, fade:6, sh:10, denoise:22}},
    {id:'korea', n:'Hàn Quốc', p:{bright:12, contrast:-4, sat:-6, fade:10, warm:-4, tint:-4}},
    {id:'pastel', n:'Pastel', p:{bright:12, contrast:-10, sat:-4, vib:12, fade:14, warm:-3, tint:6}},
    {id:'dream', n:'Mộng mơ', p:{bright:10, contrast:-12, fade:16, tint:10, warm:6, clarity:-14}},
    {id:'warm', n:'Nắng ấm', p:{warm:28, sat:8, bright:4, vib:8}},
    {id:'cool', n:'Mát lạnh', p:{warm:-26, tint:-4, contrast:8, vib:8}},
    {id:'matte', n:'Matte', p:{contrast:-6, fade:30, sat:-6}},
    {id:'film', n:'Film', p:{contrast:12, sat:-8, warm:8, fade:18, grain:22, vig:18, tone:{s:[20,40,70], h:[255,214,160], a:0.5}}},
    {id:'vintage', n:'Cổ điển', p:{contrast:6, sat:-18, warm:22, fade:26, vig:26, grain:18}},
    {id:'cine', n:'Điện ảnh', p:{contrast:18, sat:-6, sh:-8, vig:20, tone:{s:[0,70,90], h:[255,190,120], a:0.7}}},
    {id:'moody', n:'Trầm ấm', p:{contrast:14, sat:-10, bright:-6, warm:10, sh:-12, vig:24}},
    {id:'hdr', n:'HDR', p:{contrast:12, sh:34, hi:-26, vib:22, clarity:30}},
    {id:'bw', n:'Đen trắng', p:{bw:100, contrast:14}},
    {id:'noir', n:'Noir', p:{bw:100, contrast:34, bright:-6, vig:30}}
  ];
  const findFilter = id => FILTERS.find(f => f.id === id) || FILTERS[0];

  /* Tham số hiệu lực = chỉnh tay + bộ lọc × cường độ */
  function effParams(){
    const P = {}, f = findFilter(S.filter), a = S.filterAmt / 100;
    KEYS.forEach(k => P[k] = (S.adj[k] || 0) + ((f.p[k] || 0) * a));
    if(f.p.tone) P.tone = {s: f.p.tone.s, h: f.p.tone.h, a: f.p.tone.a * a};
    return P;
  }

  /* ============================================================
     GIAO DIỆN
  ============================================================ */
  const TOOLS = [
    ['filter','🎞','Bộ lọc'], ['adjust','🎨','Chỉnh màu'], ['hd','💎','Nét HD'], ['crop','✂️','Cắt & xoay'],
    ['erase','✨','Xoá vật thể'], ['text','🔤','Chữ & sticker'], ['frame','🖼','Khung & nền'], ['collage','🧩','Ghép ảnh'], ['ai','🤖','Sửa bằng AI']
  ];
  const AI_CHIPS = [
    ['Làm đẹp ảnh', 'Enhance this fashion photo: improve lighting, skin tone and color balance, keep it natural and realistic.'],
    ['Xoá phông, nền trắng', 'Remove the background and replace it with a clean pure white studio background, keep the model and garment exactly the same.'],
    ['Nền studio sang trọng', 'Replace the background with an elegant minimal beige studio backdrop with soft light, keep the model and garment exactly the same.'],
    ['Nền ngoài trời', 'Replace the background with a soft-focus sunny city street, keep the model and garment exactly the same.'],
    ['Xoá vật thừa', 'Remove distracting objects and people from the background, keep the model and garment exactly the same.'],
    ['Ủi phẳng nếp nhăn', 'Smooth out wrinkles on the garment so it looks freshly ironed, keep everything else exactly the same.']
  ];
  const nearestRatio = (w, h) => { const r = w / h; return [['1:1',1],['2:3',.6667],['3:2',1.5],['3:4',.75],['4:3',1.3333],['4:5',.8],['5:4',1.25],['9:16',.5625],['16:9',1.7778]].sort((a, b) => Math.abs(a[1] - r) - Math.abs(b[1] - r))[0][0]; };
  const sld = (key, label, min, max, val) => `<label class="pe-lbl">${label} <span id="peV_${key}">${val || 0}</span></label><input type="range" data-adj="${key}" min="${min}" max="${max}" value="${val || 0}">`;
  const RATIOS = [['Giữ nguyên','orig'], ['1:1',1], ['3:4',0.75], ['4:5',0.8], ['9:16',0.5625], ['16:9',1.7778], ['4:3',1.3333]];
  const FONTS = [['Sans','"Segoe UI", Arial, sans-serif'], ['Đậm','Impact, "Arial Black", sans-serif'], ['Serif','Georgia, "Times New Roman", serif'], ['Thanh lịch','"Playfair Display", Georgia, serif'], ['Viết tay','"Brush Script MT", "Comic Sans MS", cursive'], ['Máy chữ','"Courier New", monospace']];
  const EMOJIS = '❤️ 💖 ✨ ⭐ 🌟 🔥 🎀 🌸 🌼 🍃 🦋 🌈 ☁️ 🌙 ☀️ 💎 👑 🛍️ 💯 🆕 🎁 🎉 💐 🍒 🍓 🕊️ 👗 👠 💄 🏷️'.split(' ');
  const BADGES = [['SALE','#E0262F','#fff'], ['NEW','#111','#fff'], ['-20%','#E0262F','#fff'], ['HOT 🔥','#FF6A00','#fff'], ['BEST SELLER','#111','#F5D77A'], ['FREESHIP','#0E7C66','#fff']];

  function buildUI(){
    if($('peRoot')) return;
    const d = document.createElement('div');
    d.id = 'peRoot'; d.className = 'pe-root';
    d.innerHTML = `
      <div class="pe-top">
        <b class="pe-title">🖌 Chỉnh ảnh</b>
        <button class="pe-ic" id="peUndo" title="Hoàn tác (Ctrl+Z)">↶</button>
        <button class="pe-ic" id="peRedo" title="Làm lại (Ctrl+Shift+Z)">↷</button>
        <button class="pe-ghost" id="peCompare" title="Nhấn giữ để xem ảnh gốc">👁 Ảnh gốc</button>
        <span class="pe-zoom"><button class="pe-ic" id="peZoomOut">−</button><span id="peZoomVal">100%</span><button class="pe-ic" id="peZoomIn">+</button><button class="pe-ghost" id="peZoomFit">Vừa khung</button></span>
        <span class="pe-grow"></span>
        <button class="pe-ghost" id="peCancel">Huỷ</button>
        <button class="pe-save" id="peSave">✓ Lưu ảnh</button>
      </div>
      <div class="pe-main">
        <nav class="pe-rail" id="peRail">${TOOLS.map(([id, ic, n]) => `<button data-t="${id}"><i>${ic}</i><span>${n}</span></button>`).join('')}</nav>
        <aside class="pe-panel" id="pePanel">
          <section data-p="filter" class="pe-pane">
            <p class="pe-hint">Chạm vào một bộ lọc để xem ngay. Kéo thanh để chỉnh đậm nhạt.</p>
            <div class="pe-filters" id="peFilters"></div>
            <label class="pe-lbl">Cường độ <span id="peFilterAmtV">100</span></label>
            <input type="range" id="peFilterAmt" min="0" max="100" value="100">
            <button class="pe-primary" data-apply="1">✓ Áp dụng</button>
          </section>
          <section data-p="adjust" class="pe-pane">
            <button class="pe-magic" id="peAuto">✨ Tự động làm đẹp</button>
            <h5 class="pe-grp">Ánh sáng</h5>
            ${sld('bright','Độ sáng',-100,100)}${sld('contrast','Tương phản',-100,100)}${sld('hi','Vùng sáng',-100,100)}${sld('sh','Vùng tối',-100,100)}
            <h5 class="pe-grp">Màu sắc</h5>
            ${sld('sat','Độ đậm màu',-100,100)}${sld('vib','Màu sống động',-100,100)}${sld('warm','Ấm ↔ Lạnh',-100,100)}${sld('tint','Hồng ↔ Xanh lá',-100,100)}
            <h5 class="pe-grp">Hiệu ứng</h5>
            ${sld('fade','Mờ matte',0,100)}${sld('vig','Viền tối',0,100)}${sld('grain','Hạt film',0,100)}
            <div class="pe-row"><button class="pe-ghost" id="peAdjReset">↺ Về ban đầu</button></div>
            <button class="pe-primary" data-apply="1">✓ Áp dụng</button>
          </section>
          <section data-p="hd" class="pe-pane">
            <p class="pe-hint">Làm ảnh sắc nét, rõ chi tiết vải. Ảnh nhỏ/mờ thì chọn phóng to.</p>
            <button class="pe-magic" id="peAutoHD">💎 Tăng nét HD tự động</button>
            ${sld('sharp','Độ nét',0,100)}${sld('clarity','Chi tiết (clarity)',-50,100)}${sld('denoise','Khử nhiễu hạt',0,100)}
            <label class="pe-lbl">Phóng to ảnh <span id="peScaleInfo"></span></label>
            <div class="pe-chips" id="peScale"><button data-s="1" class="active">Giữ nguyên</button><button data-s="1.5">×1.5</button><button data-s="2">×2</button></div>
            <p class="pe-hint pe-small">Phóng to dùng nội suy chất lượng cao + làm nét, giúp ảnh nhỏ in/đăng đẹp hơn (không thêm chi tiết mới như AI).</p>
            <div class="pe-row"><button class="pe-ghost" id="peHdReset">↺ Về ban đầu</button></div>
            <button class="pe-primary" data-apply="1">✓ Áp dụng</button>
          </section>
          <section data-p="crop" class="pe-pane">
            <label class="pe-lbl">Tỉ lệ khung</label>
            <div class="pe-chips" id="peRatios"><button data-r="0" class="active">Tự do</button>${RATIOS.map(([n, v]) => `<button data-r="${v}">${n}</button>`).join('')}</div>
            <p class="pe-hint">Kéo khung hoặc 4 góc để chọn vùng giữ lại.</p>
            <button class="pe-primary" id="peCropApply">✂️ Cắt ảnh</button>
            <label class="pe-lbl" style="margin-top:18px">Nghiêng / chỉnh thẳng <span id="peAngleV">0°</span></label>
            <input type="range" id="peAngle" min="-30" max="30" step="0.5" value="0">
            <div class="pe-row"><button class="pe-ghost" id="peAngleApply">✓ Áp dụng góc</button></div>
            <label class="pe-lbl">Xoay &amp; lật</label>
            <div class="pe-row"><button class="pe-ghost" id="peRotL">⟲ Trái</button><button class="pe-ghost" id="peRotR">⟳ Phải</button><button class="pe-ghost" id="peFlipH">⇋ Ngang</button><button class="pe-ghost" id="peFlipV">⇅ Dọc</button></div>
          </section>
          <section data-p="erase" class="pe-pane">
            <p class="pe-hint">Tô kín vật muốn xoá (tô rộng hơn vật một chút), rồi bấm <b>Xoá vùng đã tô</b>. Vật to thì xoá từng phần cho đẹp.</p>
            <label class="pe-lbl">Cỡ cọ <span id="peBrushVal"></span></label>
            <input type="range" id="peBrush" min="5" max="200" value="40">
            <div class="pe-row"><button class="pe-ghost" id="peClearMask">Bỏ vùng tô</button></div>
            <button class="pe-primary" id="peErase">✨ Xoá vùng đã tô</button>
            <p class="pe-status" id="peEraseStatus"></p>
          </section>
          <section data-p="text" class="pe-pane">
            <p class="pe-hint">Bấm để thêm, rồi kéo trên ảnh để di chuyển.</p>
            <label class="pe-lbl">Nhãn nhanh</label>
            <div class="pe-chips" id="peBadges">${BADGES.map(([t, bg, fg], i) => `<button data-b="${i}" style="background:${bg};color:${fg};border-color:${bg}">${t}</button>`).join('')}</div>
            <label class="pe-lbl">Chữ tự gõ</label>
            <textarea id="peTxtIn" rows="2" placeholder="Nhập chữ…"></textarea>
            <div class="pe-row"><button class="pe-ghost" id="peTxtAdd">＋ Thêm chữ</button></div>
            <label class="pe-lbl">Sticker</label>
            <div class="pe-emojis" id="peEmojis">${EMOJIS.map(e => `<button>${e}</button>`).join('')}</div>
            <div id="peObjProps" hidden>
              <h5 class="pe-grp">Đang chọn</h5>
              <label class="pe-lbl">Phông chữ</label>
              <select id="peObjFont">${FONTS.map(([n, f]) => `<option value="${esc(f)}">${n}</option>`).join('')}</select>
              <label class="pe-lbl">Cỡ <span id="peObjSizeV"></span></label><input type="range" id="peObjSize" min="2" max="40" step="0.5">
              <label class="pe-lbl">Xoay <span id="peObjRotV"></span></label><input type="range" id="peObjRot" min="-180" max="180">
              <div class="pe-row pe-center"><input type="color" id="peObjColor"><label class="pe-chk"><input type="checkbox" id="peObjBold"> Đậm</label><label class="pe-chk"><input type="checkbox" id="peObjOutline"> Viền</label><label class="pe-chk"><input type="checkbox" id="peObjShadow"> Đổ bóng</label></div>
              <div class="pe-row"><button class="pe-ghost" id="peObjDup">⧉ Nhân đôi</button><button class="pe-ghost pe-danger" id="peObjDel">🗑 Xoá</button></div>
            </div>
            <button class="pe-primary" data-apply="1">✓ Áp dụng lên ảnh</button>
          </section>
          <section data-p="frame" class="pe-pane">
            <p class="pe-hint">Mở rộng khung ảnh theo tỉ lệ khác và chọn nền xung quanh (hay dùng cho ảnh sản phẩm 3:4).</p>
            <label class="pe-lbl">Tỉ lệ khung mới</label>
            <div class="pe-chips" id="peFrRatios">${RATIOS.map(([n, v], i) => `<button data-r="${v}" ${i === 0 ? 'class="active"' : ''}>${n}</button>`).join('')}</div>
            <label class="pe-lbl">Viền quanh ảnh <span id="peFrPadV">0%</span></label><input type="range" id="peFrPad" min="0" max="30" value="0">
            <label class="pe-lbl">Nền</label>
            <div class="pe-swatches" id="peFrFill"><button data-f="#FFFFFF" style="background:#fff" class="active"></button><button data-f="#F4F1EB" style="background:#F4F1EB"></button><button data-f="#111111" style="background:#111"></button><button data-f="#F3D9DC" style="background:#F3D9DC"></button><button data-f="#DCE6F2" style="background:#DCE6F2"></button><button data-f="blur" class="pe-sw-blur" title="Mờ theo ảnh">mờ</button><input type="color" id="peFrColor" value="#ffffff" title="Chọn màu"></div>
            <button class="pe-primary" id="peFrApply">✓ Áp dụng khung</button>
          </section>
          <section data-p="collage" class="pe-pane">
            <p class="pe-hint">Thêm nhiều ảnh, chọn bố cục. Bấm một ô rồi kéo để dịch ảnh trong ô.</p>
            <label class="pe-lbl">Bố cục</label>
            <div class="pe-layouts" id="peLayouts"></div>
            <label class="pe-lbl">Ảnh đã thêm</label>
            <div class="pe-tray" id="peTray"></div>
            <div class="pe-row"><button class="pe-ghost" id="peCollAdd">＋ Thêm ảnh</button><button class="pe-ghost" id="peCollCur">⬇ Lấy ảnh đang chỉnh</button><button class="pe-ghost" id="peCollSwap">⇄ Hoán đổi ô</button></div>
            <input type="file" id="peCollFile" accept="image/*" multiple hidden>
            <label class="pe-lbl">Tỉ lệ ảnh ghép</label>
            <div class="pe-chips" id="peCRatios">${RATIOS.slice(1).map(([n, v]) => `<button data-r="${v}" ${v === 0.75 ? 'class="active"' : ''}>${n}</button>`).join('')}</div>
            <label class="pe-lbl">Khoảng cách <span id="peCGapV"></span></label><input type="range" id="peCGap" min="0" max="10" step="0.5" value="1.5">
            <label class="pe-lbl">Lề ngoài <span id="peCPadV"></span></label><input type="range" id="peCPad" min="0" max="12" step="0.5" value="1.5">
            <label class="pe-lbl">Bo góc <span id="peCRadV"></span></label><input type="range" id="peCRad" min="0" max="10" step="0.5" value="0">
            <label class="pe-lbl">Thu phóng ô đang chọn <span id="peCZoomV"></span></label><input type="range" id="peCZoom" min="1" max="3" step="0.02" value="1">
            <label class="pe-lbl">Màu nền</label>
            <div class="pe-swatches" id="peCBg"><button data-f="#FFFFFF" style="background:#fff" class="active"></button><button data-f="#F4F1EB" style="background:#F4F1EB"></button><button data-f="#111111" style="background:#111"></button><button data-f="#F3D9DC" style="background:#F3D9DC"></button><button data-f="#DCE6F2" style="background:#DCE6F2"></button><button data-f="#E5E9DC" style="background:#E5E9DC"></button><input type="color" id="peCBgColor" value="#ffffff" title="Chọn màu"></div>
            <button class="pe-primary" id="peCollApply">✓ Dùng ảnh ghép này</button>
            <p class="pe-hint pe-small">Sau khi dùng, bạn vẫn tiếp tục chỉnh màu, thêm chữ… rồi mới lưu.</p>
          </section>
          <section data-p="ai" class="pe-pane">
            <p class="pe-hint">Gemini sửa cả ảnh theo lời bạn mô tả (đổi nền, xoá phông, làm đẹp…). Ảnh được gửi tới Google để xử lý. Chưa ưng thì bấm ↶ hoàn tác.</p>
            <label class="pe-lbl">Gợi ý nhanh</label>
            <div class="pe-chips" id="peAiChips">${AI_CHIPS.map(([n], i) => `<button data-i="${i}">${n}</button>`).join('')}</div>
            <label class="pe-lbl">Bạn muốn sửa gì? (tiếng Việt hoặc Anh)</label>
            <textarea id="peAiPrompt" rows="4" placeholder="VD: đổi nền thành quán cà phê ấm cúng, giữ nguyên người và váy"></textarea>
            <button class="pe-primary" id="peAiRun">🤖 Chạy AI (10–40 giây)</button>
            <p class="pe-status" id="peAiStatus"></p>
            <p class="pe-hint pe-small">AI có thể thay đổi nhẹ chi tiết vải/màu. Với ảnh bán hàng, hãy so sánh bằng nút <b>👁 Ảnh gốc</b> trước khi lưu.</p>
          </section>
        </aside>
        <div class="pe-stage" id="peStage">
          <div class="pe-wrap" id="peWrap">
            <canvas id="peView"></canvas>
            <canvas id="peMask" class="pe-mask"></canvas>
            <canvas id="peObj" class="pe-obj"></canvas>
            <canvas id="peColl" class="pe-coll"></canvas>
            <div class="pe-crop" id="peCrop" hidden><i data-h="nw"></i><i data-h="ne"></i><i data-h="sw"></i><i data-h="se"></i></div>
            <div class="pe-cursor" id="peCursor" hidden></div>
          </div>
          <div class="pe-busy" id="peBusy" hidden><div><span class="pe-spin"></span><b id="peBusyText">Đang xử lý…</b></div></div>
          <div class="pe-drophint" id="peDropHint" hidden>Thả ảnh vào đây để thêm vào ảnh ghép</div>
        </div>
      </div>
      <div class="pe-modal" id="peSaveModal" hidden>
        <div class="pe-modal-box">
          <h3>Lưu ảnh</h3>
          <div class="pe-cards" id="peSaveCards">
            <button data-o="web"><b>🚀 Nhẹ cho web</b><span>Cạnh dài tối đa 1600px · tải trang nhanh</span></button>
            <button data-o="hd" class="active"><b>💎 Độ nét cao (HD)</b><span>Cạnh dài 3000px · chất lượng 95% · khuyên dùng</span></button>
            <button data-o="max"><b>🏆 Gốc tối đa</b><span>Giữ nguyên kích thước · chất lượng 98%</span></button>
            <button data-o="png"><b>🖼 PNG không nén</b><span>Giữ nguyên · không mất chất lượng · file nặng</span></button>
          </div>
          <p class="pe-saveinfo" id="peSaveInfo"></p>
          <div class="pe-row pe-end"><button class="pe-ghost" id="peSaveBack">Quay lại</button><button class="pe-save" id="peSaveGo">✓ Lưu</button></div>
        </div>
      </div>`;
    document.body.appendChild(d);
    bindUI();
  }

  function bindUI(){
    $('peRail').onclick = e => { const b = e.target.closest('button'); if(b && S) setTool(b.dataset.t); };
    $('peUndo').onclick = undo; $('peRedo').onclick = redo;
    $('peCancel').onclick = () => { if(!S || S.hist.length <= 1 && !hasPending() || confirm('Bỏ các chỉnh sửa và đóng?')) close(); };
    $('peSave').onclick = openSave;
    $('peSaveBack').onclick = () => { $('peSaveModal').hidden = true; };
    $('peSaveGo').onclick = doSave;
    $('peSaveCards').onclick = e => { const b = e.target.closest('button'); if(!b) return; S.saveOpt = b.dataset.o; syncSaveUI(); };
    const cmp = $('peCompare');
    const showOrig = on => { if(!S) return; S.comparing = on; render(); };
    cmp.addEventListener('pointerdown', e => { e.preventDefault(); showOrig(true); });
    ['pointerup','pointerleave','pointercancel'].forEach(ev => cmp.addEventListener(ev, () => showOrig(false)));
    $('peZoomIn').onclick = () => setZoom(S.zoom * 1.25);
    $('peZoomOut').onclick = () => setZoom(S.zoom / 1.25);
    $('peZoomFit').onclick = () => setZoom(fitZoom());
    $('peStage').addEventListener('wheel', e => { if(!S || !(e.ctrlKey || e.metaKey)) return; e.preventDefault(); setZoom(S.zoom * (e.deltaY < 0 ? 1.1 : 0.9)); }, {passive:false});

    // bộ lọc, chỉnh màu, nét HD (dùng chung S.adj)
    $('peFilters').onclick = e => { const b = e.target.closest('button'); if(!b) return; S.filter = b.dataset.f; syncFilterUI(); schedule(); };
    $('peFilterAmt').oninput = () => { S.filterAmt = +$('peFilterAmt').value; $('peFilterAmtV').textContent = S.filterAmt; schedule(); };
    $('pePanel').querySelectorAll('input[data-adj]').forEach(inp => {
      inp.oninput = () => { S.adj[inp.dataset.adj] = +inp.value; $('peV_' + inp.dataset.adj).textContent = inp.value; schedule(); };
      inp.ondblclick = () => { inp.value = 0; inp.oninput(); };
    });
    // Chỉ nút "Áp dụng" ở tab Nét HD mới phóng to ảnh; các tab khác chỉ gộp chỉnh sửa
    $('pePanel').querySelectorAll('[data-apply]').forEach(b => b.onclick = () => applyAll(b.closest('[data-p]').dataset.p === 'hd' ? S.scale : 1));
    $('peAdjReset').onclick = $('peHdReset').onclick = () => { resetAdjust(); render(); };
    $('peAuto').onclick = autoEnhance;
    $('peAutoHD').onclick = autoHD;
    $('peScale').onclick = e => { const b = e.target.closest('button'); if(!b) return; S.scale = +b.dataset.s; syncScaleUI(); };

    // cắt & xoay
    $('peRatios').onclick = e => { const b = e.target.closest('button'); if(!b) return;
      $('peRatios').querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
      S.ratio = b.dataset.r === 'orig' ? S.cur.width / S.cur.height : +b.dataset.r; resetCrop(); };
    $('peCropApply').onclick = applyCrop;
    $('peAngle').oninput = () => { S.angle = +$('peAngle').value; $('peAngleV').textContent = S.angle + '°'; applyAngleCSS(); };
    $('peAngleApply').onclick = applyAngle;
    $('peRotL').onclick = () => rotate(-1); $('peRotR').onclick = () => rotate(1);
    $('peFlipH').onclick = () => flip(true); $('peFlipV').onclick = () => flip(false);

    // xoá vật thể
    $('peBrush').oninput = () => { $('peBrushVal').textContent = $('peBrush').value + 'px'; };
    $('peClearMask').onclick = clearMask; $('peErase').onclick = erase;

    // chữ & sticker
    $('peBadges').onclick = e => { const b = e.target.closest('button'); if(!b) return; const [t, bg, fg] = BADGES[+b.dataset.b]; addObj({txt:t, color:fg, bg, font:FONTS[1][1], bold:true, size:9}); };
    $('peTxtAdd').onclick = () => { const t = $('peTxtIn').value.trim(); if(!t){ toast('Gõ chữ vào ô trước nhé'); return; } addObj({txt:t}); $('peTxtIn').value = ''; };
    $('peEmojis').onclick = e => { const b = e.target.closest('button'); if(b) addObj({txt:b.textContent, size:14, font:'"Segoe UI Emoji","Apple Color Emoji",sans-serif', outline:false, shadow:true}); };
    const prop = (id, fn, ev) => $(id).addEventListener(ev || 'input', () => { const o = selObj(); if(!o) return; fn(o); drawObjs(); syncObjUI(); });
    prop('peObjFont', o => o.font = $('peObjFont').value);
    prop('peObjSize', o => o.size = +$('peObjSize').value);
    prop('peObjRot', o => o.rot = +$('peObjRot').value);
    prop('peObjColor', o => o.color = $('peObjColor').value);
    ['Bold','Outline','Shadow'].forEach(k => prop('peObj' + k, o => o[k.toLowerCase()] = $('peObj' + k).checked, 'change'));
    $('peObjDel').onclick = delObj;
    $('peObjDup').onclick = () => { const o = selObj(); if(!o) return; const n = {...o, id: ++S.objId, x: o.x + 30, y: o.y + 30}; S.objs.push(n); S.sel = n.id; drawObjs(); syncObjUI(); };

    // khung & nền
    $('peFrRatios').onclick = e => { const b = e.target.closest('button'); if(!b) return; $('peFrRatios').querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b)); S.frRatio = b.dataset.r === 'orig' ? 0 : +b.dataset.r; };
    $('peFrPad').oninput = () => { S.frPad = +$('peFrPad').value; $('peFrPadV').textContent = S.frPad + '%'; };
    const pickFill = (box, col, key) => { $(box).onclick = e => { const b = e.target.closest('button'); if(!b) return; $(box).querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b)); S[key] = b.dataset.f; if(key === 'collBg') collRedraw(); }; $(col).oninput = () => { $(box).querySelectorAll('button').forEach(x => x.classList.remove('active')); S[key] = $(col).value; if(key === 'collBg') collRedraw(); }; };
    pickFill('peFrFill', 'peFrColor', 'frFill'); pickFill('peCBg', 'peCBgColor', 'collBg');
    $('peFrApply').onclick = applyFrame;

    // ghép ảnh
    $('peLayouts').onclick = e => { const b = e.target.closest('button'); if(!b) return; setLayout(b.dataset.l); };
    $('peCRatios').onclick = e => { const b = e.target.closest('button'); if(!b) return; $('peCRatios').querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b)); S.coll.ratio = +b.dataset.r; collResize(); };
    [['peCGap','gap'], ['peCPad','pad'], ['peCRad','rad']].forEach(([id, k]) => $(id).oninput = () => { S.coll[k] = +$(id).value; $(id + 'V').textContent = $(id).value + '%'; collRedraw(); });
    $('peCZoom').oninput = () => { const c = S.coll.cells[S.coll.sel]; if(c){ c.zoom = +$('peCZoom').value; $('peCZoomV').textContent = c.zoom.toFixed(1) + '×'; collRedraw(); } };
    $('peCollAdd').onclick = () => { S.coll.pick = null; $('peCollFile').click(); };
    $('peCollFile').onchange = async e => { const fs = Array.from(e.target.files || []); e.target.value = ''; await collAddFiles(fs); };
    $('peCollCur').onclick = () => { if(S.blank && S.hist.length === 1){ toast('Chưa có ảnh đang chỉnh'); return; } flushPending(); collAddCanvas(clone(S.cur), 'Ảnh đang chỉnh'); };
    $('peCollSwap').onclick = () => { S.coll.swap = S.coll.swap === null ? S.coll.sel : null; $('peCollSwap').classList.toggle('active', S.coll.swap !== null); if(S.coll.swap !== null) toast('Bấm vào ô muốn đổi chỗ với ô đang chọn'); };
    $('peCollApply').onclick = applyColl;
    $('peAiChips').onclick = e => { const b = e.target.closest('button'); if(b) $('peAiPrompt').value = AI_CHIPS[+b.dataset.i][1]; };
    $('peAiRun').onclick = aiRun;
    $('peTray').onclick = e => { const x = e.target.closest('[data-x]'); if(x){ collRemove(+x.dataset.x); return; } const t = e.target.closest('[data-i]'); if(t) collAssign(+t.dataset.i); };

    // kéo chuột / ngón tay trên ảnh
    initMaskPainting(); initCropDrag(); initObjDrag(); initCollDrag();
    const st = $('peStage');
    st.addEventListener('dragover', e => { if(S && S.tool === 'collage'){ e.preventDefault(); $('peDropHint').hidden = false; } });
    st.addEventListener('dragleave', e => { if(e.target === st) $('peDropHint').hidden = true; });
    st.addEventListener('drop', async e => { if(!S || S.tool !== 'collage') return; e.preventDefault(); $('peDropHint').hidden = true; await collAddFiles(Array.from(e.dataTransfer.files || [])); });

    document.addEventListener('keydown', e => {
      if(!S || !$('peRoot').classList.contains('show')) return;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
      if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z'){ e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if(e.key === 'Escape'){ if(!$('peSaveModal').hidden) $('peSaveModal').hidden = true; else $('peCancel').click(); }
      else if((e.key === 'Delete' || e.key === 'Backspace') && S.tool === 'text' && !typing){ e.preventDefault(); delObj(); }
    });
    window.addEventListener('resize', () => { if(S && S.fit) setZoom(fitZoom()); });
  }

  /* ============================================================
     MỞ / ĐÓNG / TRẠNG THÁI
  ============================================================ */
  function loadImage(src){
    return new Promise((res, rej) => {
      const img = new Image(); img.crossOrigin = 'anonymous';
      img.onload = () => res(img); img.onerror = () => rej(new Error('Không mở được ảnh')); img.src = src;
    });
  }
  function imgToCanvas(img, max){
    const k = Math.min(1, max / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
    const c = mk((img.naturalWidth || img.width) * k, (img.naturalHeight || img.height) * k);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  function newState(c, onSave, blank){
    return {cur: c, hist: [c], pos: 0, onSave, tool: 'filter', zoom: 1, fit: true, ratio: 0, crop: null, comparing: false, blank: !!blank,
      adj: zeroP(), filter: 'none', filterAmt: 100, scale: 1, angle: 0, objs: [], sel: null, objId: 0,
      frRatio: 0, frPad: 0, frFill: '#FFFFFF', collBg: '#FFFFFF', saveOpt: 'hd', raf: 0, hasMask: false,
      coll: {imgs: [], layout: 'l2h', ratio: 0.75, gap: 1.5, pad: 1.5, rad: 0, cells: [], sel: 0, swap: null, pick: null}};
  }
  function showRoot(){ buildUI(); $('peRoot').classList.add('show'); document.body.style.overflow = 'hidden'; }

  async function open(src, onSave, opts){
    showRoot(); busy('Đang mở ảnh…');
    try{
      const img = await loadImage(src);
      S = newState(imgToCanvas(img, MAX_SIDE), onSave, false);
      initSession(opts && opts.tool || 'filter');
    }catch(e){ toast(e.message); close(); }
    finally{ busy(false); }
  }
  async function collage(srcs, onSave){
    showRoot(); busy('Đang mở ảnh…');
    try{
      const blank = mk(1080, 1440), g = blank.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1080, 1440);
      S = newState(blank, onSave, true);
      initSession('collage');
      for(const s of (srcs || [])){ try{ collAddCanvas(imgToCanvas(await loadImage(s), 2600), 'Ảnh'); }catch(e){} }
      collRedraw();
    }catch(e){ toast(e.message); close(); }
    finally{ busy(false); }
  }
  function initSession(tool){
    $('peBrushVal').textContent = $('peBrush').value + 'px';
    S.coll.cells = []; setLayout('l2h', true);
    buildFilterThumbs(); syncAll(); syncScaleUI();
    setTool(tool); setZoom(fitZoom()); syncHist();
    if(tool !== 'collage') warmModelLater();
  }
  function close(){ const r = $('peRoot'); if(r) r.classList.remove('show'); document.body.style.overflow = ''; S = null; }
  function busy(msg){ $('peBusy').hidden = !msg; if(msg) $('peBusyText').textContent = msg; }
  const hasPending = () => !!S && (hasEffect(effParams()) || S.objs.length > 0);

  /* ---------- lịch sử ---------- */
  function commit(c){
    S.hist = S.hist.slice(0, S.pos + 1); S.hist.push(c);
    if(S.hist.length > MAX_HISTORY) S.hist.splice(1, 1);   // luôn giữ ảnh gốc ở đầu để so sánh
    S.pos = S.hist.length - 1; S.cur = c; S.blank = false;
    clearMask(); resetAdjust(); S.objs = []; S.sel = null; S.angle = 0; $('peAngle').value = 0; $('peAngleV').textContent = '0°';
    afterChange();
  }
  function undo(){ if(!S || S.pos <= 0) return; S.pos--; S.cur = S.hist[S.pos]; clearMask(); resetAdjust(); S.objs = []; afterChange(); }
  function redo(){ if(!S || S.pos >= S.hist.length - 1) return; S.pos++; S.cur = S.hist[S.pos]; clearMask(); resetAdjust(); S.objs = []; afterChange(); }
  function afterChange(){ buildFilterThumbs(); setZoom(S.fit ? fitZoom() : S.zoom); if(S.tool === 'crop') resetCrop(); syncHist(); syncAll(); syncScaleUI(); }
  function syncHist(){ $('peUndo').disabled = S.pos <= 0; $('peRedo').disabled = S.pos >= S.hist.length - 1; }

  /* Gộp mọi chỉnh sửa đang xem trước (bộ lọc/màu/nét/chữ) vào ảnh thật */
  function flushPending(){
    if(!hasPending()) return false;
    const P = effParams(); let cv = S.cur;
    if(hasEffect(P)) cv = process(cv, P);
    if(S.objs.length){ if(cv === S.cur) cv = clone(cv); paintObjs(cv.getContext('2d'), 1, false); }
    commit(cv); return true;
  }
  function applyAll(scale){
    busy('Đang áp dụng…');
    setTimeout(() => {
      try{
        flushPending();
        if(scale > 1) upscale(scale);
        S.scale = 1; syncScaleUI(); toast('Đã áp dụng');
      }catch(e){ console.error(e); toast('Lỗi: ' + e.message); }
      busy(false);
    }, 30);
  }
  function upscale(k){
    const L = Math.max(S.cur.width, S.cur.height), kk = Math.min(k, MAX_SIDE / L);
    if(kk < 1.05){ toast('Ảnh đã đủ lớn (tối đa ' + MAX_SIDE + 'px)'); return; }
    const n = mk(S.cur.width * kk, S.cur.height * kk), g = n.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(S.cur, 0, 0, n.width, n.height);
    const P = zeroP(); P.sharp = 28; P.clarity = 8;
    commit(process(n, P));
  }

  /* ============================================================
     HIỂN THỊ, PHÓNG TO
  ============================================================ */
  let rafPending = false;
  function schedule(){ if(rafPending) return; rafPending = true; requestAnimationFrame(() => { rafPending = false; render(); }); }
  function geom(){
    if(S.tool === 'collage'){ const d = collDims(); return {w: d.W, h: d.H}; }
    return {w: S.cur.width, h: S.cur.height};
  }
  function fitZoom(){
    const st = $('peStage'), g = geom(), pad = 40;
    return Math.min((st.clientWidth - pad) / g.w, (st.clientHeight - pad) / g.h, 1) || 1;
  }
  function setZoom(z){
    if(!S) return;
    S.zoom = clamp(z, 0.05, 4); S.fit = Math.abs(S.zoom - fitZoom()) < 0.001;
    $('peZoomVal').textContent = Math.round(S.zoom * 100) + '%';
    sizeCanvases();
  }
  function sizeCanvases(){
    const g = geom(), cw = Math.round(g.w * S.zoom), ch = Math.round(g.h * S.zoom);
    const wrap = $('peWrap'); wrap.style.width = cw + 'px'; wrap.style.height = ch + 'px';
    const isColl = S.tool === 'collage';
    ['peView','peMask','peObj'].forEach(id => { const c = $(id); c.style.width = cw + 'px'; c.style.height = ch + 'px'; c.style.display = isColl ? 'none' : ''; });
    const m = $('peMask'); if(m.width !== S.cur.width || m.height !== S.cur.height){ m.width = S.cur.width; m.height = S.cur.height; S.hasMask = false; }
    m.style.display = (!isColl && S.tool === 'erase') ? '' : 'none';
    const o = $('peObj'); if(o.width !== cw || o.height !== ch){ o.width = cw; o.height = ch; }
    o.style.pointerEvents = S.tool === 'text' ? 'auto' : 'none';
    const cl = $('peColl'); cl.style.display = isColl ? '' : 'none';
    if(isColl){ cl.width = cw; cl.height = ch; cl.style.width = cw + 'px'; cl.style.height = ch + 'px'; }
    if(S.tool === 'crop' && S.crop) drawCrop();
    render();
  }
  function render(){
    if(!S) return;
    if(S.tool === 'collage'){ collRedraw(); return; }
    const v = $('peView'), g = v.getContext('2d');
    let out;
    if(S.comparing){ out = proxyOf(S.hist[0]); }
    else { const base = proxyOf(S.cur), P = effParams(); out = hasEffect(P) ? process(base, P) : base; }
    if(v.width !== out.width || v.height !== out.height){ v.width = out.width; v.height = out.height; }
    g.clearRect(0, 0, v.width, v.height); g.drawImage(out, 0, 0);
    v.style.objectFit = 'contain';
    $('peMask').style.visibility = S.comparing ? 'hidden' : '';
    drawObjs();
  }

  function setTool(t){
    if(!S) return;
    if(['crop','erase','frame','collage'].includes(t) && S.tool !== t && flushPending()) toast('Đã gộp chỉnh sửa vào ảnh');
    S.tool = t;
    document.querySelectorAll('#peRoot .pe-rail button').forEach(b => b.classList.toggle('active', b.dataset.t === t));
    document.querySelectorAll('#peRoot .pe-pane').forEach(p => p.classList.toggle('active', p.dataset.p === t));
    $('peCrop').hidden = t !== 'crop';
    $('peStage').classList.toggle('pe-brush', t === 'erase');
    $('peWrap').classList.toggle('pe-clip', t === 'crop');
    if(t === 'crop'){
      S.ratio = 0; document.querySelectorAll('#peRatios button').forEach((b, i) => b.classList.toggle('active', i === 0));
      resetCrop(); applyAngleCSS();
    } else { $('peView').style.transform = ''; }
    if(t === 'collage'){ collPrepare(); }
    if(t === 'erase'){ warmModelLater(); }
    $('pePanel').scrollTop = 0;
    setZoom(fitZoom());
    if(t === 'text') syncObjUI();
  }
  function syncAll(){ syncAdjUI(); syncFilterUI(); }
  function syncAdjUI(){
    $('pePanel').querySelectorAll('input[data-adj]').forEach(inp => { const v = S.adj[inp.dataset.adj] || 0; inp.value = v; $('peV_' + inp.dataset.adj).textContent = v; });
    $('peFilterAmt').value = S.filterAmt; $('peFilterAmtV').textContent = S.filterAmt;
  }
  function resetAdjust(){ if(!S) return; S.adj = zeroP(); S.filter = 'none'; S.filterAmt = 100; if($('peRoot')){ syncAdjUI(); syncFilterUI(); } }

  /* ---------- bộ lọc: ảnh xem trước ---------- */
  function buildFilterThumbs(){
    const box = $('peFilters'); if(!box || !S) return;
    const small = proxyOf(S.cur, 110), sc = mk(96, 96 * small.height / small.width), sg = sc.getContext('2d');
    sg.imageSmoothingQuality = 'high'; sg.drawImage(small, 0, 0, sc.width, sc.height);
    box.innerHTML = '';
    FILTERS.forEach(f => {
      const P = zeroP(); KEYS.forEach(k => P[k] = f.p[k] || 0); if(f.p.tone) P.tone = f.p.tone;
      const t = hasEffect(P) ? process(sc, P) : sc, cv = mk(sc.width, sc.height); cv.getContext('2d').drawImage(t, 0, 0);
      const b = document.createElement('button'); b.dataset.f = f.id; b.appendChild(cv);
      const s = document.createElement('span'); s.textContent = f.n; b.appendChild(s); box.appendChild(b);
    });
    syncFilterUI();
  }
  function syncFilterUI(){ document.querySelectorAll('#peFilters button').forEach(b => b.classList.toggle('active', b.dataset.f === S.filter)); }
  function syncScaleUI(){
    document.querySelectorAll('#peScale button').forEach(b => b.classList.toggle('active', +b.dataset.s === S.scale));
    const L = Math.max(S.cur.width, S.cur.height), k = Math.min(S.scale, MAX_SIDE / L);
    $('peScaleInfo').textContent = S.scale > 1 ? `→ ${Math.round(S.cur.width * k)}×${Math.round(S.cur.height * k)}px` : `${S.cur.width}×${S.cur.height}px`;
  }

  /* ---------- tự động làm đẹp / HD ---------- */
  function autoEnhance(){
    const p = proxyOf(S.cur, 96), g = p.getContext('2d'), d = g.getImageData(0, 0, p.width, p.height).data;
    let sum = 0, sum2 = 0, n = d.length / 4;
    for(let i = 0; i < d.length; i += 4){ const l = 0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2]; sum += l; sum2 += l * l; }
    const mean = sum / n, sd = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
    const a = zeroP();
    a.bright = Math.round(clamp((120 - mean) * 0.45, -18, 26));
    a.contrast = sd < 48 ? 16 : sd < 62 ? 9 : 4;
    a.sh = mean < 115 ? 20 : 8; a.hi = mean > 165 ? -14 : -4;
    a.vib = 20; a.sat = 4; a.sharp = 18; a.clarity = 10;
    S.adj = a; S.filter = 'none'; syncAll(); render(); toast('Đã tự làm đẹp — chỉnh thêm nếu muốn rồi bấm Áp dụng');
  }
  function autoHD(){
    S.adj.sharp = 45; S.adj.clarity = 22; S.adj.denoise = 12; S.adj.contrast = Math.max(S.adj.contrast || 0, 6); S.adj.vib = Math.max(S.adj.vib || 0, 10);
    const L = Math.max(S.cur.width, S.cur.height); S.scale = L < 2000 ? 2 : (L < 3000 ? 1.5 : 1);
    syncAll(); syncScaleUI(); render(); toast('Đã đặt nét HD' + (S.scale > 1 ? ' + phóng to ×' + S.scale : '') + ' — bấm Áp dụng');
  }

  /* ============================================================
     XOÁ VẬT THỂ (MI-GAN)
  ============================================================ */
  function canvasPt(canvas, e){
    const r = canvas.getBoundingClientRect();
    return {x: (e.clientX - r.left) / r.width * canvas.width, y: (e.clientY - r.top) / r.height * canvas.height, cx: e.clientX - r.left, cy: e.clientY - r.top};
  }
  function initMaskPainting(){
    const m = $('peMask'), cur = $('peCursor'); let drawing = false, last = null;
    const dot = (a, b) => {
      const g = m.getContext('2d'), size = +$('peBrush').value / S.zoom;
      g.strokeStyle = 'rgba(255,40,90,1)'; g.lineWidth = size; g.lineCap = g.lineJoin = 'round';
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); S.hasMask = true;
    };
    m.addEventListener('pointerdown', e => { if(!S || S.tool !== 'erase' || e.button > 0) return; e.preventDefault(); m.setPointerCapture(e.pointerId); drawing = true; last = canvasPt(m, e); dot(last, last); });
    m.addEventListener('pointermove', e => {
      if(!S || S.tool !== 'erase') return;
      const p = canvasPt(m, e), s = +$('peBrush').value; cur.hidden = false;
      Object.assign(cur.style, {width: s + 'px', height: s + 'px', left: p.cx + 'px', top: p.cy + 'px'});
      if(drawing){ e.preventDefault(); dot(last, p); last = p; }
    });
    const up = () => { drawing = false; };
    m.addEventListener('pointerup', up); m.addEventListener('pointercancel', up); m.addEventListener('pointerleave', () => { cur.hidden = true; });
  }
  function clearMask(){ const m = $('peMask'); if(!m) return; m.getContext('2d').clearRect(0, 0, m.width, m.height); if(S) S.hasMask = false; }

  function loadScript(src){ return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Không tải được thư viện AI')); document.head.appendChild(s); }); }
  function getSession(onProgress){
    if(session) return Promise.resolve(session);
    if(sessionLoading) return sessionLoading;
    sessionLoading = (async () => {
      if(!window.ort) await loadScript(ORT_URL);
      ort.env.wasm.wasmPaths = ORT_WASM; ort.env.wasm.numThreads = 1;
      const res = await fetch(MODEL_URL);
      if(!res.ok) throw new Error('Không tải được model xoá vật thể');
      const total = +res.headers.get('content-length') || 28079181;
      const reader = res.body.getReader(), chunks = []; let got = 0;
      for(;;){ const {done, value} = await reader.read(); if(done) break; chunks.push(value); got += value.length; onProgress && onProgress(got / total); }
      const buf = new Uint8Array(got); let o = 0; for(const c of chunks){ buf.set(c, o); o += c.length; }
      session = await ort.InferenceSession.create(buf, {executionProviders: ['wasm']});
      return session;
    })();
    sessionLoading.catch(() => { sessionLoading = null; });
    return sessionLoading;
  }
  let warmTimer = null;
  function warmModelLater(){ if(session || sessionLoading || warmTimer) return; warmTimer = setTimeout(() => { warmTimer = null; getSession().catch(() => {}); }, 1500); }

  async function erase(){
    if(!S.hasMask){ toast('Tô lên vật cần xoá trước nhé'); return; }
    const st = $('peEraseStatus'); st.textContent = '';
    busy('Đang tải AI xoá vật thể…');
    try{
      const sess = await getSession(p => busy('Đang tải AI xoá vật thể… ' + Math.round(p * 100) + '% (chỉ lần đầu)'));
      busy('AI đang xoá… (vài giây)');
      await new Promise(r => setTimeout(r, 30));
      const w = S.cur.width, h = S.cur.height, n = w * h;
      const px = S.cur.getContext('2d').getImageData(0, 0, w, h).data;
      const mk_ = $('peMask').getContext('2d').getImageData(0, 0, w, h).data;
      const img = new Uint8Array(3 * n), mask = new Uint8Array(n);
      for(let i = 0; i < n; i++){ img[i] = px[i*4]; img[n + i] = px[i*4+1]; img[2*n + i] = px[i*4+2]; mask[i] = mk_[i*4+3] > 20 ? 0 : 255; }
      const out = await sess.run({image: new ort.Tensor('uint8', img, [1, 3, h, w]), mask: new ort.Tensor('uint8', mask, [1, 1, h, w])});
      const r = out[sess.outputNames[0]].data;
      const c = mk(w, h), g = c.getContext('2d'), id = g.createImageData(w, h), d = id.data;
      for(let i = 0; i < n; i++){
        if(mask[i] === 0){ d[i*4] = r[i]; d[i*4+1] = r[n+i]; d[i*4+2] = r[2*n+i]; }
        else { d[i*4] = px[i*4]; d[i*4+1] = px[i*4+1]; d[i*4+2] = px[i*4+2]; }
        d[i*4+3] = 255;
      }
      g.putImageData(id, 0, 0); commit(c);
      st.textContent = 'Xong. Chưa ưng thì bấm ↶ hoàn tác hoặc tô xoá tiếp.';
    }catch(e){ console.error(e); toast('Xoá vật thể lỗi: ' + (e.message || e)); }
    finally{ busy(false); }
  }

  /* ============================================================
     CẮT, XOAY, NGHIÊNG
  ============================================================ */
  function resetCrop(){
    if(!S) return;
    const W = S.cur.width, H = S.cur.height; let w = W, h = H;
    if(S.ratio){ if(W / H > S.ratio) w = H * S.ratio; else h = W / S.ratio; }
    S.crop = {x: (W - w) / 2, y: (H - h) / 2, w, h}; drawCrop();
  }
  function drawCrop(){ const c = S.crop, z = S.zoom; Object.assign($('peCrop').style, {left: c.x*z + 'px', top: c.y*z + 'px', width: c.w*z + 'px', height: c.h*z + 'px'}); }
  function initCropDrag(){
    const el = $('peCrop'); let drag = null;
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); drag = {h: e.target.dataset.h || 'move', x: e.clientX, y: e.clientY, c: {...S.crop}}; });
    el.addEventListener('pointermove', e => {
      if(!drag) return; e.preventDefault();
      const dx = (e.clientX - drag.x) / S.zoom, dy = (e.clientY - drag.y) / S.zoom, W = S.cur.width, H = S.cur.height;
      let {x, y, w, h} = drag.c; const min = 20;
      if(drag.h === 'move'){ x = clamp(x + dx, 0, W - w); y = clamp(y + dy, 0, H - h); }
      else {
        const L = drag.h.includes('w'), T = drag.h.includes('n'); let x2 = x + w, y2 = y + h;
        if(L) x = clamp(x + dx, 0, x2 - min); else x2 = clamp(x2 + dx, x + min, W);
        if(T) y = clamp(y + dy, 0, y2 - min); else y2 = clamp(y2 + dy, y + min, H);
        w = x2 - x; h = y2 - y;
        if(S.ratio){
          h = w / S.ratio; if(T) y = y2 - h;
          if(y < 0){ y = 0; h = y2; w = h * S.ratio; if(L) x = x2 - w; }
          if(y + h > H){ h = H - y; w = h * S.ratio; if(L) x = x2 - w; }
        }
      }
      S.crop = {x, y, w, h}; drawCrop();
    });
    const up = () => { drag = null; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  function applyCrop(){
    const c = S.crop; if(!c) return;
    const x = Math.round(c.x), y = Math.round(c.y), w = Math.round(c.w), h = Math.round(c.h);
    if(w === S.cur.width && h === S.cur.height){ toast('Kéo khung nhỏ lại để chọn vùng cần giữ'); return; }
    const n = mk(w, h); n.getContext('2d').drawImage(S.cur, x, y, w, h, 0, 0, w, h); commit(n); resetCrop();
  }
  const coverScale = (w, h, deg) => { const a = Math.abs(deg) * Math.PI / 180; return Math.cos(a) + Math.sin(a) * Math.max(w / h, h / w); };
  function applyAngleCSS(){
    const v = $('peView');
    v.style.transform = S.angle ? `rotate(${S.angle}deg) scale(${coverScale(S.cur.width, S.cur.height, S.angle)})` : '';
  }
  function applyAngle(){
    if(!S.angle){ toast('Kéo thanh nghiêng trước nhé'); return; }
    const w = S.cur.width, h = S.cur.height, n = mk(w, h), g = n.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.translate(w / 2, h / 2); g.rotate(S.angle * Math.PI / 180);
    const s = coverScale(w, h, S.angle); g.scale(s, s); g.drawImage(S.cur, -w / 2, -h / 2); commit(n);
  }
  function rotate(dir){
    const c = S.cur, n = mk(c.height, c.width), g = n.getContext('2d');
    g.translate(n.width / 2, n.height / 2); g.rotate(dir * Math.PI / 2); g.drawImage(c, -c.width / 2, -c.height / 2); commit(n);
  }
  function flip(horizontal){
    const c = S.cur, n = mk(c.width, c.height), g = n.getContext('2d');
    if(horizontal){ g.translate(c.width, 0); g.scale(-1, 1); } else { g.translate(0, c.height); g.scale(1, -1); }
    g.drawImage(c, 0, 0); commit(n);
  }

  /* ============================================================
     KHUNG & NỀN
  ============================================================ */
  function applyFrame(){
    const w = S.cur.width, h = S.cur.height, p = S.frPad / 100;
    let W = w / (1 - 2 * p), H = h / (1 - 2 * p);
    if(S.frRatio){ if(W / H < S.frRatio) W = H * S.frRatio; else H = W / S.frRatio; }
    const k = Math.min(1, MAX_SIDE / Math.max(W, H)); W = Math.round(W * k); H = Math.round(H * k);
    if(W === w && H === h && S.frFill !== 'blur'){ toast('Chọn tỉ lệ khác hoặc tăng viền quanh ảnh'); return; }
    const n = mk(W, H), g = n.getContext('2d');
    if(S.frFill === 'blur'){
      const cs = Math.max(W / w, H / h), tiny = mk(Math.max(8, W / 28), Math.max(8, H / 28)), tg = tiny.getContext('2d');
      tg.imageSmoothingQuality = 'high'; tg.drawImage(S.cur, (tiny.width - w * cs / 28) / 2, (tiny.height - h * cs / 28) / 2, w * cs / 28, h * cs / 28);
      g.imageSmoothingQuality = 'high'; g.drawImage(tiny, 0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, 0, W, H);
    } else { g.fillStyle = S.frFill; g.fillRect(0, 0, W, H); }
    const fit = Math.min((W * (1 - 2 * p)) / w, (H * (1 - 2 * p)) / h), dw = w * fit, dh = h * fit;
    g.imageSmoothingQuality = 'high'; g.drawImage(S.cur, (W - dw) / 2, (H - dh) / 2, dw, dh);
    commit(n); setZoom(fitZoom());
  }

  /* ============================================================
     CHỮ & STICKER
  ============================================================ */
  const scratch = mk(2, 2).getContext('2d');
  const selObj = () => S && S.objs.find(o => o.id === S.sel);
  function addObj(p){
    const o = Object.assign({id: ++S.objId, txt:'Chữ', x: S.cur.width / 2, y: S.cur.height / 2, size: 8, rot: 0, color:'#ffffff', font: FONTS[0][1], bold: true, outline: true, shadow: false, bg: null}, p);
    S.objs.push(o); S.sel = o.id; drawObjs(); syncObjUI();
  }
  function delObj(){ if(!S || !S.sel) return; S.objs = S.objs.filter(o => o.id !== S.sel); S.sel = null; drawObjs(); syncObjUI(); }
  function objFont(o, k){ return `${o.bold ? '700 ' : ''}${Math.max(4, o.size / 100 * S.cur.width * k)}px ${o.font}`; }
  function objBox(o){
    scratch.font = objFont(o, 1);
    const lines = o.txt.split('\n'), px = o.size / 100 * S.cur.width, w = Math.max(...lines.map(l => scratch.measureText(l).width)), h = lines.length * px * 1.2;
    const pad = o.bg ? px * 0.35 : px * 0.1;
    return {w: w + pad * 2, h: h + pad * 2, px, lines, pad};
  }
  /* Vẽ mọi chữ/sticker vào ctx. k = tỉ lệ ảnh→canvas, ui = vẽ thêm khung chọn */
  function paintObjs(g, k, ui){
    S.objs.forEach(o => {
      const b = objBox(o); g.save(); g.translate(o.x * k, o.y * k); g.rotate(o.rot * Math.PI / 180);
      if(o.bg){ g.fillStyle = o.bg; const r = b.px * 0.2 * k; rrect(g, -b.w / 2 * k, -b.h / 2 * k, b.w * k, b.h * k, r); g.fill(); }
      g.font = objFont(o, k); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      b.lines.forEach((ln, i) => {
        const y = (i - (b.lines.length - 1) / 2) * b.px * 1.2 * k;
        if(o.shadow){ g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = b.px * 0.18 * k; g.shadowOffsetY = b.px * 0.05 * k; }
        if(o.outline && !o.bg){ g.lineWidth = b.px * 0.14 * k; g.strokeStyle = lum(o.color) > 150 ? 'rgba(0,0,0,.75)' : 'rgba(255,255,255,.85)'; g.strokeText(ln, 0, y); }
        g.fillStyle = o.color; g.fillText(ln, 0, y); g.shadowColor = 'transparent';
      });
      if(ui && o.id === S.sel){ g.strokeStyle = '#9A55FF'; g.lineWidth = 2; g.setLineDash([6, 4]); g.strokeRect(-b.w / 2 * k, -b.h / 2 * k, b.w * k, b.h * k); }
      g.restore();
    });
  }
  const lum = hex => { const n = parseInt(hex.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); };
  function rrect(g, x, y, w, h, r){ r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function drawObjs(){
    const c = $('peObj'), g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
    if(!S || S.comparing || !S.objs.length) return;
    paintObjs(g, c.width / S.cur.width, S.tool === 'text');
  }
  function syncObjUI(){
    const o = selObj(); $('peObjProps').hidden = !o; if(!o) return;
    $('peObjFont').value = o.font; $('peObjSize').value = o.size; $('peObjSizeV').textContent = o.size + '%';
    $('peObjRot').value = o.rot; $('peObjRotV').textContent = o.rot + '°'; $('peObjColor').value = o.color;
    $('peObjBold').checked = !!o.bold; $('peObjOutline').checked = !!o.outline; $('peObjShadow').checked = !!o.shadow;
  }
  function initObjDrag(){
    const c = $('peObj'); let drag = null;
    const hit = p => {
      for(let i = S.objs.length - 1; i >= 0; i--){
        const o = S.objs[i], b = objBox(o), a = -o.rot * Math.PI / 180, dx = p.x - o.x, dy = p.y - o.y;
        const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
        if(Math.abs(lx) <= b.w / 2 + 10 && Math.abs(ly) <= b.h / 2 + 10) return o;
      }
      return null;
    };
    c.addEventListener('pointerdown', e => {
      if(!S || S.tool !== 'text') return; e.preventDefault();
      const r = c.getBoundingClientRect(), p = {x: (e.clientX - r.left) / r.width * S.cur.width, y: (e.clientY - r.top) / r.height * S.cur.height};
      const o = hit(p); S.sel = o ? o.id : null;
      if(o){ c.setPointerCapture(e.pointerId); drag = {o, dx: p.x - o.x, dy: p.y - o.y}; }
      drawObjs(); syncObjUI();
    });
    c.addEventListener('pointermove', e => {
      if(!drag) return; e.preventDefault();
      const r = c.getBoundingClientRect();
      drag.o.x = (e.clientX - r.left) / r.width * S.cur.width - drag.dx; drag.o.y = (e.clientY - r.top) / r.height * S.cur.height - drag.dy; drawObjs();
    });
    const up = () => { drag = null; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    // nháy đúp vào chữ để sửa nội dung
    c.addEventListener('dblclick', e => {
      if(!S || S.tool !== 'text') return;
      const r = c.getBoundingClientRect(), p = {x: (e.clientX - r.left) / r.width * S.cur.width, y: (e.clientY - r.top) / r.height * S.cur.height};
      const o = hit(p); if(!o) return;
      const t = prompt('Sửa chữ', o.txt); if(t !== null && t.trim()){ o.txt = t; drawObjs(); }
    });
  }

  /* ============================================================
     GHÉP ẢNH
  ============================================================ */
  const grid = (c, r) => { const a = []; for(let y = 0; y < r; y++) for(let x = 0; x < c; x++) a.push([x / c, y / r, 1 / c, 1 / r]); return a; };
  const LAYOUTS = [
    {id:'l1', r:[[0,0,1,1]]},
    {id:'l2h', r:[[0,0,.5,1],[.5,0,.5,1]]},
    {id:'l2v', r:[[0,0,1,.5],[0,.5,1,.5]]},
    {id:'l3a', r:[[0,0,.6,1],[.6,0,.4,.5],[.6,.5,.4,.5]]},
    {id:'l3b', r:[[0,0,1,.6],[0,.6,.5,.4],[.5,.6,.5,.4]]},
    {id:'l3h', r:grid(3, 1)},
    {id:'l3v', r:grid(1, 3)},
    {id:'l4', r:grid(2, 2)},
    {id:'l4a', r:[[0,0,.6,1],[.6,0,.4,1/3],[.6,1/3,.4,1/3],[.6,2/3,.4,1/3]]},
    {id:'l4b', r:[[0,0,1,.55],[0,.55,1/3,.45],[1/3,.55,1/3,.45],[2/3,.55,1/3,.45]]},
    {id:'l5', r:[[0,0,.5,.5],[.5,0,.5,.5],[0,.5,1/3,.5],[1/3,.5,1/3,.5],[2/3,.5,1/3,.5]]},
    {id:'l6', r:grid(3, 2)},
    {id:'l6v', r:grid(2, 3)},
    {id:'l9', r:grid(3, 3)}
  ];
  function collDims(){ const r = S.coll.ratio || 0.75, B = 2400; return r >= 1 ? {W: B, H: Math.round(B / r)} : {W: Math.round(B * r), H: B}; }
  function collRects(W, H){
    const co = S.coll, lay = LAYOUTS.find(l => l.id === co.layout) || LAYOUTS[1], m = Math.min(W, H), pad = co.pad / 100 * m, gap = co.gap / 100 * m;
    return lay.r.map(([x, y, w, h]) => ({x: pad + x * (W - 2 * pad) + gap / 2, y: pad + y * (H - 2 * pad) + gap / 2, w: Math.max(4, w * (W - 2 * pad) - gap), h: Math.max(4, h * (H - 2 * pad) - gap)}));
  }
  function collGeom(cell, rc){
    const im = S.coll.imgs[cell.img]; if(!im) return null;
    const iw = im.canvas.width, ih = im.canvas.height, s = Math.max(rc.w / iw, rc.h / ih) * (cell.zoom || 1);
    return {iw, ih, s, maxX: Math.max(0, (iw * s - rc.w) / 2), maxY: Math.max(0, (ih * s - rc.h) / 2)};
  }
  /* Vẽ ảnh ghép lên g với kích thước W×H; ui = vẽ ô trống và khung chọn */
  function paintColl(g, W, H, ui){
    const co = S.coll; g.fillStyle = S.collBg; g.fillRect(0, 0, W, H);
    const rects = collRects(W, H), rad = co.rad / 100 * Math.min(W, H);
    rects.forEach((rc, i) => {
      const cell = co.cells[i]; if(!cell) return;
      const gm = collGeom(cell, rc);
      g.save(); rrect(g, rc.x, rc.y, rc.w, rc.h, rad); g.clip();
      if(gm){
        const dw = gm.iw * gm.s, dh = gm.ih * gm.s, cx = rc.x + rc.w / 2 + (cell.ox || 0) * gm.maxX, cy = rc.y + rc.h / 2 + (cell.oy || 0) * gm.maxY;
        g.imageSmoothingQuality = 'high'; g.drawImage(S.coll.imgs[cell.img].canvas, cx - dw / 2, cy - dh / 2, dw, dh);
      } else if(ui){
        g.fillStyle = 'rgba(154,85,255,.10)'; g.fillRect(rc.x, rc.y, rc.w, rc.h);
        g.fillStyle = 'rgba(154,85,255,.85)'; g.font = `600 ${Math.min(rc.w, rc.h) * 0.22}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+', rc.x + rc.w / 2, rc.y + rc.h / 2);
      }
      g.restore();
    });
    if(ui){
      rects.forEach((rc, i) => {
        const on = i === co.sel, sw = co.swap !== null && i === co.swap;
        if(!on && !sw) return;
        g.save(); g.strokeStyle = sw ? '#FF8A00' : '#9A55FF'; g.lineWidth = Math.max(4, W * 0.004); rrect(g, rc.x, rc.y, rc.w, rc.h, rad); g.stroke(); g.restore();
      });
    }
  }
  function collRedraw(){
    if(!S || S.tool !== 'collage') return;
    const c = $('peColl'), d = collDims(), g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
    g.setTransform(c.width / d.W, 0, 0, c.height / d.H, 0, 0);
    paintColl(g, d.W, d.H, true); g.setTransform(1, 0, 0, 1, 0, 0);
    const cell = S.coll.cells[S.coll.sel], z = $('peCZoom');
    z.disabled = !cell || cell.img < 0; if(cell){ z.value = cell.zoom || 1; $('peCZoomV').textContent = (cell.zoom || 1).toFixed(1) + '×'; }
    ['peCGap','peCPad','peCRad'].forEach((id, i) => { $(id + 'V').textContent = S.coll[['gap','pad','rad'][i]] + '%'; });
  }
  function collResize(){ setZoom(fitZoom()); }
  function collPrepare(){
    // lần đầu vào tab mà đang có ảnh thật: đưa ảnh đang chỉnh vào làm ảnh đầu tiên
    if(!S.coll.imgs.length && !(S.blank && S.hist.length === 1)){ collAddCanvas(clone(S.cur), 'Ảnh đang chỉnh'); }
    drawLayouts(); drawTray();
  }
  function drawLayouts(){
    $('peLayouts').innerHTML = LAYOUTS.map(l => `<button data-l="${l.id}" class="${l.id === S.coll.layout ? 'active' : ''}" title="${l.r.length} ảnh"><svg viewBox="0 0 40 52">${l.r.map(([x, y, w, h]) => `<rect x="${x * 36 + 2.5}" y="${y * 48 + 2.5}" width="${Math.max(2, w * 36 - 2)}" height="${Math.max(2, h * 48 - 2)}" rx="2"/>`).join('')}</svg><em>${l.r.length}</em></button>`).join('');
  }
  function setLayout(id, silent){
    const co = S.coll, lay = LAYOUTS.find(l => l.id === id) || LAYOUTS[1], prev = co.cells; co.layout = lay.id;
    const used = new Set(prev.filter(c => c && c.img >= 0).map(c => c.img)), cells = [];
    for(let i = 0; i < lay.r.length; i++){
      if(prev[i]) cells.push(prev[i]);
      else { let im = -1; for(let j = 0; j < co.imgs.length; j++) if(!used.has(j)){ im = j; used.add(j); break; } cells.push({img: im, zoom: 1, ox: 0, oy: 0}); }
    }
    co.cells = cells; co.sel = Math.min(co.sel, cells.length - 1);
    if(!silent){ drawLayouts(); collRedraw(); }
  }
  function collAddCanvas(canvas, name){
    const th = mk(120, 120 * canvas.height / canvas.width), g = th.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, th.width, th.height);
    const co = S.coll; co.imgs.push({canvas, name, thumb: th.toDataURL('image/jpeg', 0.7)});
    const idx = co.imgs.length - 1;
    if(co.pick !== null && co.cells[co.pick]){ co.cells[co.pick].img = idx; co.cells[co.pick].ox = co.cells[co.pick].oy = 0; co.cells[co.pick].zoom = 1; co.pick = null; }
    else { const empty = co.cells.findIndex(c => c.img < 0); if(empty >= 0){ co.cells[empty].img = idx; co.sel = empty; } else if(co.imgs.length > co.cells.length && S.tool === 'collage' && co.imgs.length <= 9){ autoLayout(); } }
    drawTray(); collRedraw();
  }
  function autoLayout(){
    const n = S.coll.imgs.length, pref = {2:'l2h', 3:'l3a', 4:'l4', 5:'l5', 6:'l6', 7:'l9', 8:'l9', 9:'l9'}[n]; if(pref) setLayout(pref); drawLayouts();
  }
  async function collAddFiles(files){
    files = files.filter(f => f.type.indexOf('image/') === 0); if(!files.length) return;
    busy('Đang thêm ảnh…');
    try{
      for(const f of files){
        const url = URL.createObjectURL(f);
        try{ collAddCanvas(imgToCanvas(await loadImage(url), 2600), f.name.replace(/\.[^.]+$/, '')); } finally { URL.revokeObjectURL(url); }
      }
    }catch(e){ toast(e.message); }
    busy(false);
  }
  function drawTray(){
    const co = S.coll, used = new Set(co.cells.map(c => c.img));
    $('peTray').innerHTML = co.imgs.length ? co.imgs.map((im, i) => `<div class="pe-tray-i ${used.has(i) ? 'used' : ''}" data-i="${i}" title="${esc(im.name)} — bấm để đưa vào ô đang chọn"><img src="${im.thumb}" alt=""><button data-x="${i}" title="Bỏ ảnh">✕</button></div>`).join('') : '<p class="pe-hint pe-small">Chưa có ảnh. Bấm “＋ Thêm ảnh”, hoặc kéo ảnh vào khung giữa.</p>';
  }
  function collAssign(i){
    const co = S.coll, cell = co.cells[co.sel]; if(!cell) return;
    const other = co.cells.findIndex((c, k) => k !== co.sel && c.img === i);
    if(other >= 0) co.cells[other].img = cell.img;      // ảnh đang ở ô khác → hai ô đổi chỗ cho nhau
    cell.img = i; cell.ox = cell.oy = 0; cell.zoom = 1; drawTray(); collRedraw();
  }
  function collRemove(i){
    const co = S.coll; co.imgs.splice(i, 1);
    co.cells.forEach(c => { if(c.img === i) c.img = -1; else if(c.img > i) c.img--; });
    drawTray(); collRedraw();
  }
  function initCollDrag(){
    const c = $('peColl'); let d = null;
    const toImg = e => { const r = c.getBoundingClientRect(), dm = collDims(); return {x: (e.clientX - r.left) / r.width * dm.W, y: (e.clientY - r.top) / r.height * dm.H}; };
    c.addEventListener('pointerdown', e => {
      if(!S || S.tool !== 'collage') return; e.preventDefault();
      const p = toImg(e), dm = collDims(), rects = collRects(dm.W, dm.H), i = rects.findIndex(rc => p.x >= rc.x && p.x <= rc.x + rc.w && p.y >= rc.y && p.y <= rc.y + rc.h);
      if(i < 0) return;
      const co = S.coll;
      if(co.swap !== null){
        if(i !== co.swap){ const t = co.cells[i]; co.cells[i] = co.cells[co.swap]; co.cells[co.swap] = t; }
        co.swap = null; $('peCollSwap').classList.remove('active'); co.sel = i; drawTray(); collRedraw(); return;
      }
      co.sel = i; c.setPointerCapture(e.pointerId);
      const cell = co.cells[i], gm = collGeom(cell, rects[i]);
      d = {i, sx: p.x, sy: p.y, ox: cell.ox || 0, oy: cell.oy || 0, gm, moved: false};
      collRedraw();
    });
    c.addEventListener('pointermove', e => {
      if(!d) return; e.preventDefault();
      const p = toImg(e), dx = p.x - d.sx, dy = p.y - d.sy; if(Math.abs(dx) + Math.abs(dy) > 6) d.moved = true;
      const cell = S.coll.cells[d.i]; if(!d.gm) return;
      if(d.gm.maxX > 0) cell.ox = clamp(d.ox + dx / d.gm.maxX, -1, 1);
      if(d.gm.maxY > 0) cell.oy = clamp(d.oy + dy / d.gm.maxY, -1, 1);
      collRedraw();
    });
    const up = () => {
      if(d && !d.moved && S.coll.cells[d.i].img < 0){ S.coll.pick = d.i; $('peCollFile').click(); }   // chạm vào ô trống → chọn ảnh cho ô đó
      d = null; drawTray();
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', () => { d = null; });
  }
  function applyColl(){
    const co = S.coll; if(!co.cells.some(c => c.img >= 0)){ toast('Thêm ít nhất 1 ảnh vào ô trước nhé'); return; }
    busy('Đang ghép ảnh…');
    setTimeout(() => {
      try{
        const d = collDims(), cv = mk(d.W, d.H); paintColl(cv.getContext('2d'), d.W, d.H, false);
        commit(cv); setTool('filter'); setZoom(fitZoom()); toast('Đã ghép ảnh — bạn có thể chỉnh màu, thêm chữ rồi bấm Lưu ảnh');
      }catch(e){ console.error(e); toast('Ghép ảnh lỗi: ' + e.message); }
      busy(false);
    }, 30);
  }

  /* ============================================================
     SỬA BẰNG AI (Gemini, qua /api/image-edit)
  ============================================================ */
  async function aiRun(){
    const prompt = $('peAiPrompt').value.trim();
    if(!prompt){ toast('Chọn gợi ý hoặc ghi muốn sửa gì trước nhé'); return; }
    flushPending();
    const st = $('peAiStatus'); st.textContent = '';
    busy('AI đang sửa ảnh… (10–40 giây)');
    try{
      const k = Math.min(1, 2048 / Math.max(S.cur.width, S.cur.height)), c = mk(S.cur.width * k, S.cur.height * k), g = c.getContext('2d');
      g.imageSmoothingQuality = 'high'; g.drawImage(S.cur, 0, 0, c.width, c.height);
      const r = await fetch('/api/image-edit', {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({image: c.toDataURL('image/jpeg', 0.9), prompt, aspect: nearestRatio(S.cur.width, S.cur.height)})});
      const j = await r.json().catch(() => ({}));
      if(!r.ok) throw new Error(j.error || ('Lỗi ' + r.status));
      const out = imgToCanvas(await loadImage(j.image), MAX_SIDE);
      commit(out); setZoom(fitZoom());
      st.textContent = 'Xong. Bấm giữ “👁 Ảnh gốc” để so sánh, chưa ưng thì ↶ hoàn tác.';
    }catch(e){ console.error(e); st.textContent = 'Chưa sửa được: ' + e.message; st.style.color = '#ff8a98'; setTimeout(() => { st.style.color = ''; }, 100); toast('Sửa bằng AI: ' + e.message); }
    finally{ busy(false); }
  }

  /* ============================================================
     LƯU ẢNH
  ============================================================ */
  const SAVE_OPTS = {
    web: {long: 1600, up: false, type: 'image/jpeg', q: 0.88, ext: 'jpg'},
    hd:  {long: 3000, up: true,  type: 'image/jpeg', q: 0.95, ext: 'jpg'},
    max: {long: 0,    up: false, type: 'image/jpeg', q: 0.98, ext: 'jpg'},
    png: {long: 0,    up: false, type: 'image/png',  q: 1,    ext: 'png'}
  };
  function saveDims(o){
    const w = S.cur.width, h = S.cur.height, L = Math.max(w, h); let k = 1;
    if(o.long){ k = o.long / L; if(k > 1) k = o.up ? Math.min(k, 2.5) : 1; }   // nhỏ hơn mức chọn: chỉ gói HD mới phóng to (tối đa ×2.5)
    return {k, W: Math.round(w * k), H: Math.round(h * k)};
  }
  function syncSaveUI(){
    document.querySelectorAll('#peSaveCards button').forEach(b => b.classList.toggle('active', b.dataset.o === S.saveOpt));
    const o = SAVE_OPTS[S.saveOpt], d = saveDims(o);
    $('peSaveInfo').textContent = `Kết quả: ${d.W} × ${d.H}px · ${o.ext.toUpperCase()}${d.k > 1.05 ? ' · được phóng to ×' + d.k.toFixed(1) + ' và làm nét' : ''}`;
  }
  function openSave(){
    if(!S) return;
    if(S.blank && S.hist.length === 1){ toast('Hãy ghép ảnh (tab Ghép ảnh) hoặc mở một ảnh trước nhé'); return; }
    flushPending(); syncSaveUI(); $('peSaveModal').hidden = false;
  }
  function doSave(){
    const o = SAVE_OPTS[S.saveOpt], d = saveDims(o), cb = S.onSave; busy('Đang lưu…'); $('peSaveModal').hidden = true;
    setTimeout(() => {
      try{
        let out = S.cur;
        if(Math.abs(d.k - 1) > 0.02){
          out = mk(d.W, d.H); const g = out.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(S.cur, 0, 0, d.W, d.H);
          if(d.k > 1.05){ const P = zeroP(); P.sharp = 26; P.clarity = 8; out = process(out, P); }
        }
        out.toBlob(blob => {
          if(!blob){ busy(false); toast('Không lưu được ảnh'); return; }
          const file = new File([blob], 'anh-' + Date.now() + '.' + o.ext, {type: o.type});
          const fr = new FileReader();
          fr.onload = () => { busy(false); close(); cb && cb(file, fr.result); };
          fr.readAsDataURL(blob);
        }, o.type, o.q);
      }catch(e){ busy(false); console.error(e); toast('Lưu lỗi: ' + e.message); }
    }, 30);
  }

  window.PhotoEditor = {open, collage};
})();
