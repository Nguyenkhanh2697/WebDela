import { requireAdmin, json } from '../../_lib/auth.js';
import { cleanReview } from '../../_lib/clean.js';

export async function onRequestDelete({request, env, params}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;

  await env.DB.prepare('DELETE FROM reviews WHERE id=?').bind(params.id).run();
  return json({ok:true});
}

/* Sửa 1 đánh giá đã có — dùng khi admin cần chỉnh lại nội dung/sao/ảnh của đánh giá đã thêm
   trước đó, thay vì phải xoá đi thêm lại từ đầu (mất luôn ngày tạo gốc). */
export async function onRequestPut({request, env, params}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;

  let body;
  try{ body = await request.json(); }catch(e){ return json({error:'invalid_body'}, {status:400}); }
  const r = cleanReview(body || {});
  if(!r.name) return json({error:'missing_fields', message:'Thiếu tên người đánh giá'}, {status:400});

  await env.DB.prepare(`
    UPDATE reviews SET reviewerName=?, avatarUrl=?, rating=?, variant=?, content=?, images=?, sellerReply=?, likes=?
    WHERE id=?
  `).bind(
    r.name, r.avatar, r.stars, r.variant, r.text, JSON.stringify(r.images), r.sellerReply, r.likes, params.id
  ).run();

  return json({ok:true});
}
