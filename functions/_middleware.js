/* ============================================================
   LỚP BẢO VỆ TRUNG TÂM (chạy trước mọi API / media / file bị chặn — xem _routes.json)
   1. Chặn tải công khai các file nội bộ nằm lẫn trong thư mục web: migration *.sql, schema.sql,
      backups/, wrangler.toml, package*.json, deploy.sh, README, .wrangler, .git, .DS_Store...
      (Cloudflare Pages deploy cả thư mục gốc nên các file này đang bị tải được nếu không chặn.)
   2. /api: yêu cầu ghi (POST/PUT/PATCH/DELETE) mà có header Origin khác tên miền thì từ chối (chống CSRF).
   3. /api: không cho trình duyệt/CDN lưu cache phản hồi API ghi hoặc có dữ liệu nhạy cảm.
   4. Gắn header an toàn cho phản hồi đi qua đây.
============================================================ */
const BLOCKED = [
  /^\/(backups|tests)(\/|$)/i,
  /\.sql$/i,
  /^\/(wrangler\.toml|package(-lock)?\.json|deploy\.sh|readme\.md|cloudflare-setup\.md|\.gitignore|_routes\.json)\/?$/i,
  /^\/\.(wrangler|git|ds_store)(\/|$)/i,
  /\.(md|sql)\/?$/i
];

export async function onRequest(context){
  const {request, next} = context;
  const url = new URL(request.url);
  let path;
  try{ path = decodeURIComponent(url.pathname); }
  catch(e){ return new Response('Bad request', {status:400, headers:{'Cache-Control':'no-store'}}); }  // %xx hỏng không được làm sập hàm

  if(BLOCKED.some(re => re.test(path))){
    return new Response('Not found', {status:404, headers:{'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'}});
  }

  const isApi = path.startsWith('/api/');
  if(isApi && !['GET','HEAD','OPTIONS'].includes(request.method)){
    const origin = request.headers.get('Origin');
    if(origin){
      let ok = false;
      try{ ok = new URL(origin).host === url.host; }catch(e){}
      if(!ok) return new Response(JSON.stringify({error:'forbidden_origin'}), {status:403, headers:{'Content-Type':'application/json'}});
    }
  }

  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set('X-Content-Type-Options', 'nosniff');
  out.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  if(isApi){
    // API công khai chỉ đọc (sản phẩm, nội dung trang, đánh giá) giữ nguyên cache của chính nó; còn lại không lưu
    if(request.method !== 'GET' || /^\/api\/(me|orders|accounts|ai|gemini|image-edit|upload|translate|login|logout)/.test(path)){
      out.headers.set('Cache-Control', 'no-store');
    }
  }
  return out;
}
