/* GET /sitemap.xml — sitemap tự sinh từ database: trang chủ + mọi sản phẩm đang hiện (?sp=id, khớp canonical).
   Sản phẩm thêm/sửa trong admin tự có mặt, không cần deploy lại. Đã khai báo trong robots.txt. */
export async function onRequestGet({ env }){
  const base = 'https://delastudio.com.vn';
  let rows = [];
  try {
    const r = await env.DB.prepare('SELECT id, updatedAt FROM products WHERE COALESCE(isHidden,0)=0 ORDER BY sortOrder ASC, createdAt DESC').all();
    rows = r.results || [];
  } catch(e){ rows = []; }
  const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const day = s => { const d = new Date(s); return isNaN(d) ? '' : d.toISOString().slice(0,10); };
  const latest = rows.map(r=>day(r.updatedAt)).filter(Boolean).sort().pop() || new Date().toISOString().slice(0,10);
  const urls = [`<url><loc>${base}/</loc><lastmod>${latest}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>`]
    .concat(rows.map(r => `<url><loc>${base}/?sp=${esc(encodeURIComponent(r.id))}</loc>${day(r.updatedAt) ? `<lastmod>${day(r.updatedAt)}</lastmod>` : ''}<changefreq>weekly</changefreq><priority>0.8</priority></url>`));
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
