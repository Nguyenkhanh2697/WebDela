/* ============================================================
   XÁC THỰC ADMIN — thay thế Firebase Authentication.
   Vì shop chỉ có 1 tài khoản admin nên không cần cả hệ thống Auth phức tạp:
   - Mật khẩu admin lưu trong biến môi trường (Cloudflare secret), KHÔNG nằm trong code.
   - Khi đăng nhập đúng, server ký (sign) một cookie phiên bằng HMAC-SHA256 (Web Crypto,
     có sẵn trong Cloudflare Workers/Pages Functions runtime) rồi trả về cho trình duyệt.
   - Các API cần quyền admin (lưu/xoá sản phẩm, xem đơn hàng, upload...) sẽ gọi
     requireAdmin(request, env) để kiểm tra cookie đó còn hợp lệ hay không.
============================================================ */

import { safeEqual } from './guard.js';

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

/* ============ TÀI KHOẢN & QUYỀN ============
   - Tài khoản chính: ADMIN_EMAIL / ADMIN_PASSWORD (Cloudflare secrets) — luôn là Quản lý.
   - Tài khoản thêm từ trang quản trị: bảng admins (migration-add-admins.sql), mật khẩu băm PBKDF2.
   Quyền: manager (Quản lý) > staff (Nhân viên) > sales (Bán hàng). */
export const ROLES = ['manager', 'staff', 'sales'];
const RANK = {sales:1, staff:2, manager:3};
export const roleOf = r => ROLES.includes(r) ? r : 'staff';

export function randomSalt(){
  return toHex(crypto.getRandomValues(new Uint8Array(16)));
}
export async function hashPassword(password, salt){
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    {name:'PBKDF2', hash:'SHA-256', salt:new TextEncoder().encode(salt), iterations:100000}, key, 256);
  return toHex(bits);
}

/* Thông tin tài khoản theo email: {email, role, owner, ver, row} hoặc null nếu không tồn tại.
   ver = "dấu" mật khẩu hiện tại, gắn vào cookie → đổi mật khẩu / xoá tài khoản là các phiên cũ mất hiệu lực. */
export async function getAccount(env, email){
  email = String(email || '').trim().toLowerCase();
  if(!email) return null;
  if(env.ADMIN_EMAIL && email === env.ADMIN_EMAIL.toLowerCase()){
    // "Dấu" của tài khoản chính suy ra từ ADMIN_PASSWORD: đổi mật khẩu trong Cloudflare thì mọi phiên cũ hết hiệu lực
    const ver = env.ADMIN_SESSION_SECRET && env.ADMIN_PASSWORD
      ? (await hmac(env.ADMIN_SESSION_SECRET, 'owner:' + env.ADMIN_PASSWORD)).slice(0, 12)
      : 'env';
    return {email, role:'manager', owner:true, ver};
  }
  try{
    const row = await env.DB.prepare('SELECT id, email, pass_hash, salt, role FROM admins WHERE lower(email) = ?').bind(email).first();
    if(!row) return null;
    return {email:row.email, role:roleOf(row.role), owner:false, ver:row.pass_hash.slice(0, 12), row};
  }catch(e){ return null; } // bảng admins chưa tạo → chỉ có tài khoản chính
}

/* Tạo cookie phiên đăng nhập: payload gồm email + hạn + dấu mật khẩu, kèm chữ ký HMAC
   để không ai giả mạo được nếu không biết ADMIN_SESSION_SECRET. */
export async function createSessionCookie(env, email, ver){
  const exp = Math.floor(Date.now()/1000) + SESSION_TTL_SECONDS;
  const payload = `${email}|${exp}|${ver || 'env'}`;
  const sig = await hmac(env.ADMIN_SESSION_SECRET, payload);
  const value = encodeURIComponent(`${payload}|${sig}`);
  // SameSite=Strict: trình duyệt không bao giờ gửi cookie này từ trang của người khác (chặn CSRF triệt để)
  return `${COOKIE_NAME}=${value}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SECONDS}`;
}

export function clearSessionCookie(){
  return `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;
}

function getCookie(request, name){
  const header = request.headers.get('Cookie') || '';
  const match = header.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='));
  if(!match) return null;
  try{ return decodeURIComponent(match.slice(name.length+1)); }catch(e){ return null; } // cookie hỏng → coi như chưa đăng nhập, không để lỗi 500
}

/* Trả về {email, role, owner} nếu cookie hợp lệ, chưa hết hạn và tài khoản vẫn còn (mật khẩu
   chưa đổi), ngược lại null. Cookie kiểu cũ (email|exp|sig, trước khi có nhiều tài khoản) vẫn
   nhận cho tài khoản chính để không bắt đăng nhập lại. */
export async function verifySession(request, env){
  if(!env.ADMIN_SESSION_SECRET) return null;
  const raw = getCookie(request, COOKIE_NAME);
  if(!raw) return null;
  // Chỉ nhận cookie dạng mới email|hạn|dấu|chữ ký (cookie kiểu cũ 3 phần không thu hồi được nên bỏ)
  const parts = raw.split('|');
  if(parts.length !== 4) return null;
  const [email, expStr, ver, sig] = parts;
  const expectedSig = await hmac(env.ADMIN_SESSION_SECRET, `${email}|${expStr}|${ver}`);
  if(!safeEqual(sig, expectedSig)) return null;
  const exp = parseInt(expStr, 10);
  if(!Number.isFinite(exp) || Math.floor(Date.now()/1000) > exp) return null;
  const acc = await getAccount(env, email);
  if(!acc || !safeEqual(acc.ver, ver)) return null;
  return {email:acc.email, role:acc.role, owner:acc.owner};
}

/* Dùng ở đầu mỗi API cần quyền admin. need = quyền tối thiểu: 'sales' (mọi tài khoản),
   'staff' (Nhân viên trở lên — mặc định, dùng cho mọi thao tác sửa nội dung), 'manager'.
   Trả về Response 401/403 nếu không đủ quyền, hoặc null nếu hợp lệ. */
export async function requireAdmin(request, env, need = 'staff'){
  const session = await verifySession(request, env);
  if(!session){
    return new Response(JSON.stringify({error:'unauthorized'}), {
      status:401, headers:{'Content-Type':'application/json'}
    });
  }
  if((RANK[session.role] || 0) < (RANK[need] || 2)){
    return new Response(JSON.stringify({error:'Tài khoản của bạn không có quyền làm việc này.'}), {
      status:403, headers:{'Content-Type':'application/json'}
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
