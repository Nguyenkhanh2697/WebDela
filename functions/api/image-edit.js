/* ============================================================
   POST /api/image-edit  (admin) — sửa ảnh bằng Gemini (Nano Banana).
   body: {image: dataURL, prompt: "…", aspect?: "3:4"} -> {image: dataURL}
   Khoá đặt trong Cloudflare: secret GEMINI_API_KEY. Ảnh KHÔNG tự thay vào web —
   admin xem trước rồi tự bấm "Dùng ảnh này".
   GET /api/image-edit -> {enabled}
============================================================ */
import { requireAdmin, json } from '../_lib/auth.js';
import { rateLimit, tooMany, clientIP } from '../_lib/guard.js';

import { geminiModels } from '../_lib/gemini.js';
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const RATIOS = ['1:1','2:3','3:2','3:4','4:3','4:5','5:4','9:16','16:9'];

/* Giữ nguyên sản phẩm & bố cục, chỉ sửa đúng điều được yêu cầu */
const GUARD = `You are editing a product photo for a women's fashion shop. Apply ONLY the requested change below.
Keep everything else identical: the garment's exact color, fabric texture, pattern, cut, length and details; the model's face, body and pose; the framing, crop and camera angle. Do not add text, logos or watermarks. Photorealistic result.
Requested change (may be in Vietnamese): `;

function findImage(node){
  // Tìm khối ảnh trả về ở bất kỳ đâu trong JSON (steps[].content[] hoặc output_image)
  if(!node || typeof node !== 'object') return null;
  if(node.output_image && node.output_image.data) return node.output_image;
  if(node.type === 'image' && typeof node.data === 'string' && node.data.length > 100) return node;
  for(const v of Array.isArray(node) ? node : Object.values(node)){
    const r = findImage(v); if(r) return r;
  }
  return null;
}

export async function onRequestGet({request, env}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;
  return json({enabled: !!env.GEMINI_API_KEY});
}

export async function onRequestPost({request, env}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;
  if(!env.GEMINI_API_KEY) return json({error:'Chưa gắn khoá Gemini API cho web (GEMINI_API_KEY).'}, {status:503});
  const lim = await rateLimit(env, 'imgedit:' + clientIP(request), 20, 600); // mỗi lần sửa ảnh tốn tiền
  if(!lim.ok) return tooMany(lim.retry);
  let body; try{ body = await request.json(); }catch(e){ return json({error:'bad_json'}, {status:400}); }
  if(!body || typeof body !== 'object') return json({error:'bad_json'}, {status:400});
  const m = String(body.image||'').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  const prompt = String(body.prompt||'').trim().slice(0, 2000);
  if(!m) return json({error:'Ảnh không hợp lệ.'}, {status:400});
  if(!prompt) return json({error:'Hãy ghi muốn sửa gì.'}, {status:400});
  const req = {
    model: geminiModels(env).image,
    input: [
      {type:'text', text: GUARD + prompt},
      {type:'image', mime_type: m[1], data: m[2]}
    ],
    response_format: {type:'image', mime_type:'image/jpeg', image_size:'2K', ...(RATIOS.includes(body.aspect) ? {aspect_ratio: body.aspect} : {})}
  };
  let res, j;
  try{
    res = await fetch(ENDPOINT, {method:'POST', headers:{'Content-Type':'application/json', 'x-goog-api-key': env.GEMINI_API_KEY, 'Api-Revision':'2026-05-20'}, body: JSON.stringify(req)});
    j = await res.json().catch(()=> ({}));
  }catch(e){ return json({error:'Không kết nối được Gemini: ' + e.message}, {status:502}); }
  if(!res.ok){
    const err = (Array.isArray(j) ? j[0] : j || {}).error || {};
    const msg = err.message || err.status || ('HTTP ' + res.status);
    const st = res.status;
    const vi = st === 400 && /api key/i.test(msg) ? 'Khoá Gemini không đúng.'
      : st === 403 ? 'Khoá Gemini không có quyền dùng model sửa ảnh (cần bật thanh toán ở Google AI Studio).'
      : st === 429 && /free tier|limit: 0/i.test(msg) ? 'Tài khoản Gemini đang ở gói miễn phí — gói này không cho sửa ảnh. Vào aistudio.google.com bật thanh toán (Billing) cho khoá này.'
      : st === 429 ? 'Gemini đang giới hạn lượt dùng, đợi 1 phút rồi thử lại.'
      : 'Gemini báo lỗi: ' + msg;
    return json({error: vi}, {status:502});
  }
  const img = findImage(j);
  if(!img){
    const txt = JSON.stringify(j).match(/"text"\s*:\s*"([^"]{1,300})/);
    return json({error:'Gemini không trả về ảnh' + (txt ? ': ' + txt[1] : '. Thử ghi yêu cầu rõ hơn.')}, {status:502});
  }
  return json({image: `data:${img.mime_type || img.mimeType || 'image/jpeg'};base64,${img.data}`});
}
