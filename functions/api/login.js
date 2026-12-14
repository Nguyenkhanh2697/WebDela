/* ============================================================
   POST /api/login  { email, password }
   - Tài khoản chính: ADMIN_EMAIL / ADMIN_PASSWORD (Cloudflare secrets), luôn là Quản lý.
   - Tài khoản thêm trong trang quản trị (bảng admins): so mật khẩu băm PBKDF2.
   Đúng thì trả cookie phiên đăng nhập (httpOnly).
   Chống đoán mật khẩu: tối đa 8 lần/10 phút cho mỗi IP và 6 lần/10 phút cho mỗi email;
   đúng thì xoá bộ đếm của email. So sánh hằng thời gian + luôn băm giả khi không có tài khoản,
   nên không dò được email nào tồn tại qua thời gian phản hồi.
============================================================ */
import { createSessionCookie, getAccount, hashPassword, json } from '../_lib/auth.js';
import { safeEqual, rateLimit, rateReset, clientIP, tooMany, isSameOrigin, cleanText } from '../_lib/guard.js';

const WINDOW = 600; // 10 phút

export async function onRequestPost({request, env}){
  if(!isSameOrigin(request)) return json({error:'forbidden'}, {status:403});

  let body;
  try{ body = await request.json(); }catch(e){ return json({error:'invalid_body'}, {status:400}); }
  if(!body || typeof body !== 'object' || Array.isArray(body)) return json({error:'invalid_body'}, {status:400});
  const email = cleanText(body.email, 254).toLowerCase();
  const password = String(body.password || '').slice(0, 256);

  if(!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD || !env.ADMIN_SESSION_SECRET){
    return json({error:'server_not_configured', message:'Chưa cấu hình ADMIN_EMAIL/ADMIN_PASSWORD/ADMIN_SESSION_SECRET trong Cloudflare Pages secrets.'}, {status:500});
  }

  const ipKey = 'login:ip:' + clientIP(request);
  const mailKey = 'login:mail:' + email;
  const [byIp, byMail] = await Promise.all([rateLimit(env, ipKey, 8, WINDOW), rateLimit(env, mailKey, 6, WINDOW)]);
  if(!byIp.ok || !byMail.ok) return tooMany(Math.max(byIp.retry, byMail.retry));

  const acc = await getAccount(env, email);
  let ok = false;
  if(acc && acc.owner) ok = safeEqual(password, env.ADMIN_PASSWORD);
  else if(acc && acc.row) ok = safeEqual(await hashPassword(password, acc.row.salt), acc.row.pass_hash);
  else await hashPassword(password, 'x'.repeat(32)); // băm giả: thời gian phản hồi giống khi có tài khoản
  if(!ok) return json({error:'invalid_credentials'}, {status:401});

  await rateReset(env, mailKey);
  const cookie = await createSessionCookie(env, acc.email, acc.ver);
  return json({ok:true, email:acc.email, role:acc.role}, {headers:{'Set-Cookie': cookie}});
}
