/* ============================================================
   GET /media/<key>
   Trả về file (ảnh/video) trực tiếp từ R2 — thay cho URL dạng
   https://xxx.firebasestorage.app/... của Firebase Storage.
   Cách này KHÔNG cần bật public access cho R2 bucket, vẫn phục vụ trên
   cùng domain với web, có Cache-Control để ảnh/video load nhanh cho khách.
   An toàn: nosniff + CSP sandbox, nên dù lỡ có file lạ trong bucket cũng không chạy được script
   trên tên miền của shop. Hỗ trợ Range (206) để video tua được trên Safari/iPhone.
============================================================ */
export async function onRequestGet({request, env, params}){
  const key = Array.isArray(params.path) ? params.path.join('/') : params.path;
  if(!key || key.includes('..')) return new Response('Not found', {status:404});

  const rangeHeader = request.headers.get('Range');
  let range;
  const m = rangeHeader && /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if(m && (m[1] !== '' || m[2] !== '')){
    if(m[1] === '') range = {suffix: Math.min(Number(m[2]), Number.MAX_SAFE_INTEGER)};
    else range = m[2] === '' ? {offset: Number(m[1])} : {offset: Number(m[1]), length: Number(m[2]) - Number(m[1]) + 1};
  }

  const object = await env.MEDIA.get(key, range ? {range} : undefined);
  if(!object) return new Response('Not found', {status:404});

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('Accept-Ranges', 'bytes');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Content-Security-Policy', "default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'; sandbox");

  if(range && object.range){
    const total = object.size;
    let start, end;
    if(object.range.suffix !== undefined){ start = Math.max(0, total - object.range.suffix); end = total - 1; }
    else { start = object.range.offset || 0; end = object.range.length !== undefined ? start + object.range.length - 1 : total - 1; }
    end = Math.min(end, total - 1);
    headers.set('Content-Range', `bytes ${start}-${end}/${total}`);
    headers.set('Content-Length', String(end - start + 1));
    return new Response(object.body, {status:206, headers});
  }
  return new Response(object.body, {headers});
}
