/* ============================================================
   GET  /api/products        -> danh sách sản phẩm (public, ai cũng xem được)
   POST /api/products        -> thêm mới hoặc cập nhật sản phẩm (chỉ admin)
   Thay thế db.collection('products') của Firestore. Dữ liệu dạng mảng
   (colors, sizes, images, videos, soldOut) được lưu dưới dạng chuỗi JSON
   trong D1 (SQLite) vì D1 không có kiểu mảng gốc như Firestore.

   Cột "cat" giờ lưu NHIỀU danh mục cách nhau bởi dấu phẩy (VD: "dam,vay") để
   1 sản phẩm có thể thuộc nhiều danh mục cùng lúc — rowToProduct() trả về cả
   `cat` (danh mục đầu tiên, để tương thích code cũ hiển thị badge/liên quan)
   và `cats` (mảng đầy đủ, dùng để lọc ở trang Tổng hợp sản phẩm).

   Cột "sortOrder": số càng nhỏ càng hiện trước — admin tự sắp xếp bằng nút ▲▼.
============================================================ */
import { requireAdmin, json } from '../_lib/auth.js';
import { cleanText } from '../_lib/guard.js';

/* Chữ ngắn hiển thị khắp nơi trên web (tên, mã, nhãn, size, màu...): bỏ < > để không chèn được thẻ HTML */
const plain = (v, max = 200) => cleanText(v, max).replace(/[<>]/g, '');
const plainList = (arr, max = 60, limit = 50) => (Array.isArray(arr) ? arr : []).slice(0, limit).map(x => plain(x, max)).filter(Boolean);
/* Link ảnh/video: chỉ nhận /media/..., đường dẫn tương đối trên web, hoặc http(s)://... (YouTube...) — không nhận javascript:/data: */
const safeUrl = u => { const s = cleanText(u, 600); return s && !/^(javascript|data|vbscript|file|blob):/i.test(s) && (/^https?:\/\//i.test(s) || /^\/(?!\/)/.test(s) || /^[\w.\-][^:]*$/.test(s)) ? s : ''; };
const urlList = (arr, limit) => (Array.isArray(arr) ? arr : []).slice(0, limit).map(safeUrl).filter(Boolean);
/* Giá hợp lệ: số hữu hạn, 0 đến 1 tỷ */
const money = v => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 0 && n <= 1e9 ? n : null; };

function rowToProduct(row){
  const catList = (row.cat || '').split(',').map(s=>s.trim()).filter(Boolean);
  const collectionList = (row.collection || '').split(',').map(s=>s.trim()).filter(Boolean);
  const patternList = (row.pattern || '').split(',').map(s=>s.trim()).filter(Boolean);
  return {
    id: row.id,
    code: row.code || '',
    name: row.name,
    nameEn: row.nameEn,
    desc: row.description,
    descEn: row.descriptionEn,
    material: row.material,
    materialEn: row.materialEn,
    cat: catList[0] || '',
    cats: catList,
    collections: collectionList,
    patterns: patternList,
    price: row.price,
    oldPrice: row.oldPrice || null,
    badge: row.badge || '',
    colors: JSON.parse(row.colors || '[]'),
    sizes: JSON.parse(row.sizes || '[]'),
    soldOut: JSON.parse(row.soldOut || '[]'),
    stock: row.stock,
    rating: row.rating,
    reviews: row.reviews,
    best: !!row.best,
    trend: !!row.trend,
    isNew: !!row.isNew,
    isPreOrder: !!row.isPreOrder,
    isHidden: !!row.isHidden,
    featured: !!row.featured,
    featuredOrder: row.featuredOrder || 0,
    bestSeller: !!row.bestSeller,
    bestSellerOrder: row.bestSellerOrder || 0,
    sortOrder: row.sortOrder || 0,
    images: JSON.parse(row.images || '[]'),
    videos: JSON.parse(row.videos || '[]'),
    img: JSON.parse(row.images || '[]')[0] || null,       // tương thích ngược cho admin.html (cột ảnh thu nhỏ)
    videoUrl: JSON.parse(row.videos || '[]')[0] || null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

export async function onRequestGet({env}){
  // sortOrder ASC trước (admin tự sắp xếp), cùng sortOrder thì mới nhất lên trước
  const {results} = await env.DB.prepare('SELECT * FROM products ORDER BY sortOrder ASC, createdAt DESC').all();
  return json(results.map(rowToProduct));
}

export async function onRequestPost({request, env}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;

  let body;
  try{ body = await request.json(); }catch(e){ return json({error:'invalid_body'}, {status:400}); }

  if(!body || typeof body !== 'object') return json({error:'invalid_body'}, {status:400});
  const price = money(body.price);
  if(price === null) return json({error:'Giá bán không hợp lệ.'}, {status:400});
  if(body.oldPrice && money(body.oldPrice) === null) return json({error:'Giá gốc không hợp lệ.'}, {status:400});
  if(!plain(body.name)) return json({error:'Thiếu tên sản phẩm.'}, {status:400});

  const now = new Date().toISOString();
  const id = body.id ? cleanText(body.id, 64) : crypto.randomUUID();
  const isUpdate = !!body.id;
  if(isUpdate){
    const exists = await env.DB.prepare('SELECT 1 FROM products WHERE id = ?').bind(id).first();
    if(!exists) return json({error:'Không tìm thấy sản phẩm để cập nhật.'}, {status:404});
  }

  // Chấp nhận cả body.cats (mảng, form nhiều lựa chọn mới) lẫn body.cat (chuỗi đơn, code cũ) để không phá code khác lỡ còn gọi kiểu cũ
  const catArr = Array.isArray(body.cats) && body.cats.length
    ? body.cats
    : (body.cat ? [body.cat] : []);
  const collectionArr = Array.isArray(body.collections) ? body.collections : [];
  const patternArr = Array.isArray(body.patterns) ? body.patterns : [];

  const fields = {
    id,
    code: body.code ? plain(body.code, 40) || null : null,
    name: plain(body.name),
    nameEn: body.nameEn ? plain(body.nameEn) : null,
    // Mô tả/chất liệu được làm sạch HTML ở trình duyệt khi hiển thị; ở đây chỉ giới hạn độ dài
    description: body.desc ? cleanText(body.desc, 6000) : null,
    descriptionEn: body.descEn ? cleanText(body.descEn, 6000) : null,
    material: body.material ? cleanText(body.material, 2000) : null,
    materialEn: body.materialEn ? cleanText(body.materialEn, 2000) : null,
    cat: plainList(catArr, 40, 20).join(','),
    collection: plainList(collectionArr, 40, 20).join(','),
    pattern: plainList(patternArr, 40, 20).join(','),
    price,
    oldPrice: body.oldPrice ? money(body.oldPrice) : null,
    badge: plain(body.badge, 40),
    colors: JSON.stringify(plainList(body.colors, 30, 30)),
    sizes: JSON.stringify(plainList(body.sizes, 20, 30)),
    soldOut: JSON.stringify(plainList(body.soldOut, 80, 100)),
    stock: +body.stock || 0,
    rating: body.rating != null ? +body.rating : 5.0,
    reviews: body.reviews != null ? +body.reviews : 0,
    best: body.best ? 1 : 0,
    trend: body.trend ? 1 : 0,
    isNew: body.isNew ? 1 : 0,
    isPreOrder: body.isPreOrder ? 1 : 0,
    isHidden: body.isHidden ? 1 : 0,
    featured: body.featured ? 1 : 0,
    featuredOrder: +body.featuredOrder || 0,
    bestSeller: body.bestSeller ? 1 : 0,
    bestSellerOrder: +body.bestSellerOrder || 0,
    sortOrder: body.sortOrder != null ? +body.sortOrder : 0,
    images: JSON.stringify(urlList(body.images, 20)),
    videos: JSON.stringify(urlList(body.videos, 10)),
    updatedAt: now
  };

  if(isUpdate){
    await env.DB.prepare(`
      UPDATE products SET code=?, name=?, nameEn=?, description=?, descriptionEn=?, material=?, materialEn=?, cat=?, collection=?, pattern=?, price=?, oldPrice=?,
        badge=?, colors=?, sizes=?, soldOut=?, stock=?, rating=?, reviews=?, best=?, trend=?, isNew=?, isPreOrder=?, isHidden=?, featured=?, featuredOrder=?,
        bestSeller=?, bestSellerOrder=?, sortOrder=?, images=?, videos=?, updatedAt=?
      WHERE id=?
    `).bind(fields.code, fields.name, fields.nameEn, fields.description, fields.descriptionEn, fields.material, fields.materialEn, fields.cat, fields.collection, fields.pattern, fields.price,
      fields.oldPrice, fields.badge, fields.colors, fields.sizes, fields.soldOut, fields.stock, fields.rating,
      fields.reviews, fields.best, fields.trend, fields.isNew, fields.isPreOrder, fields.isHidden, fields.featured, fields.featuredOrder,
      fields.bestSeller, fields.bestSellerOrder, fields.sortOrder, fields.images, fields.videos, fields.updatedAt, id
    ).run();
  } else {
    await env.DB.prepare(`
      INSERT INTO products (id, code, name, nameEn, description, descriptionEn, material, materialEn, cat, collection, pattern, price, oldPrice, badge,
        colors, sizes, soldOut, stock, rating, reviews, best, trend, isNew, isPreOrder, isHidden, featured, featuredOrder, bestSeller, bestSellerOrder,
        sortOrder, images, videos, createdAt, updatedAt)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).bind(id, fields.code, fields.name, fields.nameEn, fields.description, fields.descriptionEn, fields.material, fields.materialEn, fields.cat, fields.collection, fields.pattern, fields.price,
      fields.oldPrice, fields.badge, fields.colors, fields.sizes, fields.soldOut, fields.stock, fields.rating,
      fields.reviews, fields.best, fields.trend, fields.isNew, fields.isPreOrder, fields.isHidden, fields.featured, fields.featuredOrder,
      fields.bestSeller, fields.bestSellerOrder, fields.sortOrder, fields.images, fields.videos, now, now
    ).run();
  }

  return json({ok:true, id});
}
