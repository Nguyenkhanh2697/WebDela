/* ============================================================
   POST /api/login  { email, password }
   - Tài khoản chính: ADMIN_EMAIL / ADMIN_PASSWORD (Cloudflare secrets), luôn là Quản lý.
   - Tài khoản thêm trong trang quản trị (bảng admins): so mật khẩu băm PBKDF2.
   Đúng thì trả cookie phiên đăng nhập (httpOnly).
============================================================ */
import { createSessionCookie, getAccount, hashPassword, json } from '../_lib/auth.js';

export async function onRequestPost({request, env}){
  let body;
  try{ body = await request.json(); }catch(e){ return json({error:'invalid_body'}, {status:400}); }
  const email = (body.email||'').trim().toLowerCase();
  const password = body.password || '';

  if(!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD || !env.ADMIN_SESSION_SECRET){
    return json({error:'server_not_configured', message:'Chưa cấu hình ADMIN_EMAIL/ADMIN_PASSWORD/ADMIN_SESSION_SECRET trong Cloudflare Pages secrets.'}, {status:500});
  }

  const acc = await getAccount(env, email);
  let ok = false;
  if(acc && acc.owner) ok = password === env.ADMIN_PASSWORD;
  else if(acc && acc.row) ok = (await hashPassword(password, acc.row.salt)) === acc.row.pass_hash;
  if(!ok) return json({error:'invalid_credentials'}, {status:401});

  const cookie = await createSessionCookie(env, acc.email, acc.ver);
  return json({ok:true, email:acc.email, role:acc.role}, {headers:{'Set-Cookie': cookie}});
}
