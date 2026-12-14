/* ============================================================
   POST /api/translate   (admin) body: {texts:[...], html?:bool} -> {translations:[...]}
   Dịch tiếng Việt -> tiếng Anh bằng Workers AI để admin khỏi phải tự dịch.
   Giữ nguyên emoji, mã sản phẩm, xuống dòng, thẻ HTML (khi html=true).
============================================================ */
import { requireAdmin, json } from '../_lib/auth.js';
import { askClaude, hasClaude } from '../_lib/claude.js';
import { rateLimit, tooMany, clientIP } from '../_lib/guard.js';

const MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const SYSTEM = `You translate Vietnamese text for "Déla Studio", a minimalist women's fashion shop, into natural, concise English for the website.
Rules: output ONLY the translation, no quotes, no notes. Keep emoji, numbers, prices, product codes (e.g. V38), brand names (Déla, Déla Studio) and line breaks exactly. If the text is already English, return it unchanged.
Write like a real fashion e-commerce site, not word-for-word: e.g. "Mua từ 3 sản phẩm, nhận ngay:" -> "Buy 3 or more items and get:", "Phù hợp" -> "Perfect for", "sản phẩm" -> "item(s)".`;

async function translateOne(env, text, html){
  if(!text || !text.trim()) return '';
  const sys = SYSTEM + (html ? ' The input is HTML: keep every tag and attribute exactly, translate only the visible text.' : '');
  // Có khoá Claude thì dịch bằng Claude (hay hơn); lỗi thì dùng Workers AI dự phòng
  if(hasClaude(env)){
    try{ return await askClaude(env, {system: sys, messages:[{role:'user', content: text}], maxTokens: Math.min(16000, text.length * 3 + 256), effort: 'low'}); }
    catch(e){ if(!env.AI) throw e; }
  }
  const out = await env.AI.run(MODEL, {
    messages: [{role:'system', content: sys}, {role:'user', content: text}],
    max_tokens: Math.min(4096, Math.ceil(text.length * 1.5) + 64),
    temperature: 0.2
  });
  let r = String(out && out.response != null ? out.response : '').trim();
  r = r.replace(/^(?:here is the translation:?|translation:)\s*/i, '');
  if(/^".*"$/s.test(r) && !/^".*"$/s.test(text.trim())) r = r.slice(1, -1);
  return r;
}

export async function onRequestPost({request, env}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;
  if(!env.AI && !hasClaude(env)) return json({error:'Chưa bật dịch tự động.'}, {status:500});
  const lim = await rateLimit(env, 'translate:' + clientIP(request), 60, 600);
  if(!lim.ok) return tooMany(lim.retry);
  let body; try{ body = await request.json(); }catch(e){ return json({error:'bad_json'}, {status:400}); }
  if(!body || typeof body !== 'object') return json({error:'bad_json'}, {status:400});
  const texts = Array.isArray(body.texts) ? body.texts.slice(0, 20).map(t=> String(t||'').slice(0, 12000)) : [];
  try{
    const translations = await Promise.all(texts.map(t=> translateOne(env, t, !!body.html)));
    return json({translations});
  }catch(e){
    return json({error:'Dịch lỗi: ' + (e && e.message || e)}, {status:502});
  }
}
