/* Môi trường + cookie đăng nhập giả để test các API admin */
import { getAccount, createSessionCookie } from '../../functions/_lib/auth.js';
import { makeDB } from './mock-db.mjs';

export const ORIGIN = 'https://shop.vn';
export const OWNER = {email: 'owner@shop.vn', password: 'S3cret!pw-123'};

export function mkEnv(over = {}, dbHandler){
  return {
    ADMIN_EMAIL: 'Owner@Shop.vn',          // cố ý viết hoa để thử so sánh không phân biệt hoa thường
    ADMIN_PASSWORD: OWNER.password,
    ADMIN_SESSION_SECRET: 'k'.repeat(48),
    DB: makeDB(dbHandler),
    ...over
  };
}

/* "name=value" của cookie phiên, dùng làm header Cookie */
export async function loginCookie(env, email = OWNER.email){
  const acc = await getAccount(env, email);
  if(!acc) throw new Error('Không có tài khoản ' + email);
  return (await createSessionCookie(env, acc.email, acc.ver)).split(';')[0];
}

export function req(path, {method = 'GET', body, cookie, origin = ORIGIN, ip = '203.0.113.7', headers = {}} = {}){
  const h = {...headers};
  if(cookie) h.cookie = cookie;
  if(origin) h.origin = origin;
  if(ip) h['cf-connecting-ip'] = ip;
  let payload = body;
  if(body !== undefined && typeof body !== 'string' && !(body instanceof FormData)){ payload = JSON.stringify(body); h['content-type'] = 'application/json'; }
  return new Request(ORIGIN + path, {method, headers: h, body: method === 'GET' ? undefined : payload});
}
