/* ============================================================
   GET  /api/reviews?productId=xxx   -> danh sách đánh giá của 1 sản phẩm (public)
   POST /api/reviews                 -> thêm đánh giá mới (chỉ admin — dùng để "mồi"
                                          đánh giá thật/uy tín kèm ảnh cho sản phẩm)
============================================================ */
import { requireAdmin, json } from '../_lib/auth.js';
import { cleanText } from '../_lib/guard.js';
import { cleanReview } from '../_lib/clean.js';

function rowToReview(row){
  return {
    id: row.id,
    productId: row.productId,
    name: row.reviewerName,
    avatar: row.avatarUrl || null,
    stars: row.rating,
    variant: row.variant || '',
    text: row.content || '',
    images: JSON.parse(row.images || '[]'),
    sellerReply: row.sellerReply || null,
    likes: row.likes,
    createdAt: row.createdAt
  };
}

export async function onRequestGet({request, env}){
  const url = new URL(request.url);
  const productId = url.searchParams.get('productId');

  if(productId){
    const {results} = await env.DB.prepare(
      'SELECT * FROM reviews WHERE productId=? ORDER BY createdAt DESC'
    ).bind(productId).all();
    return json(results.map(rowToReview));
  }

  // Không truyền productId -> admin đang xem toàn bộ đánh giá (yêu cầu đăng nhập)
  const authFail = await requireAdmin(request, env, 'sales');
  if(authFail) return authFail;
  const {results} = await env.DB.prepare('SELECT * FROM reviews ORDER BY createdAt DESC').all();
  return json(results.map(rowToReview));
}

export async function onRequestPost({request, env}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;

  let body;
  try{ body = await request.json(); }catch(e){ return json({error:'invalid_body'}, {status:400}); }
  if(!body || !body.productId) return json({error:'missing_fields', message:'Thiếu productId hoặc tên người đánh giá'}, {status:400});
  const r = cleanReview(body);
  if(!r.name) return json({error:'missing_fields', message:'Thiếu productId hoặc tên người đánh giá'}, {status:400});

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await env.DB.prepare(`
    INSERT INTO reviews (id, productId, reviewerName, avatarUrl, rating, variant, content, images, sellerReply, likes, createdAt)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)
  `).bind(
    id, cleanText(body.productId, 64), r.name, r.avatar, r.stars, r.variant, r.text,
    JSON.stringify(r.images), r.sellerReply, r.likes, now
  ).run();

  return json({ok:true, id});
}
