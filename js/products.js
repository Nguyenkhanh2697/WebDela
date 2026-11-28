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
    reviewSourceId: row.reviewSourceId || null,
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

  const now = new Date().toISOString();
  const id = body.id || crypto.randomUUID();
  const isUpdate = !!body.id;

  // Chấp nhận cả body.cats (mảng, form nhiều lựa chọn mới) lẫn body.cat (chuỗi đơn, code cũ) để không phá code khác lỡ còn gọi kiểu cũ
  const catArr = Array.isArray(body.cats) && body.cats.length
    ? body.cats
    : (body.cat ? [body.cat] : []);
  const collectionArr = Array.isArray(body.collections) ? body.collections : [];
  const patternArr = Array.isArray(body.patterns) ? body.patterns : [];

  const fields = {
    id,
    code: body.code ? String(body.code).trim() : null,
    name: body.name || '',
    nameEn: body.nameEn || null,
    description: body.desc || null,
    descriptionEn: body.descEn || null,
    material: body.material || null,
    materialEn: body.materialEn || null,
    cat: catArr.map(c=>String(c).trim()).filter(Boolean).join(','),
    collection: collectionArr.map(c=>String(c).trim()).filter(Boolean).join(','),
    pattern: patternArr.map(c=>String(c).trim()).filter(Boolean).join(','),
    price: +body.price || 0,
    oldPrice: body.oldPrice ? +body.oldPrice : null,
    badge: body.badge || '',
    colors: JSON.stringify(body.colors || []),
    sizes: JSON.stringify(body.sizes || []),
    soldOut: JSON.stringify(body.soldOut || []),
    stock: +body.stock || 0,
    rating: body.rating != null ? +body.rating : 5.0,
    reviews: body.reviews != null ? +body.reviews : 0,
    best: body.best ? 1 : 0,
    trend: body.trend ? 1 : 0,
    isNew: body.isNew ? 1 : 0,
    isPreOrder: body.isPreOrder ? 1 : 0,
    isHidden: body.isHidden ? 1 : 0,
    reviewSourceId: body.reviewSourceId || null,
    featured: body.featured ? 1 : 0,
    featuredOrder: +body.featuredOrder || 0,
    bestSeller: body.bestSeller ? 1 : 0,
    bestSellerOrder: +body.bestSellerOrder || 0,
    sortOrder: body.sortOrder != null ? +body.sortOrder : 0,
    images: JSON.stringify(body.images || []),
    videos: JSON.stringify(body.videos || []),
    updatedAt: now
  };

  if(isUpdate){
    await env.DB.prepare(`
      UPDATE products SET code=?, name=?, nameEn=?, description=?, descriptionEn=?, material=?, materialEn=?, cat=?, collection=?, pattern=?, price=?, oldPrice=?,
        badge=?, colors=?, sizes=?, soldOut=?, stock=?, rating=?, reviews=?, best=?, trend=?, isNew=?, isPreOrder=?, isHidden=?, reviewSourceId=?, featured=?, featuredOrder=?,
        bestSeller=?, bestSellerOrder=?, sortOrder=?, images=?, videos=?, updatedAt=?
      WHERE id=?
    `).bind(fields.code, fields.name, fields.nameEn, fields.description, fields.descriptionEn, fields.material, fields.materialEn, fields.cat, fields.collection, fields.pattern, fields.price,
      fields.oldPrice, fields.badge, fields.colors, fields.sizes, fields.soldOut, fields.stock, fields.rating,
      fields.reviews, fields.best, fields.trend, fields.isNew, fields.isPreOrder, fields.isHidden, fields.reviewSourceId, fields.featured, fields.featuredOrder,
      fields.bestSeller, fields.bestSellerOrder, fields.sortOrder, fields.images, fields.videos, fields.updatedAt, id
    ).run();
  } else {
    await env.DB.prepare(`
      INSERT INTO products (id, code, name, nameEn, description, descriptionEn, material, materialEn, cat, collection, pattern, price, oldPrice, badge,
        colors, sizes, soldOut, stock, rating, reviews, best, trend, isNew, isPreOrder, isHidden, reviewSourceId, featured, featuredOrder, bestSeller, bestSellerOrder,
        sortOrder, images, videos, createdAt, updatedAt)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).bind(id, fields.code, fields.name, fields.nameEn, fields.description, fields.descriptionEn, fields.material, fields.materialEn, fields.cat, fields.collection, fields.pattern, fields.price,
      fields.oldPrice, fields.badge, fields.colors, fields.sizes, fields.soldOut, fields.stock, fields.rating,
      fields.reviews, fields.best, fields.trend, fields.isNew, fields.isPreOrder, fields.isHidden, fields.reviewSourceId, fields.featured, fields.featuredOrder,
      fields.bestSeller, fields.bestSellerOrder, fields.sortOrder, fields.images, fields.videos, now, now
    ).run();
  }

  return json({ok:true, id});
}
