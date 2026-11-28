/* ============================================================
   GET /api/site-content   -> toàn bộ nội dung trang chủ dạng {key: value} (public, ai cũng xem được)
   PUT /api/site-content   -> cập nhật nhiều key cùng lúc (chỉ admin), body: {key1:val1, key2:val2,...}
   Dùng để admin đổi được ảnh/chữ ở các mục trang chủ (hero banner, 2 ảnh song song, 4 ảnh danh
   mục, câu chuyện thương hiệu) mà không cần sửa code — thay thế phần trước đây cố định cứng
   trong index.html.
============================================================ */
import { requireAdmin, json } from '../_lib/auth.js';

export async function onRequestGet({env}){
  const { results } = await env.DB.prepare('SELECT key, value FROM site_content').all();
  const content = {};
  for(const row of results) content[row.key] = row.value;
  return json(content);
}

export async function onRequestPut({request, env}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;

  const body = await request.json();
  const entries = Object.entries(body || {});
  if(!entries.length) return json({error:'Không có dữ liệu để lưu'}, {status:400});

  // Ghi từng key một bằng INSERT ... ON CONFLICT UPDATE (upsert) — key nào chưa có thì tạo mới,
  // key đã có thì cập nhật giá trị mới.
  const stmts = entries.map(([key, value]) =>
    env.DB.prepare('INSERT INTO site_content (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
      .bind(key, String(value ?? ''))
  );
  await env.DB.batch(stmts);
  return json({ok:true});
}
