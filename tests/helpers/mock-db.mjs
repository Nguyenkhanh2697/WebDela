/* DB giả mô phỏng Cloudflare D1 vừa đủ cho test: prepare().bind().first()/all()/run() và batch().
   handler(sql, args, mode) trả dữ liệu cho từng câu SQL ('first' = 1 dòng hoặc null, 'all' = mảng dòng, 'run' = bất kỳ).
   Bảng rate_limits được mô phỏng sẵn (đúng ngữ nghĩa câu UPSERT trong functions/_lib/guard.js). */
export function makeDB(handler = () => undefined){
  const log = [];
  const rl = new Map();

  function exec(sql, args, mode){
    log.push({sql, args, mode});
    if(/CREATE TABLE IF NOT EXISTS rate_limits/i.test(sql)) return undefined;
    if(/INSERT INTO rate_limits/i.test(sql)){
      const [key, resetAt, now] = args;
      const cur = rl.get(key);
      const next = (!cur || cur.reset_at <= now) ? {n: 1, reset_at: resetAt} : {n: cur.n + 1, reset_at: cur.reset_at};
      rl.set(key, next);
      return {...next};
    }
    if(/DELETE FROM rate_limits WHERE k = \?/i.test(sql)){ rl.delete(args[0]); return undefined; }
    if(/DELETE FROM rate_limits/i.test(sql)) return undefined;
    return handler(sql, args, mode);
  }

  function prepare(sql){
    let args = [];
    const st = {
      bind(...a){ args = a; return st; },
      async first(){ const r = exec(sql, args, 'first'); return r === undefined ? null : r; },
      async all(){ const r = exec(sql, args, 'all'); return {results: r === undefined ? [] : r}; },
      async run(){ const r = exec(sql, args, 'run'); return r === undefined ? {success: true} : r; },
      _exec: mode => exec(sql, args, mode)
    };
    return st;
  }

  return {
    prepare,
    async batch(stmts){ return stmts.map(s => { const r = s._exec('all'); return {results: r === undefined ? [] : r}; }); },
    log,
    rateLimits: rl,
    inserted: re => log.filter(l => l.mode === 'run' && re.test(l.sql))
  };
}
