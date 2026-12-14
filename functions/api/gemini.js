/* ============================================================
   /api/gemini  (chỉ admin) — "Studio AI" bằng Gemini
   GET  -> {enabled, models}
   POST {task:'prompt', kind:'image'|'video', idea}                 -> {prompt}     viết prompt tiếng Anh từ ý tưởng tiếng Việt
        {task:'quote', customer, items[], totals, ...}              -> {greeting, closing, terms[]}   chữ cho bảng báo giá
        {task:'caption', refs[], name?, price?, notes?}             -> {caption}    bài đăng bán từ ảnh (khuôn mẫu của shop)
        {task:'image', preset, prompt, refs[], aspect, size}        -> {image: dataURL}               tạo ảnh bán hàng
        {task:'video', prompt, refs[], aspect, duration}            -> {video: dataURL}               tạo video (trả dần dấu cách giữ kết nối,
                                                                       vì video có thể mất 1–2 phút, tránh Cloudflare ngắt ở 100 giây)
   Ảnh/video KHÔNG tự thay vào web: admin xem trước rồi tự bấm dùng.
   Giá tiền trong báo giá do trình duyệt tính; AI chỉ viết lời, không được tự đổi số.
============================================================ */
import { requireAdmin, json } from '../_lib/auth.js';
import { rateLimit, tooMany, clientIP, cleanText, isSameOrigin } from '../_lib/guard.js';
import { hasGemini, geminiModels, interact, findBlock, findText, parseDataUrl, GeminiError, IMAGE_RATIOS, IMAGE_SIZES } from '../_lib/gemini.js';

const SHOP = 'Déla Studio (delastudio.com.vn) — shop thời trang nữ tối giản ở Việt Nam: đầm, set đồ, váy, áo. Giao COD toàn quốc, khách được kiểm tra hàng trước khi trả tiền, miễn phí đổi size.';

/* Giữ nguyên sản phẩm khi có ảnh tham chiếu; không chèn chữ/logo */
const KEEP = 'Use the reference image(s) as the exact product: keep the garment\'s color, fabric texture, pattern, cut, length and every detail identical. ';
const NOTEXT = ' Photorealistic, natural skin and fabric, no text, no logos, no watermarks, no extra limbs or distorted hands.';

const PRESETS = {
  model:   'A professional fashion e-commerce photo of a fictional adult woman model wearing the garment from the reference image, full body, standing naturally, soft studio lighting, clean neutral background, sharp focus on the fabric.',
  street:  'A lifestyle fashion photo of a fictional adult woman model wearing the garment from the reference image, walking in a stylish city street in golden-hour light, candid editorial look, shallow depth of field.',
  studio:  'A clean product photo of the garment from the reference image on a ghost mannequin (invisible mannequin), pure white seamless studio background, even soft lighting, centered, wrinkle-free.',
  flatlay: 'A top-down flat lay photo of the garment from the reference image neatly arranged on a light linen surface with subtle minimal accessories, soft natural window light.',
  detail:  'A macro close-up of the fabric and stitching details of the garment from the reference image, soft side lighting, shallow depth of field, high texture clarity.',
  banner:  'A wide promotional banner image featuring the garment from the reference image worn by a fictional adult woman model, large empty clean area on one side for adding text later, elegant minimal mood.',
  bg:      'Keep the garment and model from the reference image exactly as they are, and replace only the background with: ',
  custom:  ''
};

const VIDEO_PRESETS = {
  runway:  'A fictional adult woman model wearing the garment from the reference image walks slowly toward the camera, the fabric flows naturally, soft cinematic lighting, smooth steady camera.',
  twirl:   'The model in the garment from the reference image gently turns around to show the back and the way the fabric moves, studio lighting, smooth camera.',
  detail:  'Slow smooth camera move over the fabric and details of the garment from the reference image, macro feel, soft light, subtle fabric movement.',
  tiktok:  'A short vertical fashion ad: the model wearing the garment from the reference image strikes three elegant poses with quick stylish transitions, bright clean background, upbeat mood.',
  custom:  ''
};

const err = (m, s = 400) => json({error: m}, {status: s});
const clampInt = (v, a, b, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };

export async function onRequestGet({request, env}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;
  return json({enabled: hasGemini(env), models: geminiModels(env)});
}

function refBlocks(refs, max){
  const out = [];
  for(const r of (Array.isArray(refs) ? refs : []).slice(0, max)){
    const p = parseDataUrl(r);
    if(p) out.push({type: 'image', mime_type: p.mime, data: p.data});
  }
  return out;
}

async function taskPrompt(env, b){
  const idea = cleanText(b.idea, 1500);
  if(!idea) throw new GeminiError('Hãy ghi ý tưởng trước (tiếng Việt cũng được).', 400);
  const kind = b.kind === 'video' ? 'video' : 'image';
  const sys = kind === 'video'
    ? `You write prompts for an AI video generator for a women's fashion shop. Turn the user's idea (Vietnamese or English) into ONE detailed English prompt: subject, action, camera movement, lighting, mood, setting. 1-3 sentences, no markdown, no quotes. Do not mention brands or real people. Output only the prompt.`
    : `You write prompts for an AI image generator for a women's fashion e-commerce shop. Turn the user's idea (Vietnamese or English) into ONE detailed English prompt: subject, outfit, pose, setting, lighting, camera/lens style, mood. 2-4 sentences, no markdown, no quotes. Fictional models only, no real people or brands. Output only the prompt.`;
  const j = await interact(env, {model: geminiModels(env).text, input: [{type: 'text', text: sys + '\n\nIdea: ' + idea}]}, 60000);
  const prompt = findText(j).replace(/^["'`\s]+|["'`\s]+$/g, '');
  if(!prompt) throw new GeminiError('Gemini không trả lời, bấm thử lại.', 502);
  return {prompt};
}

async function taskQuote(env, b){
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 40).map(i => ({
    name: cleanText(i && i.name, 120), qty: clampInt(i && i.qty, 1, 9999, 1), price: clampInt(i && i.price, 0, 1e9, 0)
  })).filter(i => i.name);
  if(!items.length) throw new GeminiError('Chọn ít nhất 1 sản phẩm cho báo giá.', 400);
  const t = b.totals || {};
  const facts = [
    `Khách: ${cleanText(b.customer, 80) || '(chưa ghi tên)'}`,
    `Loại báo giá: ${b.mode === 'wholesale' ? 'sỉ / số lượng lớn (giọng chuyên nghiệp, nhấn mạnh chiết khấu & số lượng)' : 'khách lẻ (giọng thân thiện, ấm áp)'}`,
    `Sản phẩm: ${items.map(i => `${i.name} x${i.qty} (${i.price}đ)`).join('; ')}`,
    `Tạm tính: ${clampInt(t.subtotal, 0, 1e10, 0)}đ; giảm giá: ${clampInt(t.discount, 0, 1e10, 0)}đ; phí ship: ${clampInt(t.shipping, 0, 1e9, 0)}đ; TỔNG: ${clampInt(t.total, 0, 1e10, 0)}đ`,
    `Hiệu lực: ${clampInt(b.validDays, 1, 365, 7)} ngày`,
    `Ghi chú của shop: ${cleanText(b.notes, 400) || '(không)'}`
  ].join('\n');
  const sys = `Bạn viết lời cho BẢNG BÁO GIÁ của ${SHOP}
Viết bằng tiếng Việt, lịch sự, ngắn gọn, đúng chất shop thời trang. KHÔNG tự bịa thông tin ngoài dữ liệu, KHÔNG nhắc đến con số tiền nào khác ngoài số đã cho, KHÔNG hứa khuyến mãi không có trong dữ liệu.
Trả về đúng JSON (không thêm chữ nào khác): {"greeting":"lời chào + giới thiệu 1-2 câu","closing":"lời kết 1-2 câu mời khách chốt đơn / liên hệ","terms":["3 đến 5 điều khoản ngắn: hiệu lực, thanh toán COD, đổi size, giao hàng..."]}`;
  const j = await interact(env, {model: geminiModels(env).text, input: [{type: 'text', text: sys + '\n\nDỮ LIỆU:\n' + facts}]}, 60000);
  const raw = findText(j), m = raw.match(/\{[\s\S]*\}/);
  let r; try{ r = JSON.parse(m ? m[0] : raw); }catch(e){ throw new GeminiError('AI trả về sai định dạng, bấm thử lại.', 502); }
  return {
    greeting: cleanText(r.greeting, 600), closing: cleanText(r.closing, 600),
    terms: (Array.isArray(r.terms) ? r.terms : []).slice(0, 6).map(x => cleanText(x, 200)).filter(Boolean)
  };
}

/* Bài đăng bán từ ảnh sản phẩm — đúng khuôn mẫu shop đang dùng trên Facebook/Zalo */
const CAPTION_EXAMPLE = `🖤 BLACK SPARKLE MAXI DRESS

💰 GIÁ — 685.000đ/VÁY

🧵 Chất liệu: Thun dính đá li ti, bề mặt có các hạt đá nhỏ lấp lánh, chất vải mềm, co giãn và có độ rũ ôm theo cơ thể.

✨ Thiết kế: Váy maxi dáng dài ôm nhẹ cơ thể. Phần thân trên thiết kế hai lớp, lớp ngoài xếp rủ tạo độ phồng mềm mại, phối tay dài mềm mại, tạo điểm nhấn nữ tính và sang trọng.

📸 Ứng dụng: Thích hợp dự tiệc, hẹn hò, sự kiện hoặc những buổi tối cần outfit quyến rũ, thanh lịch.

---

🤎 BROWN LEATHER CORSET SET

💰 GIÁ — 685.000đ/SET ( lẻ áo: 525.000đ - lẻ váy: 450.000đ )

🧵 Chất liệu: Áo da tổng hợp mềm, bề mặt mịn, giữ form; chân váy phối lớp vải voan mỏng nhẹ, họa tiết da báo nổi bật.

✨ Thiết kế: Áo corset quây ngực ôm dáng, tạo hiệu ứng vòng eo thon gọn. Chân váy ngắn họa tiết da báo phối lớp voan dài bất đối xứng, tạo độ bay và chuyển động mềm mại khi diện.

📸 Ứng dụng: Phù hợp đi tiệc, dạo phố, du lịch hoặc chụp ảnh theo phong cách cá tính, quyến rũ và thời thượng.`;

async function taskCaption(env, b){
  const refs = refBlocks(b.refs, 3);
  if(!refs.length) throw new GeminiError('Thêm ít nhất 1 ảnh sản phẩm.', 400);
  const name = cleanText(b.name, 80), price = cleanText(b.price, 160), notes = cleanText(b.notes, 500);
  const sys = `Bạn viết BÀI ĐĂNG BÁN cho ${SHOP}
Nhìn kỹ ảnh sản phẩm (chỉ tả MÓN ĐỒ shop bán, bỏ qua túi, giày, phụ kiện, người mẫu, chữ trên ảnh) rồi viết đúng khuôn mẫu sau, bằng tiếng Việt, giọng sang trọng, nữ tính, thân thiện:
- Dòng 1: 1 emoji hợp màu sản phẩm + TÊN SẢN PHẨM tiếng Anh viết HOA, 3-5 từ, kết thúc bằng loại đồ (DRESS / MAXI DRESS / MINI DRESS / SET / TOP / SKIRT...).
- Dòng giá: "💰 GIÁ — <giá>đ/<VÁY|SET|ÁO|CHÂN VÁY>".
- "🧵 Chất liệu:" 1-2 câu: loại vải, bề mặt, độ co giãn, độ rũ.
- "✨ Thiết kế:" 2-3 câu: dáng, cổ, tay, eo, chi tiết nổi bật, hiệu ứng tôn dáng.
- "📸 Ứng dụng:" 1 câu: dịp mặc và phong cách.
Mỗi phần cách nhau 1 dòng trống. Không markdown, không dấu *, không hashtag, không thêm lời chào hay câu nào ngoài khuôn mẫu.
GIÁ: ${price ? 'dùng ĐÚNG giá shop ghi: ' + price + '. Không đổi số.' : 'shop chưa ghi giá, dùng giá chuẩn: váy ngắn/mini 545.000đ; váy maxi/dài 685.000đ; set 685.000đ/SET. KHÔNG tự bịa giá lẻ áo/lẻ váy.'}
${name ? 'Tên shop muốn đặt: ' + name + ' (giữ ý này, viết HOA).' : ''}
${notes ? 'Thông tin shop cung cấp (ưu tiên hơn những gì đoán từ ảnh): ' + notes : 'Chất liệu đoán từ ảnh, viết thận trọng, không khẳng định thành phần % vải.'}

VÍ DỤ ĐÚNG KHUÔN MẪU (chỉ để học cách viết, không chép nội dung):
${CAPTION_EXAMPLE}`;
  const j = await interact(env, {model: geminiModels(env).text, input: [{type: 'text', text: sys}, ...refs]}, 150000);
  const caption = findText(j).replace(/^```\w*\s*|```\s*$/g, '').replace(/\*\*/g, '').trim();
  if(!caption) throw new GeminiError('Gemini không trả lời, bấm thử lại.', 502);
  return {caption: caption.slice(0, 4000)};
}

async function taskImage(env, b){
  const preset = Object.prototype.hasOwnProperty.call(PRESETS, b.preset) ? b.preset : 'custom';
  const user = cleanText(b.prompt, 2000);
  const refs = refBlocks(b.refs, 4);
  if(preset === 'custom' && !user) throw new GeminiError('Hãy ghi muốn tạo ảnh gì.', 400);
  if(preset !== 'custom' && preset !== 'bg' && !refs.length) throw new GeminiError('Kiểu ảnh này cần ít nhất 1 ảnh sản phẩm để AI giữ đúng mẫu.', 400);
  if(preset === 'bg' && (!refs.length || !user)) throw new GeminiError('Chọn 1 ảnh và ghi nền mới muốn đổi sang.', 400);
  const text = (refs.length ? KEEP : '') + PRESETS[preset] + (preset === 'bg' ? user : (user ? ' ' + user : '')) + NOTEXT;
  const aspect = IMAGE_RATIOS.includes(b.aspect) ? b.aspect : '3:4';
  const size = IMAGE_SIZES.includes(b.size) ? b.size : '2K';
  const j = await interact(env, {
    model: geminiModels(env).image,
    input: [{type: 'text', text}, ...refs],
    response_format: {type: 'image', mime_type: 'image/jpeg', image_size: size, aspect_ratio: aspect}
  }, 120000);
  const img = findBlock(j, 'image');
  if(!img){
    const txt = findText(j);
    throw new GeminiError('Gemini không trả về ảnh' + (txt ? ': ' + txt.slice(0, 200) : '. Thử mô tả rõ hơn.'), 502);
  }
  return {image: `data:${img.mime_type || img.mimeType || 'image/jpeg'};base64,${img.data}`};
}

async function taskVideo(env, b){
  const preset = Object.prototype.hasOwnProperty.call(VIDEO_PRESETS, b.preset) ? b.preset : 'custom';
  const user = cleanText(b.prompt, 2000);
  const refs = refBlocks(b.refs, 4);
  if(preset === 'custom' && !user) throw new GeminiError('Hãy ghi muốn video diễn ra thế nào.', 400);
  if(preset !== 'custom' && !refs.length) throw new GeminiError('Kiểu video này cần ít nhất 1 ảnh sản phẩm.', 400);
  const text = (refs.length ? 'Use the reference image(s) as the exact product, keep its color, fabric and details identical. ' : '') + VIDEO_PRESETS[preset] + (user ? ' ' + user : '') + ' No text overlays, no logos, no watermarks.';
  const aspect = b.aspect === '16:9' ? '16:9' : '9:16';
  const dur = clampInt(b.duration, 3, 15, 8) + 's';
  const j = await interact(env, {
    model: geminiModels(env).video,
    input: refs.length ? [...refs, {type: 'text', text}] : text,
    response_format: {type: 'video', aspect_ratio: aspect, duration: dur}
  }, 240000);
  const v = findBlock(j, 'video');
  if(!v){
    const txt = findText(j);
    throw new GeminiError('Gemini không trả về video' + (txt ? ': ' + txt.slice(0, 200) : '. Thử mô tả rõ hơn.'), 502);
  }
  return {video: `data:${v.mime_type || 'video/mp4'};base64,${v.data}`};
}

export async function onRequestPost({request, env, waitUntil}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;
  if(!isSameOrigin(request)) return err('forbidden', 403);
  if(!hasGemini(env)) return err('Chưa gắn khoá Gemini API cho web (GEMINI_API_KEY).', 503);

  let b; try{ b = await request.json(); }catch(e){ return err('bad_json'); }
  if(!b || typeof b !== 'object') return err('bad_json');
  const task = String(b.task || '');
  const LIMITS = {image: [30, 600], video: [6, 600], prompt: [60, 600], quote: [60, 600], caption: [60, 600]};
  if(!LIMITS[task]) return err('unknown_task');
  const lim = await rateLimit(env, 'gemini:' + task + ':' + clientIP(request), LIMITS[task][0], LIMITS[task][1]);
  if(!lim.ok) return tooMany(lim.retry);

  const run = {prompt: taskPrompt, quote: taskQuote, caption: taskCaption, image: taskImage, video: taskVideo}[task];

  if(task === 'video' || task === 'caption'){
    // Video (1–2 phút) và viết bài từ ảnh (có thể >1 phút): trả dần dấu cách để kết nối không bị ngắt, rồi ghi JSON kết quả ở cuối
    const {readable, writable} = new TransformStream();
    const w = writable.getWriter(), enc = new TextEncoder();
    const job = (async () => {
      const ka = setInterval(() => { w.write(enc.encode(' ')).catch(() => {}); }, 8000);
      try{ await w.write(enc.encode(JSON.stringify(await run(env, b)))); }
      catch(e){ await w.write(enc.encode(JSON.stringify({error: e instanceof GeminiError ? e.message : 'Lỗi: ' + (e && e.message || e)}))).catch(() => {}); }
      finally{ clearInterval(ka); await w.close().catch(() => {}); }
    })();
    if(typeof waitUntil === 'function') waitUntil(job);
    return new Response(readable, {headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store'}});
  }

  try{ return json(await run(env, b)); }
  catch(e){
    if(e instanceof GeminiError) return err(e.message, e.status === 400 ? 400 : (e.status === 503 ? 503 : 502));
    return err('Lỗi: ' + (e && e.message || e), 500);
  }
}
