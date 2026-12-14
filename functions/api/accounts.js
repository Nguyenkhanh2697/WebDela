/* ============================================================
   TÀI KHOẢN QUẢN TRỊ (giống maylanhoto) — bảng admins, xem migration-add-admins.sql
   GET  /api/accounts                       -> {me, accounts[]}  (danh sách chỉ trả cho Quản lý)
   POST /api/accounts {action:'create', email, password, role}   Quản lý: thêm tài khoản
   POST /api/accounts {action:'role', id, role}                  Quản lý: đổi quyền người khác
   POST /api/accounts {action:'delete', id}                      Quản lý: xoá người khác
   POST /api/accounts {action:'password', current, password}    Ai cũng được: đổi mật khẩu của mình
   Tài khoản chính (ADMIN_EMAIL) không nằm trong bảng: luôn Quản lý, không xoá được,
   mật khẩu đổi trong Cloudflare (biến ADMIN_PASSWORD).
============================================================ */
import { verifySession, getAccount, hashPassword, randomSalt, createSessionCookie, roleOf, json } from '../_lib/auth.js';
import { safeEqual, rateLimit, tooMany } from '../_lib/guard.js';

const MIN = 8;
const err = (msg, status = 400) => json({error: msg}, {status});

export async function onRequestGet({request, env}){
  const me = await verifySession(request, env);
  if(!me) return err('unauthorized', 401);
  let accounts = [];
  if(me.role === 'manager'){
    try{
      const { results } = await env.DB.prepare('SELECT id, email, role, created_at FROM admins ORDER BY id').all();
      accounts = results;
    }catch(e){ return err('Chưa tạo bảng tài khoản. Chạy migration-add-admins.sql.', 500); }
    if(env.ADMIN_EMAIL) accounts.unshift({id:0, email:env.ADMIN_EMAIL.toLowerCase(), role:'manager', owner:true});
  }
  return json({me, accounts});
}

export async function onRequestPost({request, env}){
  const me = await verifySession(request, env);
  if(!me) return err('unauthorized', 401);
  let b;
  try{ b = await request.json(); }catch(e){ return err('Dữ liệu không hợp lệ'); }
  if(!b || typeof b !== 'object' || Array.isArray(b)) return err('Dữ liệu không hợp lệ');
  const action = b.action;

  if(action === 'password'){
    if(me.owner) return err('Tài khoản chính đổi mật khẩu trong Cloudflare (biến ADMIN_PASSWORD).');
    const pw = String(b.password || '');
    if(pw.length < MIN) return err(`Mật khẩu mới cần ít nhất ${MIN} ký tự.`);
    const lim = await rateLimit(env, 'pw:' + me.email, 6, 600); // chống đoán mật khẩu cũ khi chiếm được phiên
    if(!lim.ok) return tooMany(lim.retry);
    const acc = await getAccount(env, me.email);
    if(!acc || !acc.row || !safeEqual(await hashPassword(String(b.current || ''), acc.row.salt), acc.row.pass_hash))
      return err('Mật khẩu hiện tại chưa đúng.');
    const salt = randomSalt(), hash = await hashPassword(pw, salt);
    await env.DB.prepare('UPDATE admins SET pass_hash = ?, salt = ? WHERE id = ?').bind(hash, salt, acc.row.id).run();
    // các máy khác đang đăng nhập tài khoản này bị đăng xuất; máy đang dùng được cấp phiên mới
    const cookie = await createSessionCookie(env, acc.email, hash.slice(0, 12));
    return json({ok:true}, {headers:{'Set-Cookie': cookie}});
  }

  if(me.role !== 'manager') return err('Chỉ tài khoản Quản lý mới thêm, xoá hoặc đổi quyền tài khoản.', 403);

  if(action === 'create'){
    const email = String(b.email || '').trim().toLowerCase();
    const pw = String(b.password || '');
    if(email.length > 254 || !/^[^\s@|]+@[^\s@|]+\.[^\s@|]+$/.test(email)) return err('Email đăng nhập không hợp lệ.');
    if(pw.length > 256) return err('Mật khẩu quá dài.');
    if(pw.length < MIN) return err(`Mật khẩu cần ít nhất ${MIN} ký tự.`);
    if(env.ADMIN_EMAIL && email === env.ADMIN_EMAIL.toLowerCase()) return err('Email này đã có.');
    const dup = await env.DB.prepare('SELECT 1 FROM admins WHERE lower(email) = ?').bind(email).first();
    if(dup) return err('Email này đã có.');
    const salt = randomSalt();
    await env.DB.prepare('INSERT INTO admins (email, pass_hash, salt, role, created_at) VALUES (?,?,?,?,?)')
      .bind(email, await hashPassword(pw, salt), salt, roleOf(b.role), new Date().toISOString()).run();
    return json({ok:true});
  }

  const id = Number(b.id);
  if(!id) return err('Không thể đổi tài khoản chính.');
  const row = await env.DB.prepare('SELECT email FROM admins WHERE id = ?').bind(id).first();
  if(!row) return err('Không tìm thấy tài khoản.', 404);
  if(row.email.toLowerCase() === me.email.toLowerCase()) return err('Không xoá hoặc đổi quyền được tài khoản đang đăng nhập.');

  if(action === 'role'){
    await env.DB.prepare('UPDATE admins SET role = ? WHERE id = ?').bind(roleOf(b.role), id).run();
    return json({ok:true});
  }
  if(action === 'delete'){
    await env.DB.prepare('DELETE FROM admins WHERE id = ?').bind(id).run();
    return json({ok:true});
  }
  return err('Thao tác không hợp lệ.');
}
