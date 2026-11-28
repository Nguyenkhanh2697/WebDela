/* ============================================================
   GET /thank-you
   Bí danh tiếng Anh của trang "Cảm ơn" (/cam-on) — dùng Functions thay vì _redirects
   (xem giải thích chi tiết trong functions/sp/[id].js).
============================================================ */
export async function onRequestGet(context){
  const res = await context.env.ASSETS.fetch(new URL('/index.html', context.request.url));
  const html = await res.text();
  return new Response(html, {
    status: 200,
    headers: {'Content-Type': 'text/html; charset=UTF-8'}
  });
}
