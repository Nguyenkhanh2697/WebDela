/* Làm sạch nội dung đánh giá trước khi lưu (dùng ở reviews.js POST và reviews/[id].js PUT) */
import { cleanText } from './guard.js';

export function cleanReview(body){
  const plain = (v, max) => cleanText(v, max).replace(/[<>]/g, '');
  const url = u => { const s = cleanText(u, 600); return s && !/^(javascript|data|vbscript|file|blob):/i.test(s) && (/^https?:\/\//i.test(s) || /^\/(?!\/)/.test(s)) ? s : ''; };
  const stars = Math.round(Number(body.stars));
  return {
    name: plain(body.name, 80),
    avatar: url(body.avatar) || null,
    stars: stars >= 1 && stars <= 5 ? stars : 5,
    variant: plain(body.variant, 120) || null,
    text: plain(body.text, 2000) || null,
    images: (Array.isArray(body.images) ? body.images : []).slice(0, 10).map(url).filter(Boolean),
    sellerReply: plain(body.sellerReply, 1000) || null,
    likes: Math.min(Math.max(Math.round(Number(body.likes)) || 0, 0), 1e6)
  };
}
