/* ============================================================
   GET /media/<key>
   Trả về file (ảnh/video) trực tiếp từ R2 — thay cho URL dạng
   https://xxx.firebasestorage.app/... của Firebase Storage.
   Cách này KHÔNG cần bật public access cho R2 bucket, vẫn phục vụ trên
   cùng domain với web, có Cache-Control để ảnh/video load nhanh cho khách.
============================================================ */
export async function onRequestGet({request, env, params}){
  const key = Array.isArray(params.path) ? params.path.join('/') : params.path;
  const object = await env.MEDIA.get(key);

  if(!object){
    return new Response('Not found', {status:404});
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('Accept-Ranges', 'bytes');

  return new Response(object.body, {headers});
}
