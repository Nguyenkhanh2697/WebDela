/* ============================================================
   GỌI GEMINI (Interactions API) — dùng chung cho sửa ảnh, tạo ảnh, tạo video, viết báo giá.
   Khoá: secret GEMINI_API_KEY trong Cloudflare Pages (không để trong code).
   Tên model có thể đổi KHÔNG cần sửa code, đặt biến môi trường trong Cloudflare:
     GEMINI_TEXT_MODEL   (mặc định gemini-3.8-flash)       — viết báo giá, viết prompt
     GEMINI_IMAGE_MODEL  (mặc định gemini-nano-banana-3)   — tạo / sửa ảnh
     GEMINI_VIDEO_MODEL  (mặc định gemini-omni-1.2-flash)  — tạo video
   Tài liệu: https://aistudio.google.com/docs/omni.md.txt , .../image-generation.md.txt
============================================================ */
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const API_REVISION = '2026-05-20';

export const hasGemini = env => !!(env && env.GEMINI_API_KEY);

export function geminiModels(env){
  return {
    text: env.GEMINI_TEXT_MODEL || 'gemini-3.8-flash',
    image: env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-3',
    video: env.GEMINI_VIDEO_MODEL || 'gemini-omni-1.2-flash'
  };
}

/* Lỗi có kèm mã HTTP, đổi sang câu tiếng Việt dễ hiểu cho admin */
export class GeminiError extends Error{
  constructor(message, status){ super(message); this.status = status || 502; }
}

function viError(status, msg){
  msg = String(msg || '');
  if(status === 400 && /api key/i.test(msg)) return 'Khoá Gemini không đúng.';
  if(status === 401) return 'Khoá Gemini không đúng hoặc đã bị xoá.';
  if(status === 403) return 'Khoá Gemini không có quyền dùng model này (cần bật thanh toán ở Google AI Studio).';
  if(status === 404) return 'Tên model không tồn tại hoặc đã ngừng. Đặt lại biến GEMINI_*_MODEL trong Cloudflare.';
  if(status === 429 && /free tier|limit: 0/i.test(msg)) return 'Khoá Gemini đang ở gói miễn phí, gói này không dùng được tính năng này. Vào aistudio.google.com bật thanh toán (Billing).';
  if(status === 429) return 'Gemini đang giới hạn lượt dùng, đợi 1 phút rồi thử lại.';
  if(status === 400 && /safety|blocked|policy|prohibited/i.test(msg)) return 'Gemini từ chối yêu cầu này (vi phạm chính sách nội dung). Thử mô tả khác.';
  if(status >= 500) return 'Máy chủ Gemini đang bận, thử lại sau ít phút.';
  return 'Gemini báo lỗi: ' + (msg || ('HTTP ' + status));
}

/* Gửi 1 yêu cầu tới Interactions API, trả JSON kết quả hoặc ném GeminiError */
export async function interact(env, body, timeoutMs = 120000){
  if(!hasGemini(env)) throw new GeminiError('Chưa gắn khoá Gemini API cho web (GEMINI_API_KEY).', 503);
  let res, j;
  try{
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY, 'Api-Revision': API_REVISION},
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    });
    j = await res.json().catch(() => ({}));
  }catch(e){
    if(e && e.name === 'TimeoutError') throw new GeminiError('Gemini xử lý quá lâu, thử lại với yêu cầu đơn giản hơn.', 504);
    throw new GeminiError('Không kết nối được Gemini: ' + (e && e.message || e), 502);
  }
  if(!res.ok){
    const err = (Array.isArray(j) ? j[0] : j || {}).error || {};
    throw new GeminiError(viError(res.status, err.message || err.status), 502);
  }
  return j;
}

/* Tìm khối media (image / video) ở bất kỳ đâu trong JSON trả về */
export function findBlock(node, type){
  if(!node || typeof node !== 'object') return null;
  if(node['output_' + type] && node['output_' + type].data) return node['output_' + type];
  if(node.type === type && typeof node.data === 'string' && node.data.length > 100) return node;
  for(const v of Array.isArray(node) ? node : Object.values(node)){
    const r = findBlock(v, type); if(r) return r;
  }
  return null;
}

/* Lấy chữ model viết (bỏ phần "thought" và đầu vào của người dùng) */
export function findText(j){
  if(j && typeof j.output_text === 'string' && j.output_text.trim()) return j.output_text.trim();
  const out = [];
  for(const st of (j && j.steps) || []){
    if(!st || st.type !== 'model_output') continue;
    for(const c of st.content || []) if(c && c.type === 'text' && c.text) out.push(c.text);
  }
  return out.join('').trim();
}

/* Dữ liệu ảnh dạng data URL -> {mime, data}; chỉ nhận jpeg/png/webp, tối đa ~8MB mỗi ảnh */
export function parseDataUrl(u){
  const m = String(u || '').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  return m && m[2].length < 11e6 ? {mime: m[1], data: m[2]} : null;
}

export const IMAGE_RATIOS = ['1:1','2:3','3:2','3:4','4:3','4:5','5:4','9:16','16:9'];
export const IMAGE_SIZES = ['1K','2K','4K'];
