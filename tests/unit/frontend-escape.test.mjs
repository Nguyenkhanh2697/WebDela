/* Chạy các hàm chống XSS trong js/api.js (dlEsc, dlJs, dlSafeURL) bằng cách nạp file vào sandbox.
   dlSanitizeHTML cần DOM thật (DOMParser) nên kiểm tra bằng tay: xem tests/TEST-PLAN.md, mục XSS. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = fs.readFileSync(fileURLToPath(new URL('../../js/api.js', import.meta.url)), 'utf8');
const ctx = vm.createContext({console});
vm.runInContext(src, ctx);
const {dlEsc, dlJs, dlSafeURL} = ctx;

describe('dlEsc — chèn làm chữ trong HTML / thuộc tính', () => {
  it('escape & < > " \' `', () => assert.equal(dlEsc(`&<>"'\``), '&amp;&lt;&gt;&quot;&#39;&#96;'));
  it('vô hiệu hoá thẻ script và onerror', () => {
    const out = dlEsc('<img src=x onerror="alert(1)"><script>alert(2)</script>');
    assert.ok(!/[<>"]/.test(out), out);
  });
  it('không thể thoát khỏi thuộc tính "…"', () => assert.ok(!dlEsc('x" onmouseover="alert(1)').includes('"')));
  it('null/undefined → rỗng; số 0 → "0"', () => { assert.equal(dlEsc(null), ''); assert.equal(dlEsc(undefined), ''); assert.equal(dlEsc(0), '0'); });
  it('giữ nguyên chữ có dấu và emoji', () => assert.equal(dlEsc('Đầm hoa 🌸'), 'Đầm hoa 🌸'));
  it('không escape hai lần khi gọi một lần', () => assert.equal(dlEsc('a&amp;b'), 'a&amp;amp;b'));
});

describe("dlJs — chèn vào onclick=\"fn('…')\"", () => {
  const payloads = ["'); alert(1);//", '"><img src=x onerror=alert(1)>', 'Đầm "hoa" \\ nhỏ', 'emoji 😀', 'xuống\ndòng\u2028', '</script><script>alert(1)</script>', "\\'); alert(1);//", '${alert(1)}', '`${1}`'];
  for(const p of payloads){
    it('an toàn: ' + JSON.stringify(p), () => {
      const out = dlJs(p);
      assert.match(out.replace(/\\x[0-9a-f]{2}|\\u[0-9a-f]{4}/g, ''), /^[\w\-./:?=#%~+@ ]*$/, 'còn ký tự nguy hiểm: ' + out);
    });
    it('giải mã lại đúng nguyên văn: ' + JSON.stringify(p), () => assert.equal(vm.runInNewContext("'" + dlJs(p) + "'"), p));
  }
  it('id thông thường (uuid) giữ nguyên', () => assert.equal(dlJs('3f2a9c1e-7b4d-4e8a-9c1d-2b3a4c5d6e7f'), '3f2a9c1e-7b4d-4e8a-9c1d-2b3a4c5d6e7f'));
});

describe('dlSafeURL — chỉ cho đường dẫn ảnh an toàn', () => {
  const ok = ['/media/products/images/a.jpg', 'images/a.png', 'images/ảnh đẹp.png', 'https://cdn.example.com/a.jpg', 'http://example.com/a.jpg', '/images/x.png?v=2'];
  const bad = ['javascript:alert(1)', ' JavaScript:alert(1)', 'JAVASCRIPT:alert(1)', 'java\tscript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'data:image/svg+xml;base64,PHN2Zz4=', 'vbscript:msgbox(1)',
    'file:///etc/passwd', 'blob:https://shop.vn/abc', '//evil.example/a.png', '\\\\evil\\a.png', '', '   ', null, undefined, ':', ':javascript'];
  for(const u of ok) it('cho qua: ' + u, () => assert.equal(dlSafeURL(u), u.trim()));
  for(const u of bad) it('chặn: ' + JSON.stringify(u), () => assert.equal(dlSafeURL(u), ''));
});
