/* ============================================================
   POST /api/ai   (admin) — trợ lý AI dùng Claude.
   body.task = 'chat'     : {messages:[{role,content}]} -> {reply}
               'describe' : {name, code, images:[url], note?} -> {desc, material}
   Dữ liệu gửi cho AI: danh sách sản phẩm + số liệu đơn hàng tổng hợp.
   KHÔNG gửi tên/SĐT/địa chỉ khách.
============================================================ */
import { requireAdmin, json } from '../_lib/auth.js';
import { askClaude, hasClaude, claudeErrorText } from '../_lib/claude.js';
import { rateLimit, tooMany, clientIP } from '../_lib/guard.js';

const SHOP = `Déla Studio (delastudio.com.vn) — shop thời trang nữ tối giản ở Việt Nam: đầm, set đồ, váy, áo. Bán online, giao COD toàn quốc, khách được kiểm tra hàng trước khi trả tiền, miễn phí đổi size. Khách chủ yếu nhắn Facebook/Zalo hoặc đặt qua form trên web.`;

const ADMIN_GUIDE = `Các mục trong trang quản trị: Tổng quan (số liệu), Sản phẩm (thêm/sửa sản phẩm, ảnh, giá, size, màu, mô tả — có nút "AI viết mô tả"), Đơn hàng (xem đơn, đổi trạng thái, xuất Excel), Đánh giá, Trang chủ (banner, ảnh, chữ trang chủ, liên hệ & link), Giỏ hàng & ưu đãi (bật/tắt giỏ hàng, cách đặt hàng form/Messenger, phí ship, miễn phí ship, giảm giá), Chữ & trang (sửa chữ chính trên web, trang chính sách; tiếng Anh tự dịch), Tài khoản (tạo tài khoản nhân viên, phân quyền).`;

const CHAT_SYSTEM = `Bạn là trợ lý AI trong trang quản trị của shop ${SHOP}
Người dùng là chủ shop hoặc nhân viên, không rành kỹ thuật. Luôn trả lời bằng tiếng Việt, thân thiện, ngắn gọn, dễ hiểu, đi thẳng vào việc; dùng gạch đầu dòng khi liệt kê. Không dùng thuật ngữ kỹ thuật.
Bạn giúp: viết caption Facebook/Instagram/TikTok, mô tả sản phẩm, tin nhắn trả lời khách, chữ quảng cáo/ưu đãi; gợi ý chương trình khuyến mãi, giá, sản phẩm nên đẩy; đọc số liệu bán hàng bên dưới để nhận xét; hướng dẫn dùng trang quản trị.
${ADMIN_GUIDE}
Chỉ dựa vào số liệu được cung cấp; nếu không có dữ liệu thì nói rõ là không có, không bịa số. Bạn không tự thay đổi được gì trên web — khi cần, chỉ cho người dùng vào mục nào để làm.`;

const DESC_SYSTEM = `Bạn viết mô tả sản phẩm cho ${SHOP}
Giọng văn: tinh tế, tối giản, nữ tính, câu ngắn, không sáo rỗng, không phóng đại, không hứa điều không thấy trong ảnh. Tiếng Việt có dấu chuẩn.
Trả về đúng JSON (không thêm chữ nào khác) dạng {"desc": "...", "material": "..."}:
- desc: 2 phần, mỗi phần 1 dòng, đúng khung: "✨ Thiết kế: <dáng, cổ, tay, độ dài, điểm nhấn — 1-2 câu>\\n👗 Phù hợp: <dịp mặc, cách phối — 1 câu>"
- material: "🧵 Chất liệu: <chất vải đoán từ ảnh, nói 'chất liệu dạng ...' nếu không chắc>\\n🧺 Bảo quản: <cách giặt/ủi ngắn gọn phù hợp>"`;

async function shopSnapshot(env){
  const out = [];
  try{
    const {results: ps} = await env.DB.prepare(
      'SELECT code, name, price, oldPrice, stock, cat, best, trend, sizes, soldOut FROM products ORDER BY rowid DESC LIMIT 300').all();
    out.push(`SẢN PHẨM (${ps.length}): mã | tên | giá | giá gốc | tồn kho | danh mục | bán chạy | xu hướng | size hết`);
    for(const p of ps){
      let so = ''; try{ so = JSON.parse(p.soldOut || '[]').join(','); }catch(e){}
      out.push(`${p.code||'-'} | ${p.name} | ${p.price} | ${p.oldPrice||''} | ${p.stock} | ${p.cat||''} | ${p.best?'có':''} | ${p.trend?'có':''} | ${so}`);
    }
  }catch(e){ out.push('(không đọc được sản phẩm)'); }
  try{
    const since = new Date(Date.now() - 60*864e5).toISOString();
    const {results: os} = await env.DB.prepare(
      'SELECT items, subtotal, createdAt, status, utmSource FROM orders WHERE createdAt >= ? ORDER BY createdAt DESC').bind(since).all();
    const byDay = {}, byProd = {}, byStatus = {}, bySrc = {};
    let revenue = 0;
    for(const o of os){
      const d = String(o.createdAt).slice(0,10);
      byDay[d] = byDay[d] || {n:0, v:0}; byDay[d].n++; byDay[d].v += o.subtotal||0; revenue += o.subtotal||0;
      byStatus[o.status||'new'] = (byStatus[o.status||'new']||0) + 1;
      const src = o.utmSource || 'không rõ'; bySrc[src] = (bySrc[src]||0) + 1;
      let items = []; try{ items = JSON.parse(o.items||'[]'); }catch(e){}
      for(const i of items){ const k = i.name || i.pid || '?'; byProd[k] = (byProd[k]||0) + (+i.qty||1); }
    }
    out.push(`\nĐƠN HÀNG 60 NGÀY QUA (hôm nay ${new Date().toISOString().slice(0,10)}): ${os.length} đơn, tổng tạm tính ${revenue}đ`);
    out.push('Trạng thái: ' + JSON.stringify(byStatus) + ' (new = chờ gọi)');
    out.push('Nguồn khách (utm_source): ' + JSON.stringify(bySrc));
    out.push('Sản phẩm được đặt nhiều nhất: ' + Object.entries(byProd).sort((a,b)=>b[1]-a[1]).slice(0,25).map(([k,v])=>`${k} ×${v}`).join('; '));
    out.push('Theo ngày (ngày: số đơn/tiền): ' + Object.entries(byDay).sort().map(([d,x])=>`${d}: ${x.n}/${x.v}`).join('; '));
  }catch(e){ out.push('(không đọc được đơn hàng)'); }
  try{
    const {results: sc} = await env.DB.prepare("SELECT key, value FROM site_content WHERE key LIKE 'set.%' OR key = 'announce_text'").all();
    out.push('\nCÀI ĐẶT WEB: ' + sc.map(r=>`${r.key}=${r.value}`).join('; ') + ' (trống = mặc định: phí ship 30000, miễn ship & giảm 5% từ 3 sản phẩm)');
  }catch(e){}
  return out.join('\n');
}

export async function onRequestPost({request, env}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;
  if(!hasClaude(env)) return json({error:'Chưa gắn khoá Claude API cho web (ANTHROPIC_API_KEY).'}, {status:503});
  const lim = await rateLimit(env, 'ai:' + clientIP(request), 40, 600); // chặn đốt tiền API
  if(!lim.ok) return tooMany(lim.retry);
  let body; try{ body = await request.json(); }catch(e){ return json({error:'bad_json'}, {status:400}); }
  if(!body || typeof body !== 'object') return json({error:'bad_json'}, {status:400});
  try{
    if(body.task === 'chat'){
      const msgs = (Array.isArray(body.messages) ? body.messages : [])
        .filter(m=> (m.role==='user' || m.role==='assistant') && typeof m.content === 'string' && m.content.trim())
        .slice(-20).map(m=> ({role: m.role, content: m.content.slice(0, 8000)}));
      if(!msgs.length || msgs[msgs.length-1].role !== 'user') return json({error:'Chưa có câu hỏi.'}, {status:400});
      const snap = await shopSnapshot(env);
      const reply = await askClaude(env, {
        system: [{type:'text', text: CHAT_SYSTEM}, {type:'text', text: 'DỮ LIỆU SHOP HIỆN TẠI:\n' + snap}],
        messages: msgs, maxTokens: 8000, effort: 'medium'
      });
      return json({reply});
    }
    if(body.task === 'describe'){
      // Ảnh do admin gửi lên dạng data URL (đã thu nhỏ trong trình duyệt)
      const imgs = (Array.isArray(body.images) ? body.images : []).slice(0, 4)
        .map(u=> String(u).match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/)).filter(Boolean)
        .map(m=> ({type:'image', source:{type:'base64', media_type: m[1], data: m[2]}}));
      const info = `Tên: ${body.name||''}\nMã: ${body.code||''}\nGhi chú thêm của shop: ${body.note||'(không có)'}`;
      const text = await askClaude(env, {
        system: DESC_SYSTEM,
        messages: [{role:'user', content: [...imgs, {type:'text', text: info + (imgs.length ? '' : '\n(Không có ảnh — viết dựa trên tên.)')}]}],
        maxTokens: 2000, effort: 'medium'
      });
      const m = text.match(/\{[\s\S]*\}/);
      let r; try{ r = JSON.parse(m ? m[0] : text); }catch(e){ return json({error:'AI trả về sai định dạng, bấm thử lại.'}, {status:502}); }
      return json({desc: String(r.desc||''), material: String(r.material||'')});
    }
    return json({error:'unknown_task'}, {status:400});
  }catch(e){
    return json({error: claudeErrorText(e)}, {status:502});
  }
}

/* GET /api/ai -> {enabled} để admin biết đã gắn khoá chưa */
export async function onRequestGet({request, env}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;
  return json({enabled: hasClaude(env)});
}
