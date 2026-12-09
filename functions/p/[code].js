/* ============================================================
   GET /p/<mã SP>   (vd. /p/S26)  — LINK NGẮN CHIA SẺ 1 SẢN PHẨM
   Dùng trong tin nhắn "Nhắn Facebook đặt hàng": Messenger/Zalo/Facebook đọc thẻ og:* ở đây
   để hiện THẺ XEM TRƯỚC có ẢNH + tên + giá sản phẩm ngay trong khung chat → nhân viên nhìn là
   biết khách hỏi mẫu nào. Người thật bấm vào thì chuyển thẳng tới trang sản phẩm (/?sp=<id>).
   Nhận cả mã SP (không phân biệt hoa thường) lẫn id.
============================================================ */
const BOT = /facebookexternalhit|facebot|meta-externalagent|zalo|twitterbot|telegrambot|whatsapp|slackbot|discordbot|linkedinbot|skypeuripreview|googlebot|bingbot|applebot/i;

function esc(s){ return String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function vnd(n){ return Number(n || 0).toLocaleString('vi-VN') + '₫'; }

export async function onRequestGet({params, request, env}){
  const key = String(params.code || '').trim();
  const origin = new URL(request.url).origin;
  const row = key && await env.DB.prepare(
    'SELECT id, code, name, description, price, images FROM products WHERE (UPPER(code) = UPPER(?1) OR id = ?1) LIMIT 1'
  ).bind(key).first();
  if(!row) return Response.redirect(origin + '/', 302);

  const target = origin + '/?sp=' + encodeURIComponent(row.id);
  if(!BOT.test(request.headers.get('user-agent') || '')) return Response.redirect(target, 302);

  const code = row.code || '';
  const name = String(row.name || '').replace(/\s*\([^)]*\)\s*$/, '');   // bỏ "(S26)" ở cuối tên
  let img = (JSON.parse(row.images || '[]')[0]) || '/images/og-share-image.png';
  if(img.startsWith('/')) img = origin + img;
  const title = (code ? code + ' · ' : '') + name + ' — Déla';
  const desc = vnd(row.price) + ' · Giao COD toàn quốc, kiểm tra hàng trước khi thanh toán. ' +
               String(row.description || '').replace(/\s+/g, ' ').slice(0, 140);
  const self = origin + '/p/' + encodeURIComponent(code || row.id);

  return new Response(`<!doctype html><html lang="vi"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta property="og:type" content="product">
<meta property="og:site_name" content="Déla Studio">
<meta property="og:url" content="${esc(self)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}">
<meta property="product:price:amount" content="${Number(row.price || 0)}">
<meta property="product:price:currency" content="VND">
<meta name="twitter:card" content="summary_large_image">
</head><body><a href="${esc(target)}">${esc(title)}</a></body></html>`,
    {headers: {'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300'}});
}
