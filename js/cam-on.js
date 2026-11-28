/* ============================================================
   GET /cam-on
   Trang "Cảm ơn" sau khi đặt hàng thành công — dùng làm URL đích cho quảng cáo Facebook/
   TikTok/Google xác nhận chuyển đổi. Trả về đúng index.html thay vì lỗi 404, dùng Functions
   thay vì _redirects (xem giải thích chi tiết trong functions/sp/[id].js).
============================================================ */
export async function onRequestGet(context){
  const res = await context.env.ASSETS.fetch(new URL('/index.html', context.request.url));
  const html = await res.text();
  return new Response(html, {
    status: 200,
    headers: {'Content-Type': 'text/html; charset=UTF-8'}
  });
}
