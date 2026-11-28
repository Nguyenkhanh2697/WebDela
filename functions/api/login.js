/* ============================================================
   POST /api/login  { email, password }
   Kiểm tra với ADMIN_EMAIL / ADMIN_PASSWORD (Cloudflare secrets) — thay cho
   Firebase Authentication. Đúng thì trả cookie phiên đăng nhập (httpOnly).
============================================================ */
import { createSessionCookie, json } from '../_lib/auth.js';

export async function onRequestPost({request, env}){
  let body;
  try{ body = await request.json(); }catch(e){ return json({error:'invalid_body'}, {status:400}); }
  const email = (body.email||'').trim().toLowerCase();
  const password = body.password || '';

  if(!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD || !env.ADMIN_SESSION_SECRET){
    return json({error:'server_not_configured', message:'Chưa cấu hình ADMIN_EMAIL/ADMIN_PASSWORD/ADMIN_SESSION_SECRET trong Cloudflare Pages secrets.'}, {status:500});
  }

  if(email !== env.ADMIN_EMAIL.toLowerCase() || password !== env.ADMIN_PASSWORD){
    return json({error:'invalid_credentials'}, {status:401});
  }

  const cookie = await createSessionCookie(env, email);
  return json({ok:true, email}, {headers:{'Set-Cookie': cookie}});
}
