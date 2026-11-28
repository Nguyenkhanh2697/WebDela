/* ============================================================
   XÁC THỰC ADMIN — thay thế Firebase Authentication.
   Vì shop chỉ có 1 tài khoản admin nên không cần cả hệ thống Auth phức tạp:
   - Mật khẩu admin lưu trong biến môi trường (Cloudflare secret), KHÔNG nằm trong code.
   - Khi đăng nhập đúng, server ký (sign) một cookie phiên bằng HMAC-SHA256 (Web Crypto,
     có sẵn trong Cloudflare Workers/Pages Functions runtime) rồi trả về cho trình duyệt.
   - Các API cần quyền admin (lưu/xoá sản phẩm, xem đơn hàng, upload...) sẽ gọi
     requireAdmin(request, env) để kiểm tra cookie đó còn hợp lệ hay không.
============================================================ */

const COOKIE_NAME = 'dela_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 ngày

function toHex(buf){
  return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
}

async function hmac(secret, message){
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret),
    {name:'HMAC', hash:'SHA-256'}, false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return toHex(sig);
}

/* Tạo cookie phiên đăng nhập: payload gồm email + thời điểm hết hạn, kèm chữ ký HMAC
   để không ai giả mạo được nếu không biết ADMIN_SESSION_SECRET. */
export async function createSessionCookie(env, email){
  const exp = Math.floor(Date.now()/1000) + SESSION_TTL_SECONDS;
  const payload = `${email}|${exp}`;
  const sig = await hmac(env.ADMIN_SESSION_SECRET, payload);
  const value = encodeURIComponent(`${payload}|${sig}`);
  const secure = 'Secure; ';
  return `${COOKIE_NAME}=${value}; HttpOnly; ${secure}SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_SECONDS}`;
}

export function clearSessionCookie(){
  return `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

function getCookie(request, name){
  const header = request.headers.get('Cookie') || '';
  const match = header.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='));
  if(!match) return null;
  return decodeURIComponent(match.slice(name.length+1));
}

/* Trả về {email} nếu cookie hợp lệ và chưa hết hạn, ngược lại trả về null. */
export async function verifySession(request, env){
  const raw = getCookie(request, COOKIE_NAME);
  if(!raw) return null;
  const parts = raw.split('|');
  if(parts.length !== 3) return null;
  const [email, expStr, sig] = parts;
  const expectedSig = await hmac(env.ADMIN_SESSION_SECRET, `${email}|${expStr}`);
  if(sig !== expectedSig) return null;
  if(Math.floor(Date.now()/1000) > parseInt(expStr, 10)) return null;
  return {email};
}

/* Dùng ở đầu mỗi API cần quyền admin. Trả về Response 401 nếu chưa đăng nhập,
   hoặc null nếu hợp lệ (cho phép hàm gọi tiếp tục xử lý). */
export async function requireAdmin(request, env){
  const session = await verifySession(request, env);
  if(!session){
    return new Response(JSON.stringify({error:'unauthorized'}), {
      status:401, headers:{'Content-Type':'application/json'}
    });
  }
  return null;
}

export function json(data, init={}){
  return new Response(JSON.stringify(data), {
    headers:{'Content-Type':'application/json', ...(init.headers||{})},
    status: init.status || 200
  });
}
