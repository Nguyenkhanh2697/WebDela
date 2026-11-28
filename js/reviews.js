/* ============================================================
   GET  /api/reviews?productId=xxx   -> danh sách đánh giá của 1 sản phẩm (public)
   POST /api/reviews                 -> thêm đánh giá mới (chỉ admin — dùng để "mồi"
                                          đánh giá thật/uy tín kèm ảnh cho sản phẩm)
============================================================ */
import { requireAdmin, json } from '../_lib/auth.js';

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
    // Tìm mọi sản phẩm CÙNG NHÓM liên kết đánh giá với sản phẩm này — gồm: (1) chính nó,
    // (2) sản phẩm mà NÓ trỏ tới qua reviewSourceId (nếu nó là bản "Nhân bản" từ sản phẩm
    // khác), và (3) mọi sản phẩm KHÁC đang trỏ reviewSourceId VỀ nó (nếu chính nó là bản gốc,
    // có 1 hoặc nhiều bản "Nhân bản" khác trỏ về). Nhờ vậy, thêm đánh giá ở BẤT KỲ sản phẩm
    // nào trong nhóm — dù là bản gốc giá rẻ (Messenger) hay bản landing giá khác (Chuyển đổi)
    // — đều tự động hiện ở TẤT CẢ sản phẩm cùng nhóm, không cần admin thêm tay 2 lần.
    const {results: selfRows} = await env.DB.prepare('SELECT id, reviewSourceId FROM products WHERE id=?').bind(productId).all();
    const idsSet = new Set([productId]);
    if(selfRows[0] && selfRows[0].reviewSourceId) idsSet.add(selfRows[0].reviewSourceId);
    const {results: linkedRows} = await env.DB.prepare('SELECT id FROM products WHERE reviewSourceId=?').bind(productId).all();
    linkedRows.forEach(r=>idsSet.add(r.id));

    const ids = Array.from(idsSet);
    const placeholders = ids.map(()=>'?').join(',');
    const {results} = await env.DB.prepare(
      `SELECT * FROM reviews WHERE productId IN (${placeholders}) ORDER BY createdAt DESC`
    ).bind(...ids).all();
    return json(results.map(rowToReview));
  }

  // Không truyền productId -> admin đang xem toàn bộ đánh giá (yêu cầu đăng nhập)
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;
  const {results} = await env.DB.prepare('SELECT * FROM reviews ORDER BY createdAt DESC').all();
  return json(results.map(rowToReview));
}

export async function onRequestPost({request, env}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;

  let body;
  try{ body = await request.json(); }catch(e){ return json({error:'invalid_body'}, {status:400}); }
  if(!body.productId || !body.name){
    return json({error:'missing_fields', message:'Thiếu productId hoặc tên người đánh giá'}, {status:400});
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await env.DB.prepare(`
    INSERT INTO reviews (id, productId, reviewerName, avatarUrl, rating, variant, content, images, sellerReply, likes, createdAt)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)
  `).bind(
    id, body.productId, body.name, body.avatar || null,
    +body.stars || 5, body.variant || null, body.text || null,
    JSON.stringify(body.images || []), body.sellerReply || null,
    +body.likes || 0, now
  ).run();

  return json({ok:true, id});
}
