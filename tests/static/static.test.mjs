/* Kiểm tra TĨNH toàn dự án (không cần trình duyệt, không cần mạng): tham chiếu hỏng, id trùng, hàm onclick không tồn tại,
   thiếu bản dịch, lệch DB, quên kiểm tra quyền, lộ bí mật... Mỗi test lỗi sẽ in rõ NÓ NẰM Ở ĐÂU. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = p => fs.existsSync(path.join(ROOT, p));
const SKIP_DIRS = new Set(['node_modules', '.git', '.wrangler', 'images', 'tests', 'backups']);
function walk(dir = '', exts = null){
  const out = [];
  for(const e of fs.readdirSync(path.join(ROOT, dir), {withFileTypes: true})){
    const rel = path.posix.join(dir, e.name);
    if(e.isDirectory()){ if(!SKIP_DIRS.has(e.name)) out.push(...walk(rel, exts)); }
    else if(!exts || exts.includes(path.extname(e.name).toLowerCase())) out.push(rel);
  }
  return out;
}
const HTML = ['index.html', '404.html', 'admin.html'].filter(exists);
const JS = walk('js', ['.js']);
const lines = (txt, idx) => txt.slice(0, idx).split('\n').length;

describe('tham chiếu file', () => {
  it('mọi css/js/ảnh nhắc trong HTML đều có thật trên đĩa', () => {
    const missing = [];
    for(const f of HTML) for(const m of read(f).matchAll(/(?:src|href)="((?:css|js|images)\/[^"?#]+)/g)) if(!exists(m[1])) missing.push(`${f}: ${m[1]}`);
    assert.deepEqual(missing, []);
  });
  it('mọi file trong js/ và css/ đều được trang nào đó nạp (không file mồ côi)', () => {
    const all = HTML.map(read).join('\n');
    const orphans = [...JS, ...walk('css', ['.css'])].filter(f => !all.includes(path.posix.basename(f)));
    assert.deepEqual(orphans, [], 'file không ai nạp: có thể xoá hoặc quên thêm <script>/<link>');
  });
});

describe('HTML', () => {
  for(const f of HTML) it(`${f}: không trùng id (tính ngoài <script>)`, () => {
    const html = read(f).replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '');
    const seen = new Map(), dup = [];
    for(const m of html.matchAll(/\sid="([^"]+)"/g)){ if(m[1].includes('${')) continue; if(seen.has(m[1])) dup.push(m[1]); seen.set(m[1], 1); }
    assert.deepEqual([...new Set(dup)], []);
  });
  it('admin: mỗi mục menu có khối view-… và có tiêu đề trong VIEW_TITLES', () => {
    const html = read('admin.html'), titles = (html.match(/const VIEW_TITLES = \{([^}]*)\}/) || [])[1] || '';
    const bad = [];
    for(const m of html.matchAll(/class="a-nav-item"[^>]*data-view="([^"]+)"/g)){
      if(!html.includes(`id="view-${m[1]}"`)) bad.push(`menu "${m[1]}" thiếu <div id="view-${m[1]}">`);
      if(!new RegExp(`\\b${m[1]}\\s*:`).test(titles)) bad.push(`VIEW_TITLES thiếu "${m[1]}"`);
    }
    assert.deepEqual(bad, []);
  });
  it('index.html: có lang, viewport, title, description', () => {
    const h = read('index.html');
    for(const re of [/<html[^>]*\slang=/, /<meta[^>]+name="viewport"/, /<title>[^<]+<\/title>/, /<meta[^>]+name="description"/]) assert.match(h, re, String(re));
  });
});

describe('onclick gọi hàm có tồn tại không', () => {
  const BUILTIN = new Set(['if', 'for', 'while', 'switch', 'return', 'function', 'typeof', 'new', 'void', 'confirm', 'alert', 'prompt', 'fbq', 'setTimeout', 'parseInt', 'parseFloat', 'Number', 'String', 'Boolean', 'isNaN', 'encodeURIComponent', 'decodeURIComponent', 'Math', 'Array', 'Object', 'JSON', 'Date', 'Image', 'Promise', 'FormData', 'Set', 'Map', 'Error']);
  const files = [...HTML, ...JS];
  const defined = new Set();
  for(const f of files){
    const t = read(f);
    for(const m of t.matchAll(/function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/g)) defined.add(m[1]);
    for(const m of t.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g)) defined.add(m[1]);
    for(const m of t.matchAll(/(?:window|globalThis)\.([A-Za-z_$][\w$]*)\s*=/g)) defined.add(m[1]);
    for(const m of t.matchAll(/^\s*([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?function/gm)) defined.add(m[1]);
  }
  it('mọi hàm gọi trong onclick/onchange/oninput… đều được định nghĩa ở đâu đó', () => {
    const missing = new Map();
    for(const f of files){
      const t = read(f);
      for(const m of t.matchAll(/\son(?:click|change|input|submit|keydown|keyup|blur|focus|dblclick)\s*=\s*"([^"]*)"/g)){
        const body = m[1].replace(/\$\{[^}]*\}/g, '0').replace(/'[^']*'/g, "''");
        for(const c of body.matchAll(/(?:^|[;\s(!&|,])([A-Za-z_$][\w$]*)\s*\(/g)){
          const name = c[1]; if(BUILTIN.has(name) || defined.has(name)) continue;
          if(!missing.has(name)) missing.set(name, `${f}:${lines(t, m.index)}`);
        }
      }
    }
    assert.deepEqual([...missing].map(([n, w]) => `${n}()  ← ${w}`), []);
  });
});

describe('đa ngôn ngữ (js/i18n.js)', () => {
  let I18N = null, loadErr = '';
  try{
    const ctx = vm.createContext({console, document: {documentElement: {}, querySelectorAll: () => [], getElementById: () => null}, localStorage: {getItem: () => null, setItem(){}}, window: {}, navigator: {language: 'vi'}, CONFIG: {}});
    vm.runInContext(read('js/i18n.js') + '\n;globalThis.__I18N = I18N;', ctx);
    I18N = ctx.__I18N;
  }catch(e){ loadErr = e.message; }

  it('nạp được i18n.js ở ngoài trình duyệt', t => { if(!I18N) assert.fail('Không nạp được: ' + loadErr); });
  it('tiếng Anh có đủ khoá như tiếng Việt (thiếu thì khách xem bản EN sẽ thấy chữ Việt)', t => {
    if(!I18N) return t.skip('không nạp được i18n');
    const vi = Object.keys(I18N.vi), en = new Set(Object.keys(I18N.en));
    assert.deepEqual(vi.filter(k => !en.has(k)), [], 'thiếu bản EN');
  });
  it('tiếng Việt có đủ khoá như tiếng Anh', t => {
    if(!I18N) return t.skip('không nạp được i18n');
    const vi = new Set(Object.keys(I18N.vi));
    assert.deepEqual(Object.keys(I18N.en).filter(k => !vi.has(k)), []);
  });
  it('không có bản dịch rỗng', t => {
    if(!I18N) return t.skip('không nạp được i18n');
    const empty = []; for(const l of ['vi', 'en']) for(const [k, v] of Object.entries(I18N[l])) if(typeof v === 'string' && !v.trim()) empty.push(`${l}.${k}`);
    assert.deepEqual(empty, []);
  });
  it('mọi data-i18n* trong index.html đều có khoá', t => {
    if(!I18N) return t.skip('không nạp được i18n');
    const html = read('index.html'), missing = new Set();
    for(const m of html.matchAll(/data-i18n(?:-title|-placeholder|-html)?="([^"]+)"/g)) if(!(m[1] in I18N.vi)) missing.add(m[1]);
    assert.deepEqual([...missing], []);
  });
  it("mọi t('khoá') trong js/ đều có khoá", t => {
    if(!I18N) return t.skip('không nạp được i18n');
    const missing = new Map();
    for(const f of JS){ const tx = read(f); for(const m of tx.matchAll(/\bt\('([A-Za-z0-9_]+)'\)/g)) if(!(m[1] in I18N.vi) && !missing.has(m[1])) missing.set(m[1], `${f}:${lines(tx, m.index)}`); }
    assert.deepEqual([...missing].map(([k, w]) => `${k} ← ${w}`), []);
  });
});

describe('id dùng trong code có tồn tại trong giao diện', () => {
  const adminIds = new Set([...read('admin.html').matchAll(/\sid="([^"$]+)"/g)].map(m => m[1]));
  function check(file, extraDefined = []){
    const tx = read(file), defined = new Set([...adminIds, ...extraDefined]);
    for(const m of tx.matchAll(/\sid="([^"]+)"/g)){ const id = m[1]; if(id.includes('${k}')){ defined.add(id.replace('${k}', 'img')); defined.add(id.replace('${k}', 'vid')); } else if(!id.includes('${')) defined.add(id); }
    const used = new Map();
    for(const m of tx.matchAll(/\$\('([A-Za-z0-9_]+)'\)/g)) if(!defined.has(m[1]) && !used.has(m[1])) used.set(m[1], lines(tx, m.index));
    return [...used].map(([id, l]) => `${file}:${l} dùng $('${id}') nhưng không có phần tử id="${id}"`);
  }
  it('js/photo-editor.js', () => assert.deepEqual(check('js/photo-editor.js', ['peRoot']), []));
  it('js/ai-studio.js', () => assert.deepEqual(check('js/ai-studio.js'), []));
});

describe('hồi quy XSS: dữ liệu khách/đánh giá phải được escape khi chèn vào HTML', () => {
  const RAW = /\$\{(?:r|rv|review)\.(?:name|text|variant|sellerReply|avatar)\}/;
  for(const f of ['js/home.js', 'js/product-detail.js', 'js/order.js', 'admin.html']) it(`${f}: không còn \${r.name|text|variant|sellerReply|avatar} thô`, () => {
    const tx = read(f), m = RAW.exec(tx); assert.equal(m, null, m ? `${f}:${lines(tx, m.index)} ${m[0]}` : '');
  });
  it('trang cảm ơn: tên/màu/size sản phẩm đi qua dlEsc', () => assert.ok(/dlEsc\(it\.name\)/.test(read('js/order.js'))));
  it('js/api.js có đủ dlEsc, dlJs, dlSafeURL, dlSanitizeHTML', () => { const t = read('js/api.js'); for(const n of ['dlEsc', 'dlJs', 'dlSafeURL', 'dlSanitizeHTML']) assert.ok(new RegExp(`function ${n}\\(`).test(t), n); });
  it('home.js: nội dung admin sửa (page.*, hero_title) đi qua dlSanitizeHTML', () => { const t = read('js/home.js'); assert.match(t, /innerHTML = dlSanitizeHTML\(v\)/); assert.match(t, /dlSanitizeHTML\(c\.hero_title\)/); });
});

describe('API: bảo mật', () => {
  const API_FILES = walk('functions/api', ['.js']);
  /* handler cố ý công khai: "tệp:Phương thức" */
  const PUBLIC = new Set(['functions/api/login.js:Post', 'functions/api/logout.js:Post', 'functions/api/orders.js:Post', 'functions/api/products.js:Get', 'functions/api/site-content.js:Get']);

  it('mọi handler ghi/đọc nhạy cảm đều gọi requireAdmin hoặc verifySession (trừ danh sách công khai)', () => {
    const bad = [];
    for(const f of API_FILES){
      const tx = read(f), parts = tx.split(/(?=export async function onRequest)/).slice(1);
      for(const p of parts){
        const method = (p.match(/^export async function onRequest(\w+)/) || [])[1];
        if(PUBLIC.has(`${f}:${method}`)) continue;
        if(!/requireAdmin\(|verifySession\(/.test(p)) bad.push(`${f}: onRequest${method} không kiểm tra đăng nhập`);
      }
    }
    assert.deepEqual(bad, []);
  });
  it('handler công khai ghi dữ liệu (đơn hàng, đăng nhập) có kiểm tra Origin và giới hạn tần suất', () => {
    for(const f of ['functions/api/orders.js', 'functions/api/login.js']){ const t = read(f); assert.match(t, /isSameOrigin\(/, f + ' thiếu isSameOrigin'); assert.match(t, /rateLimit\(/, f + ' thiếu rateLimit'); }
  });
  it('mọi API tốn tiền (AI, ảnh, dịch, upload) có rateLimit', () => {
    for(const f of ['ai', 'gemini', 'image-edit', 'translate', 'upload']) assert.match(read(`functions/api/${f}.js`), /rateLimit\(/, f);
  });
  it('mọi SQL đều dùng bind(), không nối chuỗi từ biến vào câu lệnh', () => {
    const bad = [];
    for(const f of [...API_FILES, 'functions/_lib/auth.js', 'functions/_lib/guard.js', 'functions/p/[code].js', 'functions/sitemap.xml.js']){
      if(!exists(f)) continue;
      const tx = read(f);
      for(const m of tx.matchAll(/prepare\(\s*(`[^`]*`|'[^']*'|"[^"]*")\s*([^\s])/g)){
        if(m[2] === '+') bad.push(`${f}:${lines(tx, m.index)} nối chuỗi vào SQL bằng +`);
        const sql = m[1]; const interp = [...sql.matchAll(/\$\{([^}]*)\}/g)].map(x => x[1]).filter(x => !/^ids\.map\(\(\)\s*=>\s*'\?'\)\.join\(','\)$/.test(x.trim()));
        if(interp.length) bad.push(`${f}:${lines(tx, m.index)} nối biến vào SQL: \${${interp[0]}}`);
      }
    }
    assert.deepEqual(bad, []);
  });
  it('mọi tên biến môi trường dùng trong functions/ đều nằm trong danh sách đã biết (chống gõ sai tên secret)', () => {
    const KNOWN = new Set(['DB', 'MEDIA', 'AI', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'ADMIN_SESSION_SECRET', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID', 'ANTHROPIC_API_KEY', 'GEMINI_API_KEY', 'GEMINI_TEXT_MODEL', 'GEMINI_IMAGE_MODEL', 'GEMINI_VIDEO_MODEL', 'GOOGLE_SHEET_WEBHOOK_URL', 'GOOGLE_SHEET_WEBHOOK_SECRET']);
    const unknown = new Map();
    for(const f of walk('functions', ['.js'])){ const tx = read(f); for(const m of tx.matchAll(/\benv\.([A-Z][A-Z0-9_]+)/g)) if(!KNOWN.has(m[1]) && !unknown.has(m[1])) unknown.set(m[1], `${f}:${lines(tx, m.index)}`); }
    assert.deepEqual([...unknown].map(([k, w]) => `${k} ← ${w}`), []);
  });
  it('wrangler.toml khai báo đủ binding mà code dùng (DB, MEDIA, AI)', () => { const t = read('wrangler.toml'); for(const b of ['DB', 'MEDIA', 'AI']) assert.match(t, new RegExp(`binding\\s*=\\s*"${b}"`), b); });
});

describe('cấu hình triển khai', () => {
  it('_headers có đủ header bảo mật', () => {
    const h = read('_headers');
    for(const s of ['X-Content-Type-Options: nosniff', 'X-Frame-Options: DENY', 'Referrer-Policy:', 'Content-Security-Policy:', "frame-ancestors 'none'", 'Permissions-Policy:', 'Strict-Transport-Security:']) assert.ok(h.includes(s), 'thiếu ' + s);
    assert.match(h, /\/admin\.html[\s\S]*X-Robots-Tag: noindex/);
  });
  it('_routes.json hợp lệ và phủ mọi thư mục/tệp route trong functions/', () => {
    const r = JSON.parse(read('_routes.json')), inc = new Set(r.include);
    assert.equal(r.version, 1); assert.ok(r.include.length <= 100);
    const need = [];
    for(const e of fs.readdirSync(path.join(ROOT, 'functions'), {withFileTypes: true})){
      if(e.name.startsWith('_')) continue;
      need.push(e.isDirectory() ? `/${e.name}/*` : '/' + e.name.replace(/\.js$/, ''));
    }
    assert.deepEqual(need.filter(n => !inc.has(n)), [], 'route chưa được đưa vào _routes.json → hàm sẽ KHÔNG chạy');
  });
  it('_routes.json phủ các file nội bộ mà middleware chặn (nếu không, middleware không chạy ở các đường dẫn đó)', () => {
    const inc = new Set(JSON.parse(read('_routes.json')).include);
    for(const p of ['/backups/*', '/tests/*', '/*.sql', '/*.md', '/wrangler.toml', '/package.json', '/package-lock.json', '/deploy.sh', '/.wrangler/*', '/.git/*', '/.DS_Store', '/.gitignore', '/_routes.json']) assert.ok(inc.has(p), 'thiếu ' + p);
  });
  it('robots.txt chặn /admin.html và /api/', () => { const t = read('robots.txt'); assert.match(t, /Disallow:\s*\/admin\.html/); assert.match(t, /Disallow:\s*\/api\//); });
  it('deploy.sh chạy với --branch production', () => assert.match(read('deploy.sh'), /--branch production/));
  it('mọi file migration có trong thư mục gốc đều chạy lại được (IF NOT EXISTS hoặc ALTER đơn giản)', () => {
    const risky = walk('', ['.sql']).filter(f => f.startsWith('migration-') && /\bCREATE TABLE\b(?![\s\S]{0,20}IF NOT EXISTS)/i.test(read(f)));
    assert.deepEqual(risky, [], 'CREATE TABLE không có IF NOT EXISTS: chạy lần 2 sẽ lỗi');
  });
});

describe('khớp giữa code và cơ sở dữ liệu (schema.sql + migration-*.sql)', () => {
  const sqlFiles = walk('', ['.sql']), sql = sqlFiles.map(read).join('\n');
  const tables = new Map();   // tên bảng → Set cột
  for(const m of sql.matchAll(/CREATE TABLE(?:\s+IF NOT EXISTS)?\s+(\w+)\s*\(([\s\S]*?)\n?\)\s*;/gi)){
    const cols = tables.get(m[1]) || new Set();
    for(const line of m[2].split(/,\s*\n|\n/)){ const c = line.trim().match(/^([A-Za-z_]\w*)\s+\w+/); if(c && !/^(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT|KEY)$/i.test(c[1])) cols.add(c[1]); }
    tables.set(m[1], cols);
  }
  for(const m of sql.matchAll(/ALTER TABLE\s+(\w+)\s+ADD COLUMN\s+(?:IF NOT EXISTS\s+)?(\w+)/gi)){ if(!tables.has(m[1])) tables.set(m[1], new Set()); tables.get(m[1]).add(m[2]); }
  tables.set('rate_limits', new Set(['k', 'n', 'reset_at']));   // tạo lúc chạy, xem functions/_lib/guard.js

  const fn = walk('functions', ['.js']);
  it('mọi bảng mà code truy vấn đều được tạo trong schema/migration', () => {
    const bad = new Map();
    for(const f of fn){ const tx = read(f); for(const m of tx.matchAll(/\b(?:FROM|INTO|UPDATE|JOIN)\s+([a-z_]+)\b/g)){ const t = m[1]; if(['select', 'set', 'the'].includes(t)) continue; if(/prepare\(/.test(tx.slice(Math.max(0, m.index - 400), m.index)) && !tables.has(t) && !bad.has(t)) bad.set(t, `${f}:${lines(tx, m.index)}`); } }
    assert.deepEqual([...bad].map(([t, w]) => `${t} ← ${w}`), []);
  });
  it('mọi cột trong INSERT/UPDATE của code đều có trong schema/migration (quên chạy migration = lỗi 500 trên web thật)', () => {
    const bad = [];
    for(const f of fn){
      const tx = read(f);
      for(const m of tx.matchAll(/INSERT INTO\s+(\w+)\s*\(([^)]*)\)/gi)){
        const cols = tables.get(m[1]); if(!cols) continue;
        for(const c of m[2].split(',').map(s => s.trim()).filter(Boolean)) if(!cols.has(c)) bad.push(`${f}: INSERT ${m[1]}.${c}`);
      }
      for(const m of tx.matchAll(/UPDATE\s+(\w+)\s+SET\s+([\s\S]*?)\s+WHERE/gi)){
        const cols = tables.get(m[1]); if(!cols) continue;
        for(const c of m[2].matchAll(/(?:^|,)\s*(\w+)\s*=/g)) if(!cols.has(c[1])) bad.push(`${f}: UPDATE ${m[1]}.${c[1]}`);
      }
    }
    assert.deepEqual([...new Set(bad)], []);
  });
});

describe('không lộ bí mật trong mã nguồn', () => {
  const SECRET = [[/AIza[0-9A-Za-z_\-]{35}/, 'khoá Google API'], [/sk-ant-[A-Za-z0-9_\-]{20,}/, 'khoá Anthropic'], [/\b\d{8,10}:[A-Za-z0-9_-]{35}\b/, 'token bot Telegram'],
    [/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, 'khoá riêng tư'], [/ghp_[A-Za-z0-9]{36}/, 'token GitHub'], [/\bAKIA[0-9A-Z]{16}\b/, 'khoá AWS']];
  const files = walk('', ['.js', '.html', '.css', '.md', '.json', '.toml', '.sh', '.sql', '.txt', '.mjs']).filter(f => f !== 'package-lock.json');
  it('không có khoá API/token nằm trong file', () => {
    const found = [];
    for(const f of files){ const tx = read(f); for(const [re, what] of SECRET){ const m = re.exec(tx); if(m) found.push(`${f}:${lines(tx, m.index)} ${what}`); } }
    assert.deepEqual(found, []);
  });
  it('không có mật khẩu gán cứng kiểu password = "…"', () => {
    const found = [];
    for(const f of files.filter(x => /^(js|functions)\//.test(x))){ const tx = read(f); for(const m of tx.matchAll(/\b(?:password|passwd|secret|api_?key)\s*[:=]\s*['"][^'"\s]{8,}['"]/gi)) found.push(`${f}:${lines(tx, m.index)} ${m[0].slice(0, 40)}`); }
    assert.deepEqual(found, []);
  });
  it('URL webhook Google Sheet không nằm trong code (nên chuyển sang secret GOOGLE_SHEET_WEBHOOK_URL)', {todo: 'đặt secret GOOGLE_SHEET_WEBHOOK_URL rồi xoá LEGACY_SHEET_WEBHOOK_URL trong functions/api/orders.js'}, () => {
    assert.ok(!/script\.google\.com\/macros\/s\/AKfycb/.test(read('functions/api/orders.js')));
  });
  it('script bên thứ ba có SRI hoặc tự host', {todo: 'Lottie / xlsx / Chart.js đang nạp từ cdnjs không có integrity'}, () => {
    const bad = [];
    for(const f of HTML) for(const m of read(f).matchAll(/<script[^>]+src="https?:\/\/[^"]+"[^>]*>/g)) if(!/integrity=/.test(m[0])) bad.push(`${f}: ${m[0].slice(0, 90)}`);
    assert.deepEqual(bad, []);
  });
});

describe('trình chỉnh ảnh & Studio AI: các thành phần không thể thiếu', () => {
  it('photo-editor.js có đủ công cụ trên thanh bên', () => { const t = read('js/photo-editor.js'); for(const id of ['filter', 'adjust', 'hd', 'crop', 'erase', 'text', 'frame', 'collage', 'ai']) assert.match(t, new RegExp(`\\['${id}','`), 'thiếu công cụ ' + id); });
  it('mỗi công cụ trên thanh bên có khối tuỳ chọn tương ứng', () => {
    const t = read('js/photo-editor.js'), tools = [...t.matchAll(/\['(\w+)','[^']+','[^']+'\]/g)].map(m => m[1]).filter(x => ['filter', 'adjust', 'hd', 'crop', 'erase', 'text', 'frame', 'collage', 'ai'].includes(x));
    assert.deepEqual(tools.filter(id => !t.includes(`data-p="${id}"`)), []);
  });
  it('Studio AI: server hỗ trợ đủ 4 tác vụ mà giao diện gọi', () => {
    const ui = read('js/ai-studio.js'), srv = read('functions/api/gemini.js');
    const tasks = [...new Set([...ui.matchAll(/\bapi\('(\w+)'/g)].map(m => m[1]))];
    assert.ok(tasks.length >= 4, 'giao diện phải gọi đủ 4 tác vụ, thấy: ' + tasks.join(','));
    for(const task of tasks) assert.ok(srv.includes('task' + task[0].toUpperCase() + task.slice(1)), 'server thiếu tác vụ ' + task);
  });
});
