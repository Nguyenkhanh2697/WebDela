/* ============================================================
   Gọi Claude (Anthropic API) cho các tính năng AI trong admin.
   Khoá API đặt trong Cloudflare: secret ANTHROPIC_API_KEY (không để trong code).
============================================================ */
import Anthropic from '@anthropic-ai/sdk';

export const CLAUDE_MODEL = 'claude-opus-5-5';

export function hasClaude(env){ return !!(env && env.ANTHROPIC_API_KEY); }

/* Trả về chữ Claude viết. effort: 'low' cho việc đơn giản (dịch), 'medium' cho viết/tư vấn. */
export async function askClaude(env, {system, messages, maxTokens = 8000, effort = 'medium'}){
  const client = new Anthropic({apiKey: env.ANTHROPIC_API_KEY});
  const res = await client.beta.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: maxTokens,
    system,
    messages,
    output_config: {effort},
    // Nếu Claude Opus 5.5 từ chối vì bộ lọc an toàn, tự chuyển sang model dự phòng phù hợp
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default'
  });
  if(res.stop_reason === 'refusal') throw new Error('AI không thực hiện được yêu cầu này, thử diễn đạt khác.');
  const text = res.content.filter(b=> b.type === 'text').map(b=> b.text).join('').trim();
  if(!text && res.stop_reason === 'max_tokens') throw new Error('Câu trả lời quá dài, thử hỏi ngắn hơn.');
  return text;
}

/* Đổi lỗi của SDK thành câu dễ hiểu cho admin */
export function claudeErrorText(e){
  const st = e && e.status;
  if(st === 401) return 'Khoá API Claude không đúng hoặc đã bị xoá.';
  if(st === 402 || /credit balance/i.test(String(e && e.message))) return 'Tài khoản Claude API hết tiền, cần nạp thêm ở console.anthropic.com.';
  if(st === 429) return 'Đang gọi AI quá nhiều, đợi 1 phút rồi thử lại.';
  if(st === 529 || st === 503) return 'Máy chủ Claude đang bận, thử lại sau ít phút.';
  return 'Lỗi AI: ' + (e && e.message ? e.message : String(e));
}
