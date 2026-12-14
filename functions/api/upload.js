/* ============================================================
   POST /api/upload   (multipart/form-data, field "file")
   Thay thế storage.ref().put(file) của Firebase Storage — lưu file vào
   Cloudflare R2 (bucket "MEDIA"), trả về URL công khai dạng /media/<key>
   để index.html/admin.html hiển thị y như link Firebase Storage cũ.
   Chỉ admin đã đăng nhập mới được upload.
   An toàn: KHÔNG tin loại file/tên file do client khai. Server đọc vài byte đầu để nhận ra ảnh/video
   thật (jpg, png, webp, gif, heic, mp4, mov, webm); file khác (html, svg, js...) bị từ chối. Đuôi file
   và Content-Type do server tự đặt theo nội dung thật.
============================================================ */
import { requireAdmin, json } from '../_lib/auth.js';
import { sniffMedia, rateLimit, tooMany, isSameOrigin } from '../_lib/guard.js';

const MAX_BYTES = 60 * 1024 * 1024;

export async function onRequestPost({request, env}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;
  if(!isSameOrigin(request)) return json({error:'forbidden'}, {status:403});

  const lim = await rateLimit(env, 'upload:' + (request.headers.get('CF-Connecting-IP') || 'x'), 120, 600);
  if(!lim.ok) return tooMany(lim.retry);

  const len = Number(request.headers.get('Content-Length') || 0);
  if(len > MAX_BYTES + 1024 * 1024) return json({error:'file_too_large', message:'File vượt quá 60MB'}, {status:413});

  let form;
  try{ form = await request.formData(); }catch(e){ return json({error:'invalid_body'}, {status:400}); }
  const file = form.get('file');
  if(!file || typeof file === 'string') return json({error:'no_file'}, {status:400});
  if(file.size > MAX_BYTES) return json({error:'file_too_large', message:'File vượt quá 60MB'}, {status:413});

  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const kind = sniffMedia(head);
  if(!kind) return json({error:'unsupported_type', message:'Chỉ nhận ảnh (jpg, png, webp, gif, heic) và video (mp4, mov, webm).'}, {status:415});

  const key = `products/${kind.kind}/${Date.now()}-${crypto.randomUUID()}.${kind.ext}`;
  await env.MEDIA.put(key, file.stream(), {
    httpMetadata: {contentType: kind.type}
  });

  return json({ok:true, url: `/media/${key}`, key});
}
