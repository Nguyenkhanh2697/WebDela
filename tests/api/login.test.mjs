import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost as login } from '../../functions/api/login.js';
import { onRequestPost as logout } from '../../functions/api/logout.js';
import { hashPassword } from '../../functions/_lib/auth.js';
import { mkEnv, req, OWNER } from '../helpers/session.mjs';

const attempt = (env, body, opts = {}) => login({request: req('/api/login', {method: 'POST', body, ...opts}), env});
const good = {email: OWNER.email, password: OWNER.password};
const bad = {email: OWNER.email, password: 'sai-mat-khau'};

describe('POST /api/login', () => {
  it('đúng tài khoản chính → 200, cookie HttpOnly Secure Strict', async () => {
    const res = await attempt(mkEnv(), good, {ip: '10.0.0.1'});
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {ok: true, email: 'owner@shop.vn', role: 'manager'});
    const c = res.headers.get('set-cookie');
    assert.match(c, /^dela_session=/); assert.match(c, /HttpOnly/); assert.match(c, /Secure/); assert.match(c, /SameSite=Strict/);
  });
  it('email viết hoa/thừa khoảng trắng vẫn đăng nhập được', async () => {
    const res = await attempt(mkEnv(), {email: '  OWNER@SHOP.VN ', password: OWNER.password}, {ip: '10.0.0.2'});
    assert.equal(res.status, 200);
  });
  it('sai mật khẩu → 401, không có cookie', async () => {
    const res = await attempt(mkEnv(), bad, {ip: '10.0.0.3'});
    assert.equal(res.status, 401); assert.equal(res.headers.get('set-cookie'), null);
  });
  it('mật khẩu đúng nhưng thừa 1 ký tự → 401', async () => assert.equal((await attempt(mkEnv(), {...good, password: good.password + 'x'}, {ip: '10.0.0.4'})).status, 401));
  it('không lộ email nào tồn tại: email lạ và sai mật khẩu cho CÙNG phản hồi', async () => {
    const env = mkEnv();
    const a = await attempt(env, bad, {ip: '10.0.1.1'}), b = await attempt(env, {email: 'khong-ton-tai@x.vn', password: 'bat-ky'}, {ip: '10.0.1.2'});
    assert.equal(a.status, b.status); assert.equal(await a.text(), await b.text());
  });
  it('đăng nhập bằng tài khoản phụ (PBKDF2) → đúng role', async () => {
    const salt = 'muoi-test', pass_hash = await hashPassword('mat-khau-nv-1', salt);
    const env = mkEnv({}, (sql, a) => (/FROM admins/i.test(sql) && a[0] === 'nv@shop.vn') ? {id: 3, email: 'nv@shop.vn', pass_hash, salt, role: 'staff'} : undefined);
    const ok = await attempt(env, {email: 'nv@shop.vn', password: 'mat-khau-nv-1'}, {ip: '10.0.2.1'});
    assert.equal(ok.status, 200); assert.equal((await ok.json()).role, 'staff');
    assert.equal((await attempt(env, {email: 'nv@shop.vn', password: 'sai'}, {ip: '10.0.2.2'})).status, 401);
  });
  it('mật khẩu tài khoản phụ không dùng được cho email khác', async () => {
    const salt = 's', pass_hash = await hashPassword('pw-cua-nv-123', salt);
    const env = mkEnv({}, (sql, a) => (/FROM admins/i.test(sql) && a[0] === 'nv@shop.vn') ? {id: 3, email: 'nv@shop.vn', pass_hash, salt, role: 'staff'} : undefined);
    assert.equal((await attempt(env, {email: OWNER.email, password: 'pw-cua-nv-123'}, {ip: '10.0.2.3'})).status, 401);
  });

  describe('chống đoán mật khẩu', () => {
    it('quá 6 lần sai/10 phút cho 1 email → 429 + Retry-After; kể cả nhập ĐÚNG sau đó cũng bị chặn', async () => {
      const env = mkEnv();
      for(let i = 1; i <= 6; i++) assert.equal((await attempt(env, bad, {ip: '10.1.0.' + i})).status, 401, 'lần ' + i);
      const blocked = await attempt(env, bad, {ip: '10.1.0.99'});
      assert.equal(blocked.status, 429); assert.ok(Number(blocked.headers.get('retry-after')) >= 1);
      assert.equal((await attempt(env, good, {ip: '10.1.0.98'})).status, 429, 'đúng mật khẩu nhưng đang bị khoá');
    });
    it('quá 8 lần/10 phút từ 1 IP (thử nhiều email khác nhau) → 429', async () => {
      const env = mkEnv();
      for(let i = 1; i <= 8; i++) assert.equal((await attempt(env, {email: `u${i}@x.vn`, password: 'x'}, {ip: '10.2.0.1'})).status, 401, 'lần ' + i);
      assert.equal((await attempt(env, {email: 'u9@x.vn', password: 'x'}, {ip: '10.2.0.1'})).status, 429);
    });
    it('đăng nhập đúng thì xoá bộ đếm của email', async () => {
      const env = mkEnv();
      for(let i = 1; i <= 5; i++) await attempt(env, bad, {ip: '10.3.0.' + i});
      assert.equal((await attempt(env, good, {ip: '10.3.1.1'})).status, 200);
      for(let i = 1; i <= 5; i++) assert.equal((await attempt(env, bad, {ip: '10.3.2.' + i})).status, 401, 'sau khi reset, lần ' + i);
    });
  });

  describe('đầu vào xấu', () => {
    it('gọi từ trang khác (Origin lạ) → 403', async () => assert.equal((await attempt(mkEnv(), good, {origin: 'https://evil.example', ip: '10.4.0.1'})).status, 403));
    it('không Origin (curl/bot) → 403', async () => assert.equal((await attempt(mkEnv(), good, {origin: '', ip: '10.4.0.2'})).status, 403));
    for(const [name, body] of [['JSON hỏng', '{khong-phai-json'], ['null', 'null'], ['mảng', '[]'], ['số', '123'], ['chuỗi', '"abc"']]){
      it('body ' + name + ' → 400, không 500', async () => assert.equal((await attempt(mkEnv(), body, {ip: '10.4.1.' + name.length})).status, 400));
    }
    it('email/mật khẩu sai kiểu (object, mảng) → 401, không 500', async () => {
      assert.equal((await attempt(mkEnv(), {email: {a: 1}, password: ['x']}, {ip: '10.4.2.1'})).status, 401);
      assert.equal((await attempt(mkEnv(), {}, {ip: '10.4.2.2'})).status, 401);
    });
    it('mật khẩu 100KB không làm treo, chỉ bị từ chối', async () => assert.equal((await attempt(mkEnv(), {email: OWNER.email, password: 'a'.repeat(100000)}, {ip: '10.4.3.1'})).status, 401));
    it('chuỗi SQL injection ở email → 401, không lỗi', async () => assert.equal((await attempt(mkEnv(), {email: "' OR 1=1 --", password: 'x'}, {ip: '10.4.3.2'})).status, 401));
    it('server chưa cấu hình secret → 500 có thông báo rõ', async () => {
      const res = await attempt(mkEnv({ADMIN_PASSWORD: undefined}), good, {ip: '10.4.4.1'});
      assert.equal(res.status, 500); assert.equal((await res.json()).error, 'server_not_configured');
    });
  });
});

describe('POST /api/logout', () => {
  it('xoá cookie phiên', async () => {
    const res = await logout();
    assert.equal(res.status, 200); assert.match(res.headers.get('set-cookie'), /Max-Age=0/);
  });
});
