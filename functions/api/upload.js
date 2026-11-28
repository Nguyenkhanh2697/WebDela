/* ============================================================
   POST /api/upload   (multipart/form-data, field "file")
   Thay thế storage.ref().put(file) của Firebase Storage — lưu file vào
   Cloudflare R2 (bucket "MEDIA"), trả về URL công khai dạng /media/<key>
   để index.html/admin.html hiển thị y như link Firebase Storage cũ.
   Chỉ admin đã đăng nhập mới được upload.
============================================================ */
import { requireAdmin, json } from '../_lib/auth.js';

export async function onRequestPost({request, env}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;

  const form = await request.formData();
  const file = form.get('file');
  if(!file || typeof file === 'string'){
    return json({error:'no_file'}, {status:400});
  }
  if(file.size > 60 * 1024 * 1024){
    return json({error:'file_too_large', message:'File vượt quá 60MB'}, {status:400});
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const folder = (file.type||'').startsWith('video/') ? 'videos' : 'images';
  const key = `products/${folder}/${Date.now()}-${crypto.randomUUID().slice(0,8)}-${safeName}`;

  await env.MEDIA.put(key, file.stream(), {
    httpMetadata: {contentType: file.type || 'application/octet-stream'}
  });

  return json({ok:true, url: `/media/${key}`, key});
}
