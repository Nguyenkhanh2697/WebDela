import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../../functions/_middleware.js';

const run = (path, {method = 'GET', origin} = {}) => {
  let reached = false;
  const request = new Request('https://shop.vn' + path, {method, headers: origin ? {origin} : {}});
  return onRequest({request, next: async () => { reached = true; return new Response('ok'); }}).then(res => ({res, reached}));
};

describe('chặn file nội bộ bị deploy lẫn vào web', () => {
  const blocked = ['/migration-add-admins.sql', '/schema.sql', '/MIGRATION-ADD-UTM.SQL', '/backups/sortorder-before-2026-11-28.json', '/backups/', '/tests/unit/guard.test.mjs', '/tests/TEST-PLAN.md', '/wrangler.toml', '/package.json', '/package-lock.json', '/deploy.sh',
    '/README.md', '/CLOUDFLARE-SETUP.md', '/docs/notes.md', '/.git/config', '/.gitignore', '/.wrangler/cache/wrangler-account.json', '/.DS_Store', '/_routes.json',
    '/migration-add-admins%2Esql', '/%62ackups/x.json', '/wrangler.toml/', '/schema.sql/'];
  for(const p of blocked) it('404: ' + p, async () => { const {res, reached} = await run(p); assert.equal(res.status, 404, p); assert.equal(reached, false, 'không được chạm tới file thật'); });

  it('đường dẫn bình thường đi tiếp', async () => {
    for(const p of ['/index.html', '/images/a.png', '/css/base.css', '/api/products', '/media/products/images/a.jpg', '/sitemap.xml', '/p/V38']) assert.equal((await run(p)).reached, true, p);
  });
  it('%xx hỏng → 400, KHÔNG sập (500)', async () => {
    const {res} = await run('/%E0%A4%A'); assert.equal(res.status, 400);
  });
});

describe('chống CSRF cho /api', () => {
  it('POST /api từ Origin khác → 403, không chạm handler', async () => { const {res, reached} = await run('/api/orders', {method: 'POST', origin: 'https://evil.example'}); assert.equal(res.status, 403); assert.equal(reached, false); });
  for(const m of ['PUT', 'PATCH', 'DELETE']) it(m + ' từ Origin khác → 403', async () => assert.equal((await run('/api/products/1', {method: m, origin: 'https://evil.example'})).res.status, 403));
  it('POST cùng Origin → đi tiếp', async () => assert.equal((await run('/api/orders', {method: 'POST', origin: 'https://shop.vn'})).reached, true));
  it('Origin giả tiền tố (shop.vn.evil.example) → 403', async () => assert.equal((await run('/api/orders', {method: 'POST', origin: 'https://shop.vn.evil.example'})).res.status, 403));
  it('Origin "null" → 403', async () => assert.equal((await run('/api/orders', {method: 'POST', origin: 'null'})).res.status, 403));
  it('GET không bị kiểm tra Origin', async () => assert.equal((await run('/api/products', {origin: 'https://other.example'})).reached, true));
  it('Origin khác ở ngoài /api (trang tĩnh) không bị chặn bởi quy tắc này', async () => assert.equal((await run('/media/a.jpg', {method: 'POST', origin: 'https://other.example'})).reached, true));
});

describe('header trả về', () => {
  it('luôn có nosniff + Referrer-Policy', async () => { const {res} = await run('/api/products'); assert.equal(res.headers.get('x-content-type-options'), 'nosniff'); assert.ok(res.headers.get('referrer-policy')); });
  for(const p of ['/api/me', '/api/orders', '/api/accounts', '/api/ai', '/api/gemini', '/api/image-edit', '/api/upload', '/api/translate', '/api/login', '/api/logout'])
    it('không cho cache: ' + p, async () => assert.equal((await run(p)).res.headers.get('cache-control'), 'no-store'));
  it('POST /api/* luôn no-store', async () => assert.equal((await run('/api/reviews', {method: 'POST', origin: 'https://shop.vn'})).res.headers.get('cache-control'), 'no-store'));
});
