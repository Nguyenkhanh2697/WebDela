import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost, onRequestGet, onRequestPatch } from '../../functions/api/orders.js';
import { mkEnv, loginCookie, req } from '../helpers/session.mjs';

const PRODUCTS = {
  V38: {id: 'p-1', code: 'V38', name: 'Đầm hoa V38', price: 500000},
  S26: {id: 'p-2', code: 'S26', name: 'Set áo quần S26', price: 300000}
};

let fetchCalls, realFetch;
beforeEach(() => { fetchCalls = []; realFetch = globalThis.fetch; globalThis.fetch = async (url, opt) => { fetchCalls.push({url: String(url), body: opt && opt.body}); return new Response('ok'); }; });
afterEach(() => { globalThis.fetch = realFetch; });

/* env có DB giả biết sản phẩm, cài đặt giá và đơn trùng */
function shopEnv({settings = [], dupOrderNos = [], extra = {}} = {}){
  return mkEnv({GOOGLE_SHEET_WEBHOOK_URL: 'https://sheet.test/hook', ...extra}, (sql, args, mode) => {
    if(/FROM products WHERE/i.test(sql)){ const p = PRODUCTS[String(args[0]).toUpperCase()]; return p ? [p] : []; }
    if(/FROM site_content/i.test(sql)) return settings;
    if(/SELECT id FROM orders WHERE orderNo/i.test(sql)) return dupOrderNos.includes(args[0]) ? {id: 'old-id'} : null;
    return undefined;
  });
}
let seq = 0;
const order = (over = {}) => ({orderNo: 'DL' + (100000 + ++seq), name: 'Nguyễn Thị A', phone: '09012345' + String(10 + (seq % 80)), address: '12 Nguyễn Trãi, Phường 5, Hà Nội', note: '',
  items: [{pid: 'V38', color: 'Đen', size: 'M', qty: 2}], lang: 'vi', ...over});
const submit = (env, body, opts = {}) => onRequestPost({request: req('/api/orders', {method: 'POST', body, ip: '198.51.100.' + (++seq % 250), ...opts}), env});
const inserted = env => env.DB.inserted(/INSERT INTO orders/i);
const sheetPayload = () => JSON.parse(fetchCalls.find(c => /script\.google\.com|sheet\.test/.test(c.url)).body);

describe('POST /api/orders — đơn hợp lệ', () => {
  it('lưu đơn, trả ok + id', async () => {
    const env = shopEnv(), res = await submit(env, order());
    assert.equal(res.status, 200); const j = await res.json(); assert.equal(j.ok, true); assert.match(j.id, /^[0-9a-f-]{36}$/);
    assert.equal(inserted(env).length, 1);
  });
  it('GIÁ DO SERVER TÍNH: bỏ qua subtotal/price/total/discount khách gửi lên', async () => {
    const env = shopEnv();
    await submit(env, order({subtotal: 1, total: 1, discount: 999999, shippingFee: 0, items: [{pid: 'V38', color: 'Đen', size: 'M', qty: 2, price: 1, name: 'hàng giả'}]}));
    const args = inserted(env)[0].args, items = JSON.parse(args[6]);
    assert.equal(args[7], 1000000, 'subtotal = 2 × 500.000');
    assert.equal(items[0].price, 500000); assert.equal(items[0].name, 'Đầm hoa V38');
    const p = sheetPayload(); assert.equal(p.shippingFee, 30000); assert.equal(p.discount, 0); assert.equal(p.total, 1030000);
  });
  it('mua từ 3 sản phẩm: giảm 5% + miễn phí ship', async () => {
    const env = shopEnv(); await submit(env, order({items: [{pid: 'V38', color: 'Đen', size: 'M', qty: 2}, {pid: 'S26', color: 'Be', size: 'S', qty: 1}]}));
    const p = sheetPayload(); // 2×500k + 300k = 1.300.000
    assert.equal(p.subtotal, 1300000); assert.equal(p.discount, 65000); assert.equal(p.shippingFee, 0); assert.equal(p.total, 1235000);
  });
  it('mã sản phẩm không phân biệt hoa thường', async () => {
    const env = shopEnv(); assert.equal((await submit(env, order({items: [{pid: 'v38', color: 'Đen', size: 'M', qty: 1}]}))).status, 200);
  });
  it('dùng cài đặt phí ship/ưu đãi admin đã chỉnh (site_content)', async () => {
    const env = shopEnv({settings: [{key: 'set.ship_fee', value: '45000'}, {key: 'set.discount_pct', value: '10'}, {key: 'set.discount_qty', value: '2'}, {key: 'set.free_ship_qty', value: '10'}]});
    await submit(env, order());
    const p = sheetPayload(); assert.equal(p.discount, 100000); assert.equal(p.shippingFee, 45000); assert.equal(p.total, 945000);
  });
  it('gửi sang Google Sheet theo biến môi trường, kèm secret nếu có', async () => {
    const env = shopEnv({extra: {GOOGLE_SHEET_WEBHOOK_URL: 'https://sheet.test/hook', GOOGLE_SHEET_WEBHOOK_SECRET: 'tok'}});
    await submit(env, order());
    const c = fetchCalls.find(x => x.url === 'https://sheet.test/hook'); assert.ok(c, 'phải gọi webhook mới'); assert.equal(JSON.parse(c.body).secret, 'tok');
    assert.ok(!fetchCalls.some(x => /AKfycb/.test(x.url)), 'không còn gọi URL cũ khi đã đặt biến');
  });
  it('báo Telegram khi có token', async () => {
    const env = shopEnv({extra: {TELEGRAM_BOT_TOKEN: 'T0KEN', TELEGRAM_CHAT_ID: '1,2'}});
    await submit(env, order());
    assert.equal(fetchCalls.filter(c => /api\.telegram\.org\/botT0KEN\/sendMessage/.test(c.url)).length, 2);
  });
  it('xuống dòng ghi chú được giữ, ký tự điều khiển bị bỏ, chuỗi quá dài bị cắt', async () => {
    const env = shopEnv(); await submit(env, order({name: 'A\u0000B\u202Ec', note: 'dòng 1\ndòng 2' + 'x'.repeat(5000), address: 'Số 1 ' + 'y'.repeat(900)}));
    const a = inserted(env)[0].args; assert.equal(a[2], 'ABc'); assert.ok(a[5].startsWith('dòng 1\ndòng 2')); assert.ok(a[5].length <= 500); assert.ok(a[4].length <= 300);
  });
  it('số lượng thập phân được làm tròn xuống', async () => {
    const env = shopEnv(); await submit(env, order({items: [{pid: 'V38', color: 'Đen', size: 'M', qty: 1.9}]}));
    assert.equal(inserted(env)[0].args[7], 500000);
  });
});

describe('POST /api/orders — từ chối đơn xấu (400)', () => {
  const rejected = (name, body) => it(name, async () => { const env = shopEnv(), res = await submit(env, body); assert.equal(res.status, 400, name); assert.equal(inserted(env).length, 0, 'không được lưu'); });
  rejected('tên 1 ký tự', order({name: 'A'}));
  rejected('thiếu tên', order({name: undefined}));
  rejected('số điện thoại thiếu số', order({phone: '090123456'}));
  rejected('số điện thoại có chữ', order({phone: '09012345ab'}));
  rejected('số điện thoại nước ngoài', order({phone: '+14155550123'}));
  rejected('địa chỉ quá ngắn', order({address: 'abc'}));
  rejected('giỏ hàng rỗng', order({items: []}));
  rejected('items không phải mảng', order({items: 'V38'}));
  rejected('31 dòng sản phẩm', order({items: Array.from({length: 31}, () => ({pid: 'V38', color: 'Đen', size: 'M', qty: 1}))}));
  rejected('số lượng 0', order({items: [{pid: 'V38', color: 'Đen', size: 'M', qty: 0}]}));
  rejected('số lượng âm', order({items: [{pid: 'V38', color: 'Đen', size: 'M', qty: -3}]}));
  rejected('số lượng 100', order({items: [{pid: 'V38', color: 'Đen', size: 'M', qty: 100}]}));
  rejected('số lượng là chữ', order({items: [{pid: 'V38', color: 'Đen', size: 'M', qty: 'nhiều'}]}));
  rejected('số lượng NaN/Infinity', order({items: [{pid: 'V38', color: 'Đen', size: 'M', qty: Infinity}]}));
  rejected('sản phẩm không tồn tại', order({items: [{pid: 'KHONGCO', color: 'Đen', size: 'M', qty: 1}]}));
  rejected('pid là object', order({items: [{pid: {$ne: 1}, color: 'Đen', size: 'M', qty: 1}]}));
  it('body không phải JSON → 400', async () => assert.equal((await submit(shopEnv(), '{hỏng')).status, 400));
  for(const b of ['null', '[]', '123', '"x"']) it('body ' + b + ' → 400', async () => assert.equal((await submit(shopEnv(), b)).status, 400));
  it('pid là chuỗi SQL injection → coi như không tìm thấy, 400', async () => assert.equal((await submit(shopEnv(), order({items: [{pid: "'; DROP TABLE orders;--", color: 'a', size: 'b', qty: 1}]}))).status, 400));
});

describe('POST /api/orders — chống lạm dụng', () => {
  it('Origin lạ → 403', async () => assert.equal((await submit(shopEnv(), order(), {origin: 'https://evil.example'})).status, 403));
  it('không Origin và không Sec-Fetch-Site (bot) → 403', async () => assert.equal((await submit(shopEnv(), order(), {origin: ''})).status, 403));
  it('Sec-Fetch-Site: same-origin (không Origin) → được', async () => assert.equal((await submit(shopEnv(), order(), {origin: '', headers: {'sec-fetch-site': 'same-origin'}})).status, 200));
  it('1 IP: đơn thứ 9 trong 10 phút → 429', async () => {
    const env = shopEnv();
    for(let i = 1; i <= 8; i++) assert.equal((await submit(env, order({phone: '0911000' + String(100 + i)}), {ip: '192.0.2.50'})).status, 200, 'đơn ' + i);
    const res = await submit(env, order({phone: '0911000999'}), {ip: '192.0.2.50'});
    assert.equal(res.status, 429); assert.ok(res.headers.get('retry-after'));
  });
  it('1 số điện thoại: đơn thứ 5 trong 1 giờ → 429 (dù đổi IP)', async () => {
    const env = shopEnv();
    for(let i = 1; i <= 4; i++) assert.equal((await submit(env, order({phone: '0922333444'}), {ip: '192.0.2.' + (60 + i)})).status, 200, 'đơn ' + i);
    assert.equal((await submit(env, order({phone: '0922333444'}), {ip: '192.0.2.99'})).status, 429);
  });
  it('gửi trùng mã đơn → ok + duplicate, KHÔNG lưu thêm, KHÔNG lộ id nội bộ, không bắn lại Sheet', async () => {
    const env = shopEnv({dupOrderNos: ['DL777777']});
    const res = await submit(env, order({orderNo: 'DL777777'})), j = await res.json();
    assert.equal(res.status, 200); assert.equal(j.duplicate, true); assert.equal('id' in j, false);
    assert.equal(inserted(env).length, 0); assert.equal(fetchCalls.length, 0);
  });
  it('mã đơn có ký tự lạ bị thay bằng mã server tự sinh', async () => {
    const env = shopEnv(); await submit(env, order({orderNo: '<script>alert(1)</script>'}));
    assert.match(inserted(env)[0].args[1], /^DL\d{6}$/);
  });
});

describe('GET/PATCH /api/orders — chỉ admin', () => {
  it('GET không đăng nhập → 401', async () => assert.equal((await onRequestGet({request: req('/api/orders'), env: shopEnv()})).status, 401));
  it('PATCH không đăng nhập → 401', async () => assert.equal((await onRequestPatch({request: req('/api/orders', {method: 'PATCH', body: {ids: ['a'], status: 'done'}}), env: shopEnv()})).status, 401));
  it('PATCH body null/trạng thái lạ → 400, không 500', async () => {
    const env = shopEnv(), cookie = await loginCookie(env);
    const p = body => onRequestPatch({request: req('/api/orders', {method: 'PATCH', body, cookie}), env});
    assert.equal((await p('null')).status, 400);
    assert.equal((await p({ids: ['a'], status: 'hack'})).status, 400);
    assert.equal((await p({ids: [], status: 'done'})).status, 400);
    assert.equal((await p({ids: ['a']})).status, 400);
  });
  it('PATCH chỉ xử lý tối đa 90 id (giới hạn tham số của D1)', async () => {
    const env = shopEnv(), cookie = await loginCookie(env);
    await onRequestPatch({request: req('/api/orders', {method: 'PATCH', body: {ids: Array.from({length: 300}, (_, i) => 'id' + i), status: 'done'}, cookie}), env});
    const q = env.DB.log.find(l => /SELECT id, status, callCount/.test(l.sql)); assert.ok(q); assert.equal(q.args.length, 90);
  });
});
