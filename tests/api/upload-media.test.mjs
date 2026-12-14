import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost as upload } from '../../functions/api/upload.js';
import { onRequestGet as media } from '../../functions/media/[[path]].js';
import { mkEnv, loginCookie, req } from '../helpers/session.mjs';

const pad = (arr, n = 64) => { const a = new Uint8Array(n); a.set(arr); return a; };
const ascii = s => [...s].map(c => c.charCodeAt(0));
const JPEG = pad([0xFF, 0xD8, 0xFF, 0xE0]);
const MP4 = pad([0, 0, 0, 0x20, ...ascii('ftypisom')]);
const form = (bytes, name, type) => { const fd = new FormData(); fd.append('file', new File([bytes], name, {type})); return fd; };

function setup(){
  const puts = [], env = mkEnv({MEDIA: {put: async (key, stream, opts) => { puts.push({key, opts}); }}});
  return {env, puts};
}
async function send(env, fd, {cookie, origin} = {}){
  cookie = cookie === undefined ? await loginCookie(env) : cookie;
  return upload({request: req('/api/upload', {method: 'POST', body: fd, cookie, ...(origin !== undefined ? {origin} : {})}), env});
}

describe('POST /api/upload', () => {
  it('ảnh JPEG thật → lưu vào products/images, đuôi .jpg, Content-Type do server đặt', async () => {
    const {env, puts} = setup(), res = await send(env, form(JPEG, 'anh.jpg', 'image/jpeg'));
    assert.equal(res.status, 200); const j = await res.json();
    assert.match(j.key, /^products\/images\/\d+-[0-9a-f-]{36}\.jpg$/); assert.equal(j.url, '/media/' + j.key);
    assert.equal(puts[0].opts.httpMetadata.contentType, 'image/jpeg');
  });
  it('video MP4 thật → products/videos', async () => {
    const {env, puts} = setup(), res = await send(env, form(MP4, 'v.mp4', 'video/mp4'));
    assert.equal(res.status, 200); assert.match((await res.json()).key, /^products\/videos\/.*\.mp4$/); assert.equal(puts[0].opts.httpMetadata.contentType, 'video/mp4');
  });
  it('khai láo: file HTML đặt tên .jpg và gửi type image/jpeg → 415, không lưu', async () => {
    const {env, puts} = setup(), res = await send(env, form(new TextEncoder().encode('<html><script>alert(document.cookie)</script></html>'), 'evil.jpg', 'image/jpeg'));
    assert.equal(res.status, 415); assert.equal(puts.length, 0);
  });
  it('SVG chứa script → 415', async () => {
    const {env, puts} = setup(), res = await send(env, form(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'x.svg', 'image/svg+xml'));
    assert.equal(res.status, 415); assert.equal(puts.length, 0);
  });
  it('file chạy được (.js/.php/.exe) → 415', async () => {
    const {env} = setup();
    for(const [n, t, b] of [['a.js', 'text/javascript', 'alert(1);alert(2);alert(3)'], ['a.php', 'application/x-php', '<?php system($_GET[1]);?>'], ['a.exe', 'application/octet-stream', 'MZ\u0090\u0000\u0003\u0000\u0000\u0000\u0004\u0000\u0000\u0000']])
      assert.equal((await send(env, form(new TextEncoder().encode(b), n, t))).status, 415, n);
  });
  it('tên file kiểu path traversal không đi vào khoá lưu trữ', async () => {
    const {env, puts} = setup(); await send(env, form(JPEG, '../../../etc/passwd.jpg', 'image/jpeg'));
    assert.ok(!puts[0].key.includes('..') && !puts[0].key.includes('passwd'));
  });
  it('không có file → 400', async () => { const {env} = setup(), fd = new FormData(); fd.append('other', 'x'); assert.equal((await send(env, fd)).status, 400); });
  it('field "file" là chuỗi thay vì file → 400', async () => { const {env} = setup(), fd = new FormData(); fd.append('file', 'chỉ là chữ'); assert.equal((await send(env, fd)).status, 400); });
  it('body không phải multipart → 400, không 500', async () => {
    const {env} = setup(), cookie = await loginCookie(env);
    const res = await upload({request: req('/api/upload', {method: 'POST', body: 'abc', cookie, headers: {'content-type': 'text/plain'}}), env});
    assert.equal(res.status, 400);
  });
  it('chưa đăng nhập → 401', async () => { const {env} = setup(); assert.equal((await send(env, form(JPEG, 'a.jpg', 'image/jpeg'), {cookie: ''})).status, 401); });
  it('Origin lạ (CSRF) → 403', async () => { const {env, puts} = setup(); assert.equal((await send(env, form(JPEG, 'a.jpg', 'image/jpeg'), {origin: 'https://evil.example'})).status, 403); assert.equal(puts.length, 0); });
  it('tài khoản "sales" không được upload (cần staff)', async () => {
    const env = mkEnv({MEDIA: {put: async () => {}}}, (sql, a) => /FROM admins/i.test(sql) ? {id: 1, email: 'sales@shop.vn', pass_hash: 'abcdef0123456789', salt: 's', role: 'sales'} : undefined);
    const {createSessionCookie} = await import('../../functions/_lib/auth.js');
    const cookie = (await createSessionCookie(env, 'sales@shop.vn', 'abcdef012345')).split(';')[0];
    assert.equal((await send(env, form(JPEG, 'a.jpg', 'image/jpeg'), {cookie})).status, 403);
  });
});

/* ---- /media/<key> ---- */
function r2(size = 1000){
  const calls = [];
  return {calls, get: async (key, opts) => {
    calls.push({key, opts});
    if(key === 'khong-co') return null;
    return {body: 'BODY', size, range: opts && opts.range, httpEtag: '"e1"', writeHttpMetadata(h){ h.set('content-type', 'video/mp4'); }};
  }};
}
const getMedia = (MEDIA, path, headers = {}) => media({request: new Request('https://shop.vn/media/' + path.join('/'), {headers}), env: {MEDIA}, params: {path}});

describe('GET /media/*', () => {
  it('trả file kèm header an toàn và cache dài hạn', async () => {
    const res = await getMedia(r2(), ['products', 'images', 'a.jpg']);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.match(res.headers.get('content-security-policy'), /sandbox/); assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
    assert.match(res.headers.get('cache-control'), /immutable/); assert.equal(res.headers.get('accept-ranges'), 'bytes');
  });
  it('không tồn tại → 404', async () => assert.equal((await getMedia(r2(), ['khong-co'])).status, 404));
  it('khoá chứa ".." → 404, không đụng tới R2', async () => { const m = r2(); assert.equal((await getMedia(m, ['products', '..', 'secret'])).status, 404); assert.equal(m.calls.length, 0); });
  it('Range bytes=0-99 → 206 + Content-Range 0-99/1000', async () => {
    const m = r2(1000), res = await getMedia(m, ['v.mp4'], {range: 'bytes=0-99'});
    assert.equal(res.status, 206); assert.equal(res.headers.get('content-range'), 'bytes 0-99/1000'); assert.equal(res.headers.get('content-length'), '100');
    assert.deepEqual(m.calls[0].opts.range, {offset: 0, length: 100});
  });
  it('Range mở bytes=500- (Safari/iPhone hay gửi) → 206 tới cuối file', async () => {
    const res = await getMedia(r2(1000), ['v.mp4'], {range: 'bytes=500-'});
    assert.equal(res.status, 206); assert.equal(res.headers.get('content-range'), 'bytes 500-999/1000');
  });
  it('Range hậu tố bytes=-100 → 100 byte cuối', async () => {
    const m = r2(1000), res = await getMedia(m, ['v.mp4'], {range: 'bytes=-100'});
    assert.equal(res.status, 206); assert.equal(res.headers.get('content-range'), 'bytes 900-999/1000'); assert.deepEqual(m.calls[0].opts.range, {suffix: 100});
  });
  it('Range rác → bỏ qua, trả 200 nguyên file', async () => assert.equal((await getMedia(r2(), ['v.mp4'], {range: 'bytes=abc-xyz'})).status, 200));
});
