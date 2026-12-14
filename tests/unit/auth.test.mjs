import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getAccount, createSessionCookie, clearSessionCookie, verifySession, requireAdmin, hashPassword, randomSalt, roleOf } from '../../functions/_lib/auth.js';
import { mkEnv, loginCookie, OWNER } from '../helpers/session.mjs';

const withCookie = c => new Request('https://shop.vn/api/me', {headers: c ? {cookie: c} : {}});
const valueOf = cookie => decodeURIComponent(cookie.split('=').slice(1).join('='));
const setValue = (cookie, v) => 'dela_session=' + encodeURIComponent(v);

/* DB giả có 1 nhân viên bán hàng */
const staffRow = {id: 7, email: 'sales@shop.vn', pass_hash: 'abcdef0123456789abcdef', salt: 'salt', role: 'sales'};
const dbWith = row => (sql, args) => (/FROM admins/i.test(sql) && args[0] === 'sales@shop.vn') ? row : undefined;

describe('phiên đăng nhập của tài khoản chính', () => {
  it('cookie hợp lệ → manager + owner, email viết thường', async () => {
    const env = mkEnv();
    assert.deepEqual(await verifySession(withCookie(await loginCookie(env)), env), {email: 'owner@shop.vn', role: 'manager', owner: true});
  });
  it('không có cookie → null', async () => assert.equal(await verifySession(withCookie(''), mkEnv()), null));
  it('cookie có đủ cờ bảo mật HttpOnly; Secure; SameSite=Strict', async () => {
    const env = mkEnv(), acc = await getAccount(env, OWNER.email);
    const c = await createSessionCookie(env, acc.email, acc.ver);
    for(const flag of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/', 'Max-Age=604800']) assert.ok(c.includes(flag), 'thiếu ' + flag);
    assert.ok(clearSessionCookie().includes('Max-Age=0'));
  });
  it('sửa email trong cookie nhưng giữ chữ ký → bị từ chối', async () => {
    const env = mkEnv(), p = valueOf(await loginCookie(env)).split('|');
    p[0] = 'attacker@evil.vn';
    assert.equal(await verifySession(withCookie(setValue('', p.join('|'))), env), null);
  });
  it('kéo dài hạn (exp) nhưng giữ chữ ký → bị từ chối', async () => {
    const env = mkEnv(), p = valueOf(await loginCookie(env)).split('|');
    p[1] = String(Number(p[1]) + 10 * 365 * 86400);
    assert.equal(await verifySession(withCookie(setValue('', p.join('|'))), env), null);
  });
  it('đổi "dấu" (ver) → bị từ chối', async () => {
    const env = mkEnv(), p = valueOf(await loginCookie(env)).split('|');
    p[2] = 'env';
    assert.equal(await verifySession(withCookie(setValue('', p.join('|'))), env), null);
  });
  it('hết hạn sau 7 ngày', async () => {
    const env = mkEnv(), cookie = await loginCookie(env), real = Date.now;
    try{
      Date.now = () => real() + 6 * 86400 * 1000; assert.ok(await verifySession(withCookie(cookie), env), 'ngày thứ 6 vẫn còn hạn');
      Date.now = () => real() + 8 * 86400 * 1000; assert.equal(await verifySession(withCookie(cookie), env), null, 'ngày thứ 8 phải hết hạn');
    } finally { Date.now = real; }
  });
  it('cookie kiểu cũ 3 phần không còn được nhận', async () => {
    const env = mkEnv(); const p = valueOf(await loginCookie(env)).split('|');
    assert.equal(await verifySession(withCookie(setValue('', [p[0], p[1], p[3]].join('|'))), env), null);
  });
  it('đổi ADMIN_PASSWORD trong Cloudflare → mọi phiên cũ mất hiệu lực', async () => {
    const cookie = await loginCookie(mkEnv());
    assert.equal(await verifySession(withCookie(cookie), mkEnv({ADMIN_PASSWORD: 'mat-khau-moi-456'})), null);
  });
  it('xoay ADMIN_SESSION_SECRET → mọi phiên cũ mất hiệu lực', async () => {
    const cookie = await loginCookie(mkEnv());
    assert.equal(await verifySession(withCookie(cookie), mkEnv({ADMIN_SESSION_SECRET: 'z'.repeat(48)})), null);
  });
  it('thiếu ADMIN_SESSION_SECRET → null, không ném lỗi', async () => {
    const cookie = await loginCookie(mkEnv());
    assert.equal(await verifySession(withCookie(cookie), mkEnv({ADMIN_SESSION_SECRET: undefined})), null);
  });
  for(const [name, c] of [['rỗng', 'dela_session='], ['rác', 'dela_session=abc'], ['4 phần giả', 'dela_session=a|b|c|d'], ['%xx hỏng', 'dela_session=%E0%A4%A'], ['rất dài', 'dela_session=' + 'A'.repeat(20000)], ['nhiều dấu |', 'dela_session=' + '|'.repeat(50)]]){
    it('cookie ' + name + ' → null, không ném lỗi 500', async () => assert.equal(await verifySession(withCookie(c), mkEnv()), null));
  }
});

describe('requireAdmin & phân quyền', () => {
  it('chưa đăng nhập → 401', async () => {
    const res = await requireAdmin(withCookie(''), mkEnv());
    assert.equal(res.status, 401); assert.equal((await res.json()).error, 'unauthorized');
  });
  it('tài khoản chính qua mọi cấp quyền', async () => {
    const env = mkEnv(), r = withCookie(await loginCookie(env));
    for(const need of ['sales', 'staff', 'manager']) assert.equal(await requireAdmin(r, env, need), null, need);
  });
  it('sales: vào được cấp sales, bị 403 ở staff và manager', async () => {
    const env = mkEnv({}, dbWith(staffRow));
    const cookie = (await createSessionCookie(env, 'sales@shop.vn', staffRow.pass_hash.slice(0, 12))).split(';')[0];
    const r = withCookie(cookie);
    assert.equal(await requireAdmin(r, env, 'sales'), null);
    assert.equal((await requireAdmin(r, env, 'staff')).status, 403);
    assert.equal((await requireAdmin(r, env, 'manager')).status, 403);
    assert.equal((await requireAdmin(r, env)).status, 403, 'mặc định là staff');
  });
  it('nâng quyền trong DB có hiệu lực ngay', async () => {
    const row = {...staffRow}, env = mkEnv({}, dbWith(row));
    const r = withCookie((await createSessionCookie(env, 'sales@shop.vn', row.pass_hash.slice(0, 12))).split(';')[0]);
    assert.equal((await requireAdmin(r, env, 'staff')).status, 403);
    row.role = 'manager';
    assert.equal(await requireAdmin(r, env, 'manager'), null);
  });
  it('đổi mật khẩu tài khoản phụ → phiên cũ bị đăng xuất', async () => {
    const row = {...staffRow}, env = mkEnv({}, dbWith(row));
    const r = withCookie((await createSessionCookie(env, 'sales@shop.vn', row.pass_hash.slice(0, 12))).split(';')[0]);
    assert.equal(await requireAdmin(r, env, 'sales'), null);
    row.pass_hash = 'ffffffffffffffffffffff';
    assert.equal((await requireAdmin(r, env, 'sales')).status, 401);
  });
  it('xoá tài khoản phụ → phiên cũ bị đăng xuất', async () => {
    let row = {...staffRow}; const env = mkEnv({}, (sql, a) => (/FROM admins/i.test(sql) ? row : undefined));
    const r = withCookie((await createSessionCookie(env, 'sales@shop.vn', staffRow.pass_hash.slice(0, 12))).split(';')[0]);
    assert.equal(await requireAdmin(r, env, 'sales'), null);
    row = null;
    assert.equal((await requireAdmin(r, env, 'sales')).status, 401);
  });
  it('roleOf: giá trị lạ → staff (không bao giờ tự thành manager)', () => {
    assert.equal(roleOf('manager'), 'manager'); assert.equal(roleOf('root'), 'staff'); assert.equal(roleOf(undefined), 'staff'); assert.equal(roleOf('MANAGER'), 'staff');
  });
});

describe('băm mật khẩu', () => {
  it('cùng mật khẩu + salt → cùng kết quả, 64 ký tự hex', async () => {
    const a = await hashPassword('mat-khau-123', 'salt'), b = await hashPassword('mat-khau-123', 'salt');
    assert.equal(a, b); assert.match(a, /^[0-9a-f]{64}$/);
  });
  it('khác salt hoặc khác mật khẩu → khác kết quả', async () => {
    const a = await hashPassword('mat-khau-123', 's1');
    assert.notEqual(a, await hashPassword('mat-khau-123', 's2'));
    assert.notEqual(a, await hashPassword('mat-khau-124', 's1'));
  });
  it('randomSalt: 32 hex, không trùng', () => { const a = randomSalt(), b = randomSalt(); assert.match(a, /^[0-9a-f]{32}$/); assert.notEqual(a, b); });
});
