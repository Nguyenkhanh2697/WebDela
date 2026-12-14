/* ============================================================
   GET   /api/orders   -> Danh sách đơn hàng (Admin)
   POST  /api/orders   -> Khách đặt hàng gửi đơn lên (Public)
   PATCH /api/orders   -> Đổi trạng thái / thêm ghi chú cho 1 hay nhiều đơn (Admin)
============================================================ */
import { requireAdmin, json } from '../_lib/auth.js';
import { cleanText, rateLimit, tooMany, clientIP, isSameOrigin } from '../_lib/guard.js';

/* Webhook Google Sheet: đặt secret GOOGLE_SHEET_WEBHOOK_URL trong Cloudflare Pages (nên làm) rồi XOÁ
   dòng URL cũ bên dưới — URL nằm trong code công khai nên ai biết cũng ghi được dòng giả vào Sheet. */
const LEGACY_SHEET_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbz6v1R-_mJJgf-05QlREdFsDKCsF9f678EP10N25awgXghw-zIMtCmFzJQRCtCGc3-u/exec';


/* ============ THÔNG BÁO ĐƠN MỚI QUA TELEGRAM ============
   Cần 2 secret trên Cloudflare Pages (chưa đặt thì bỏ qua, web vẫn chạy bình thường):
     TELEGRAM_BOT_TOKEN — token bot lấy từ @BotFather
     TELEGRAM_CHAT_ID   — id nhóm/người nhận (nhiều nơi thì cách nhau bởi dấu phẩy)
   Gửi trong nền (waitUntil) nên khách bấm đặt hàng không phải chờ thêm. */
function tgEscape(s){ return String(s==null?'':s).replace(/[&<>]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }
const COLOR_NAMES = {den:'Đen',trang:'Trắng',be:'Be',nau:'Nâu',xanh:'Xanh rêu',do:'Đỏ đô',xanhbien:'Xanh biển',xanhcay:'Xanh cây',xam:'Xám',dotuoi:'Đỏ',hong:'Hồng',vang:'Vàng',tim:'Tím',cam:'Cam'};
function vnd(n){ return (Number(n)||0).toLocaleString('vi-VN') + 'đ'; }
async function notifyTelegram(env, o){
  const token = env.TELEGRAM_BOT_TOKEN, chats = String(env.TELEGRAM_CHAT_ID||'').split(',').map(s=>s.trim()).filter(Boolean);
  if(!token || !chats.length) return;
  const items = (o.items||[]).map(i=>`• ${tgEscape(i.name||i.pid)} — ${tgEscape(COLOR_NAMES[i.color]||i.color||'')}/${tgEscape(i.size||'')} ×${i.qty||1}`).join('\n') || '• (không có sản phẩm)';
  const src = o.utmSource ? `${o.utmSource}${o.utmContent?' / '+o.utmContent:''}` : (o.fbclid ? 'Facebook' : (o.gclid ? 'Google' : 'Trực tiếp'));
  const time = new Date(o.createdAt).toLocaleString('vi-VN', {timeZone:'Asia/Ho_Chi_Minh', hour:'2-digit', minute:'2-digit', day:'2-digit', month:'2-digit'});
  const text =
`🛍 <b>ĐƠN MỚI ${tgEscape(o.orderNo)}</b> — ${time}

👤 <b>${tgEscape(o.name)}</b>
📞 <code>${tgEscape(o.phone)}</code>
📍 ${tgEscape(o.address)}${o.note ? `\n📝 ${tgEscape(o.note)}` : ''}

${items}

💰 Tạm tính: <b>${vnd(o.subtotal)}</b>${o.discount ? `\n🎁 Ưu đãi giảm: -${vnd(o.discount)}` : ''}${o.shippingFee != null ? `\n🚚 Phí ship: ${+o.shippingFee ? vnd(o.shippingFee) : 'Miễn phí'}` : ''}${o.total != null ? `\n💵 <b>Khách trả: ${vnd(o.total)}</b>` : ''}
📣 Nguồn: ${tgEscape(src)}

👉 Gọi khách xác nhận sớm nhé!`;
  await Promise.all(chats.map(chat_id => fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({chat_id, text, parse_mode:'HTML', disable_web_page_preview:true,
      reply_markup:{inline_keyboard:[[{text:'📋 Mở trang đơn hàng', url:'https://delastudio.com.vn/admin.html'}]]}})
  }).catch(e=>console.error('Telegram lỗi:', e))));
}

export async function onRequestGet({request, env}){
  const authFail = await requireAdmin(request, env, 'sales');
  if(authFail) return authFail;

  const {results} = await env.DB.prepare('SELECT * FROM orders ORDER BY createdAt DESC').all();
  return json(results.map(r=>({
    id: r.id, orderNo: r.orderNo, name: r.name, phone: r.phone, address: r.address, note: r.note,
    items: JSON.parse(r.items || '[]'), subtotal: r.subtotal, lang: r.lang, createdAt: r.createdAt,
    utmSource: r.utmSource || '', utmMedium: r.utmMedium || '', utmCampaign: r.utmCampaign || '',
    utmContent: r.utmContent || '', utmTerm: r.utmTerm || '', fbclid: r.fbclid || '', gclid: r.gclid || '',
    landingPage: r.landingPage || '',
    // Trạng thái xử lý — chưa chạy migration-add-order-status.sql thì mọi đơn hiện "Chờ gọi"
    status: r.status || 'new', staffNote: r.staffNote || '', statusAt: r.statusAt || '',
    callCount: r.callCount || 0, history: safeJSON(r.history)
  })));
}

function safeJSON(s){ try{ const v = JSON.parse(s || '[]'); return Array.isArray(v) ? v : []; }catch(e){ return []; } }
const ORDER_STATUSES = ['new','noanswer','confirmed','shipping','done','returned','cancelled'];

/* Body: {ids:[...], status?:'confirmed', note?:'...'}
   - Đổi sang 'noanswer' (kể cả khi đang là noanswer) = thêm 1 lần gọi không nghe máy
   - Chỉ có note = thêm ghi chú vào lịch sử, giữ nguyên trạng thái */
export async function onRequestPatch({request, env}){
  const authFail = await requireAdmin(request, env, 'sales');
  if(authFail) return authFail;
  let body;
  try{ body = await request.json(); }catch(e){ return json({error:'invalid_body'}, {status:400}); }
  if(!body || typeof body !== 'object') return json({error:'invalid_body'}, {status:400});
  const ids = (Array.isArray(body.ids) ? body.ids : []).map(String).filter(Boolean).slice(0, 90); // D1 giới hạn ~100 tham số mỗi câu lệnh
  const status = body.status ? String(body.status) : '';
  const note = String(body.note || '').trim().slice(0, 1000);
  if(!ids.length || (!status && !note)) return json({error:'Thiếu thông tin'}, {status:400});
  if(status && !ORDER_STATUSES.includes(status)) return json({error:'Trạng thái không hợp lệ'}, {status:400});

  try{
    const {results} = await env.DB.prepare(
      `SELECT id, status, callCount, history FROM orders WHERE id IN (${ids.map(()=>'?').join(',')})`
    ).bind(...ids).all();
    const now = new Date().toISOString();
    const updated = [];
    const stmts = results.map(r=>{
      const from = r.status || 'new';
      const to = status || from;
      const move = !!status && (to !== from || to === 'noanswer');
      if(!move && !note) return null;
      const calls = (r.callCount || 0) + (move && to === 'noanswer' ? 1 : 0);
      const history = safeJSON(r.history);
      history.push({s: move ? to : null, from, note: note || '', at: now});
      updated.push({id: r.id, status: to, callCount: calls, statusAt: move ? now : undefined, staffNote: note || undefined, history: history.slice(-50)});
      return env.DB.prepare(
        `UPDATE orders SET status=?, callCount=?, history=?, statusAt=CASE WHEN ? THEN ? ELSE statusAt END,
         staffNote=CASE WHEN ?<>'' THEN ? ELSE staffNote END WHERE id=?`
      ).bind(to, calls, JSON.stringify(history.slice(-50)), move ? 1 : 0, now, note, note, r.id);
    }).filter(Boolean);
    if(stmts.length) await env.DB.batch(stmts);
    return json({ok:true, updated});
  }catch(err){
    if(/no such column/i.test(String(err && err.message)))
      return json({error:'Database chưa có cột trạng thái — cần chạy migration-add-order-status.sql'}, {status:503});
    throw err;
  }
}

/* Cài đặt phí ship / ưu đãi do admin chỉnh (site_content, khoá set.*) — mặc định giống js/config.js */
async function loadPricingSettings(env){
  const s = {shipFee:30000, freeShipQty:3, discountPct:5, discountQty:3};
  try{
    const {results} = await env.DB.prepare("SELECT key, value FROM site_content WHERE key LIKE 'set.%'").all();
    const m = {}; for(const r of results) m[r.key] = r.value;
    const num = k => { const v = m['set.'+k]; return v !== undefined && v !== '' && !isNaN(+v) ? +v : null; };
    if(num('ship_fee') !== null) s.shipFee = num('ship_fee');
    if(num('free_ship_qty') !== null) s.freeShipQty = num('free_ship_qty');
    if(num('discount_pct') !== null) s.discountPct = num('discount_pct');
    if(num('discount_qty') !== null) s.discountQty = num('discount_qty');
  }catch(e){}
  return s;
}

/* Kiểm tra + làm sạch đơn khách gửi lên. Trả {error} hoặc {order}.
   Giá tiền KHÔNG lấy từ trình duyệt: tính lại từ bảng products + cài đặt ưu đãi hiện hành. */
async function buildCleanOrder(env, b){
  if(!b || typeof b !== 'object' || Array.isArray(b)) return {error:'invalid_body'};

  const name = cleanText(b.name, 100);
  const phone = cleanText(b.phone, 20).replace(/[\s.-]/g, '');
  const address = cleanText(b.address, 300);
  const note = cleanText(b.note, 500);
  if(name.length < 2) return {error:'Vui lòng nhập họ tên.'};
  if(!/^(0\d{9}|\+84\d{9})$/.test(phone)) return {error:'Số điện thoại không hợp lệ.'};
  if(address.length < 5) return {error:'Vui lòng nhập địa chỉ đầy đủ hơn.'};

  const rawItems = Array.isArray(b.items) ? b.items : [];
  if(!rawItems.length || rawItems.length > 30) return {error:'Giỏ hàng không hợp lệ.'};

  const looked = await env.DB.batch(rawItems.map(it => env.DB.prepare(
    'SELECT id, code, name, price FROM products WHERE (UPPER(code) = UPPER(?1) OR id = ?1) LIMIT 1'
  ).bind(cleanText(it && it.pid, 64))));

  const items = [];
  let qtyTotal = 0, subtotal = 0;
  for(let i = 0; i < rawItems.length; i++){
    const it = rawItems[i] || {};
    const row = looked[i] && looked[i].results && looked[i].results[0];
    if(!row) return {error:'Có sản phẩm trong giỏ không còn bán, vui lòng tải lại trang.'};
    const qty = Math.floor(Number(it.qty));
    if(!(qty >= 1 && qty <= 99)) return {error:'Số lượng không hợp lệ.'};
    qtyTotal += qty;
    subtotal += (Number(row.price) || 0) * qty;
    items.push({
      pid: row.code || row.id,
      name: cleanText(row.name, 200),
      color: cleanText(it.color, 40),
      size: cleanText(it.size, 20),
      qty,
      price: Number(row.price) || 0
    });
  }

  const cfg = await loadPricingSettings(env);
  const discount = cfg.discountPct && qtyTotal >= cfg.discountQty ? Math.round(subtotal * cfg.discountPct / 100) : 0;
  const shippingFee = cfg.freeShipQty && qtyTotal >= cfg.freeShipQty ? 0 : cfg.shipFee;

  const orderNo = /^[A-Za-z0-9-]{4,24}$/.test(String(b.orderNo || '')) ? String(b.orderNo) : 'DL' + Math.floor(100000 + Math.random() * 900000);

  return {order:{
    orderNo, name, phone, address, note, items,
    subtotal, discount, shippingFee, total: subtotal - discount + shippingFee,
    lang: b.lang === 'en' ? 'en' : 'vi',
    utmSource: cleanText(b.utmSource, 120), utmMedium: cleanText(b.utmMedium, 120), utmCampaign: cleanText(b.utmCampaign, 200),
    utmContent: cleanText(b.utmContent, 200), utmTerm: cleanText(b.utmTerm, 200),
    fbclid: cleanText(b.fbclid, 300), gclid: cleanText(b.gclid, 300), landingPage: cleanText(b.landingPage, 500)
  }};
}

export async function onRequestPost({request, env, waitUntil}){
  // Chỉ nhận đơn gửi từ chính trang web (chặn script gửi đơn rác từ nơi khác)
  if(!isSameOrigin(request)) return json({error:'forbidden'}, {status:403});

  let raw;
  try{ raw = await request.json(); }catch(e){ return json({error:'invalid_body'}, {status:400}); }

  // Giới hạn tần suất: 8 đơn / 10 phút mỗi IP (đủ cho khách thật, chặn spam)
  const lim = await rateLimit(env, 'order:ip:' + clientIP(request), 8, 600);
  if(!lim.ok) return tooMany(lim.retry);

  const built = await buildCleanOrder(env, raw);
  if(built.error) return json({error: built.error}, {status:400});
  let body = built.order;

  // Cùng 1 số điện thoại: tối đa 4 đơn / giờ
  const limPhone = await rateLimit(env, 'order:phone:' + body.phone, 4, 3600);
  if(!limPhone.ok) return tooMany(limPhone.retry);

  const orderNo = body.orderNo;

  // ============ CHỐNG TRÙNG ĐƠN (idempotent theo Mã đơn) ============
  // Nếu mạng chập chờn khiến trình duyệt/hệ thống gửi lại đúng request này lần 2
  // (cùng orderNo), KHÔNG ghi thêm vào D1 và KHÔNG bắn lại sang Google Sheet —
  // tránh tình trạng 1 đơn hiện 2 dòng y hệt nhau trên Sheet.
  // (Không trả lại id nội bộ của đơn cũ — người ngoài không cần biết.)
  {
    const existing = await env.DB.prepare('SELECT id FROM orders WHERE orderNo = ? LIMIT 1').bind(orderNo).first();
    if(existing){
      return json({ok:true, duplicate:true});
    }
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  // 1. Lưu đơn hàng vào Cloudflare D1 Database
  // Các cột utmSource...landingPage lưu lại NGUỒN quảng cáo dẫn tới đơn này (xem js/utm.js ở
  // client) — cần chạy migration-add-utm.sql trước khi cột này tồn tại trên D1 thật.
  await env.DB.prepare(`
    INSERT INTO orders (id, orderNo, name, phone, address, note, items, subtotal, lang, createdAt,
      utmSource, utmMedium, utmCampaign, utmContent, utmTerm, fbclid, gclid, landingPage)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).bind(
    id, orderNo || id, body.name || '', body.phone || '', body.address || '', body.note || '',
    JSON.stringify(body.items || []), +body.subtotal || 0, body.lang || 'vi', now,
    body.utmSource || '', body.utmMedium || '', body.utmCampaign || '', body.utmContent || '',
    body.utmTerm || '', body.fbclid || '', body.gclid || '', body.landingPage || ''
  ).run();

  // 1b. Báo đơn mới về Telegram (chạy nền, không làm khách chờ)
  const tgTask = notifyTelegram(env, {...body, orderNo: orderNo || id, createdAt: now}).catch(e=>console.error(e));
  if(typeof waitUntil === 'function') waitUntil(tgTask);

  // 2. TỰ ĐỘNG BẮN ĐƠN SANG GOOGLE SHEET TỪ SERVER (Tránh Duplicate)
  try {
    const payload = {
      orderNo: orderNo || id,
      name: body.name || '',
      phone: body.phone || '',
      address: body.address || '',
      note: body.note || '',
      createdAt: now,
      items: body.items || [],
      subtotal: +body.subtotal || 0,
      // Ưu đãi từ 3 SP (giảm 5% + freeship) — thêm cột discount/shippingFee/total trên Apps Script nếu muốn hiện
      discount: +body.discount || 0,
      shippingFee: +body.shippingFee || 0,
      total: +body.total || 0,
      lang: body.lang || 'vi',
      // Nguồn quảng cáo — thêm cột tương ứng trên Google Apps Script/Sheet nếu muốn hiện các
      // trường này thành cột riêng (utmSource, utmMedium, utmCampaign, utmContent, utmTerm,
      // fbclid, gclid, landingPage) để lọc/phân tích đơn theo đúng content quảng cáo nào ra đơn.
      utmSource: body.utmSource || '',
      utmMedium: body.utmMedium || '',
      utmCampaign: body.utmCampaign || '',
      utmContent: body.utmContent || '',
      utmTerm: body.utmTerm || '',
      fbclid: body.fbclid || '',
      gclid: body.gclid || '',
      landingPage: body.landingPage || ''
    };

    payload.secret = env.GOOGLE_SHEET_WEBHOOK_SECRET || undefined; // nếu Apps Script có kiểm tra mã bí mật
    const sheetTask = fetch(env.GOOGLE_SHEET_WEBHOOK_URL || LEGACY_SHEET_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000)
    }).catch(e=>console.error('Lỗi Google Sheet:', e));
    // Gửi nền: khách không phải chờ Google Sheet phản hồi
    if(typeof waitUntil === 'function') waitUntil(sheetTask); else await sheetTask;
  } catch (err) {
    console.error('Lỗi khi bắn đơn sang Google Sheet từ Server:', err);
  }

  return json({ok:true, id});
}