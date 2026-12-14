import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { safeEqual, cleanText, sniffMedia, isSameOrigin, rateLimit, rateReset, clientIP, tooMany } from '../../functions/_lib/guard.js';
import { makeDB } from '../helpers/mock-db.mjs';

/* tạo 16 byte đầu của file từ chuỗi + số */
const head = (...parts) => { const a = new Uint8Array(16); let i = 0; for(const p of parts){ if(typeof p === 'string'){ for(const c of p) a[i++] = c.charCodeAt(0); } else a[i++] = p; } return a; };

describe('safeEqual (so sánh hằng thời gian)', () => {
  it('bằng nhau → true', () => assert.equal(safeEqual('abc', 'abc'), true));
  it('khác nội dung → false', () => assert.equal(safeEqual('abc', 'abd'), false));
  it('khác độ dài → false (cả khi một chuỗi là tiền tố của chuỗi kia)', () => { assert.equal(safeEqual('abc', 'abcd'), false); assert.equal(safeEqual('abcd', 'abc'), false); });
  it('null/undefined coi như chuỗi rỗng, không ném lỗi', () => { assert.equal(safeEqual(null, ''), true); assert.equal(safeEqual(undefined, 'x'), false); });
  it('chữ có dấu tiếng Việt và emoji', () => { assert.equal(safeEqual('Mật khẩu 🔐', 'Mật khẩu 🔐'), true); assert.equal(safeEqual('Mật khẩu 🔐', 'Mật khẩu 🔓'), false); });
});

describe('cleanText', () => {
  it('bỏ ký tự điều khiển và ký tự đảo chiều chữ (RTL override)', () => assert.equal(cleanText('a\u0000b\u0007c\u202Ed\u200Be'), 'abcde'));
  it('giữ xuống dòng và tab', () => assert.equal(cleanText('a\nb\tc'), 'a\nb\tc'));
  it('cắt khoảng trắng hai đầu và giới hạn độ dài', () => { assert.equal(cleanText('  xin chào  ', 100), 'xin chào'); assert.equal(cleanText('abcdef', 3), 'abc'); });
  it('null/undefined/số → chuỗi', () => { assert.equal(cleanText(null), ''); assert.equal(cleanText(undefined), ''); assert.equal(cleanText(123), '123'); });
  it('không đổi < > (việc escape làm ở nơi hiển thị)', () => assert.equal(cleanText('<b>x</b>'), '<b>x</b>'));
});

describe('sniffMedia (nhận diện ảnh/video theo nội dung)', () => {
  const ok = (h, type, kind) => { const r = sniffMedia(h); assert.ok(r, 'phải nhận ra ' + type); assert.equal(r.type, type); assert.equal(r.kind, kind); };
  it('JPEG', () => ok(head(0xFF, 0xD8, 0xFF, 0xE0), 'image/jpeg', 'images'));
  it('PNG', () => ok(head(0x89, 'PNG', 0x0D, 0x0A, 0x1A, 0x0A), 'image/png', 'images'));
  it('GIF', () => ok(head('GIF89a'), 'image/gif', 'images'));
  it('WEBP', () => ok(head('RIFF', 0, 0, 0, 0, 'WEBP'), 'image/webp', 'images'));
  it('HEIC (ảnh iPhone)', () => ok(head(0, 0, 0, 0x18, 'ftypheic'), 'image/heic', 'images'));
  it('MP4', () => ok(head(0, 0, 0, 0x20, 'ftypisom'), 'video/mp4', 'videos'));
  it('MOV (quay bằng iPhone)', () => ok(head(0, 0, 0, 0x14, 'ftypqt  '), 'video/quicktime', 'videos'));
  it('WEBM', () => ok(head(0x1A, 0x45, 0xDF, 0xA3), 'video/webm', 'videos'));
  it('HTML bị từ chối', () => assert.equal(sniffMedia(head('<!DOCTYPE html>')), null));
  it('SVG bị từ chối (có thể chứa script)', () => assert.equal(sniffMedia(head('<svg xmlns="http')), null));
  it('PHP/JS/EXE bị từ chối', () => { assert.equal(sniffMedia(head('<?php echo 1;?>')), null); assert.equal(sniffMedia(head('MZ', 0x90, 0, 3)), null); assert.equal(sniffMedia(head('alert(1);alert(2)')), null); });
  it('file quá ngắn bị từ chối', () => assert.equal(sniffMedia(new Uint8Array(5)), null));
  it('file rỗng bị từ chối', () => assert.equal(sniffMedia(new Uint8Array(0)), null));
});

describe('isSameOrigin', () => {
  const r = (headers) => new Request('https://shop.vn/api/orders', {method: 'POST', headers});
  it('Origin trùng host → true', () => assert.equal(isSameOrigin(r({origin: 'https://shop.vn'})), true));
  it('Origin khác host → false', () => assert.equal(isSameOrigin(r({origin: 'https://evil.example'})), false));
  it('Origin giống tiền tố nhưng khác host → false', () => assert.equal(isSameOrigin(r({origin: 'https://shop.vn.evil.example'})), false));
  it('Origin hỏng → false', () => assert.equal(isSameOrigin(r({origin: 'not a url'})   /* header HTTP chỉ nhận ký tự ASCII — chữ có dấu làm Request() lỗi trước khi tới code cần test */), false));
  it('Origin "null" (iframe sandbox) → false', () => assert.equal(isSameOrigin(r({origin: 'null'})), false));
  it('không Origin, Sec-Fetch-Site same-origin → true', () => assert.equal(isSameOrigin(r({'sec-fetch-site': 'same-origin'})), true));
  it('không Origin, Sec-Fetch-Site cross-site → false', () => assert.equal(isSameOrigin(r({'sec-fetch-site': 'cross-site'})), false));
  it('không Origin, không Sec-Fetch-Site (bot/curl) → false', () => assert.equal(isSameOrigin(r({})), false));
});

describe('clientIP / tooMany', () => {
  it('lấy IP từ CF-Connecting-IP, không tin X-Forwarded-For', () => {
    assert.equal(clientIP(new Request('https://a.vn', {headers: {'cf-connecting-ip': '1.2.3.4', 'x-forwarded-for': '6.6.6.6'}})), '1.2.3.4');
    assert.equal(clientIP(new Request('https://a.vn', {headers: {'x-forwarded-for': '6.6.6.6'}})), 'unknown');
  });
  it('tooMany trả 429 kèm Retry-After', async () => {
    const res = tooMany(42);
    assert.equal(res.status, 429); assert.equal(res.headers.get('retry-after'), '42');
    assert.equal((await res.json()).error, 'too_many_requests');
  });
});

describe('rateLimit', () => {
  it('cho tối đa N lần rồi chặn, báo thời gian chờ', async () => {
    const env = {DB: makeDB()};
    for(let i = 1; i <= 3; i++) assert.equal((await rateLimit(env, 'k', 3, 60)).ok, true, 'lần ' + i);
    const blocked = await rateLimit(env, 'k', 3, 60);
    assert.equal(blocked.ok, false);
    assert.ok(blocked.retry >= 1 && blocked.retry <= 60);
  });
  it('mỗi khoá đếm riêng', async () => {
    const env = {DB: makeDB()};
    for(let i = 0; i < 3; i++) await rateLimit(env, 'a', 3, 60);
    assert.equal((await rateLimit(env, 'a', 3, 60)).ok, false);
    assert.equal((await rateLimit(env, 'b', 3, 60)).ok, true);
  });
  it('hết cửa sổ thời gian thì đếm lại', async () => {
    const env = {DB: makeDB()}, real = Date.now;
    try{
      for(let i = 0; i < 4; i++) await rateLimit(env, 'w', 3, 60);
      Date.now = () => real() + 61000;
      assert.equal((await rateLimit(env, 'w', 3, 60)).ok, true);
    } finally { Date.now = real; }
  });
  it('rateReset xoá bộ đếm', async () => {
    const env = {DB: makeDB()};
    for(let i = 0; i < 4; i++) await rateLimit(env, 'r', 3, 60);
    await rateReset(env, 'r');
    assert.equal((await rateLimit(env, 'r', 3, 60)).ok, true);
  });
  it('D1 lỗi thì vẫn chặn bằng bộ nhớ tạm (không mở toang cửa)', async () => {
    const env = {DB: {prepare(){ throw new Error('D1 down'); }}};
    const key = 'fallback:' + Math.random();
    assert.equal((await rateLimit(env, key, 2, 60)).ok, true);
    assert.equal((await rateLimit(env, key, 2, 60)).ok, true);
    assert.equal((await rateLimit(env, key, 2, 60)).ok, false);
  });
});
