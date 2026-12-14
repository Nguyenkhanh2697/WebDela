/* ============================================================
   LỚP BẢO VỆ DÙNG CHUNG cho các API (login, đơn hàng, upload, AI...)
   - safeEqual     : so sánh chuỗi trong thời gian không phụ thuộc vào nội dung (chống dò mật khẩu qua thời gian)
   - rateLimit     : giới hạn số lần gọi theo khoá (IP, email...) — lưu trong D1 nên dùng chung giữa mọi
                     máy chủ Cloudflare; nếu D1 lỗi thì dùng bộ nhớ tạm để vẫn có lớp chặn cơ bản.
   - clientIP      : IP khách do Cloudflare gắn (CF-Connecting-IP), không tin header tự khai.
   - cleanText     : bỏ ký tự điều khiển, cắt độ dài.
   - isSameOrigin  : yêu cầu có đến từ chính trang web của mình hay không (chống gửi đơn tự động từ nơi khác).
   - sniffMedia    : nhận diện ảnh/video THẬT theo nội dung file (magic bytes), không tin loại file do client khai.
   Lưu ý: nên đặt thêm quy tắc Rate Limiting trong Cloudflare (Security → WAF) cho /api/login và /api/orders
   để chặn từ ngoài rìa trước khi vào code.
============================================================ */

/* ---------- so sánh hằng thời gian ---------- */
export function safeEqual(a, b){
  const x = new TextEncoder().encode(String(a == null ? '' : a));
  const y = new TextEncoder().encode(String(b == null ? '' : b));
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for(let i = 0; i < n; i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

/* ---------- IP khách ---------- */
export function clientIP(request){
  return request.headers.get('CF-Connecting-IP') || 'unknown';
}

/* ---------- làm sạch chuỗi nhập ---------- */
export function cleanText(v, max = 200){
  return String(v == null ? '' : v)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '')
    .trim().slice(0, max);
}

/* ---------- giới hạn tần suất ---------- */
const mem = new Map(); // dự phòng khi D1 lỗi: khoá -> {n, reset}
let tableReady = false;

async function ensureTable(env){
  if(tableReady) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS rate_limits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset_at INTEGER NOT NULL)').run();
  tableReady = true;
}

/* Tăng bộ đếm của `key` rồi cho biết còn được phép không.
   max lần trong windowSec giây. Trả {ok, retry} (retry = số giây phải chờ nếu bị chặn). */
export async function rateLimit(env, key, max, windowSec){
  const now = Math.floor(Date.now() / 1000);
  try{
    await ensureTable(env);
    const row = await env.DB.prepare(
      `INSERT INTO rate_limits (k, n, reset_at) VALUES (?1, 1, ?2)
       ON CONFLICT(k) DO UPDATE SET
         n = CASE WHEN reset_at <= ?3 THEN 1 ELSE n + 1 END,
         reset_at = CASE WHEN reset_at <= ?3 THEN ?2 ELSE reset_at END
       RETURNING n, reset_at`
    ).bind(key, now + windowSec, now).first();
    if(Math.random() < 0.02){ // thỉnh thoảng dọn các dòng đã hết hạn
      env.DB.prepare('DELETE FROM rate_limits WHERE reset_at < ?').bind(now - 3600).run().catch(()=>{});
    }
    return row.n > max ? {ok:false, retry: Math.max(1, row.reset_at - now)} : {ok:true, retry:0};
  }catch(e){
    const cur = mem.get(key);
    if(!cur || cur.reset <= now){ mem.set(key, {n:1, reset: now + windowSec}); return {ok:true, retry:0}; }
    cur.n++;
    if(mem.size > 5000) mem.clear();
    return cur.n > max ? {ok:false, retry: Math.max(1, cur.reset - now)} : {ok:true, retry:0};
  }
}

/* Xoá bộ đếm của khoá (dùng khi đăng nhập thành công) */
export async function rateReset(env, key){
  mem.delete(key);
  try{ await env.DB.prepare('DELETE FROM rate_limits WHERE k = ?').bind(key).run(); }catch(e){}
}

export function tooMany(retry){
  return new Response(JSON.stringify({error:'too_many_requests', message:'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.'}), {
    status: 429,
    headers: {'Content-Type':'application/json', 'Retry-After': String(retry || 60)}
  });
}

/* ---------- yêu cầu có từ chính web của mình không ---------- */
export function isSameOrigin(request){
  const host = new URL(request.url).host;
  const origin = request.headers.get('Origin');
  if(origin){
    try{ return new URL(origin).host === host; }catch(e){ return false; }
  }
  const site = request.headers.get('Sec-Fetch-Site');
  return site === 'same-origin' || site === 'none';
}

/* ---------- nhận diện ảnh/video thật theo nội dung ---------- */
const ascii = (b, from, len) => String.fromCharCode(...b.slice(from, from + len));

/* head = Uint8Array (khoảng 16 byte đầu của file). Trả {type, ext, kind} hoặc null nếu không phải ảnh/video cho phép. */
export function sniffMedia(head){
  if(head.length < 12) return null;
  if(head[0] === 0xFF && head[1] === 0xD8 && head[2] === 0xFF) return {type:'image/jpeg', ext:'jpg', kind:'images'};
  if(head[0] === 0x89 && ascii(head, 1, 3) === 'PNG') return {type:'image/png', ext:'png', kind:'images'};
  if(ascii(head, 0, 4) === 'GIF8') return {type:'image/gif', ext:'gif', kind:'images'};
  if(ascii(head, 0, 4) === 'RIFF' && ascii(head, 8, 4) === 'WEBP') return {type:'image/webp', ext:'webp', kind:'images'};
  if(ascii(head, 4, 4) === 'ftyp'){
    const brand = ascii(head, 8, 4);
    if(/^(heic|heix|hevc|mif1|msf1)/.test(brand)) return {type:'image/heic', ext:'heic', kind:'images'};
    if(brand === 'qt  ') return {type:'video/quicktime', ext:'mov', kind:'videos'};
    return {type:'video/mp4', ext:'mp4', kind:'videos'};
  }
  if(head[0] === 0x1A && head[1] === 0x45 && head[2] === 0xDF && head[3] === 0xA3) return {type:'video/webm', ext:'webm', kind:'videos'};
  return null;
}
