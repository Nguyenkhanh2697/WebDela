import { requireAdmin, json } from '../../_lib/auth.js';

export async function onRequestDelete({request, env, params}){
  const authFail = await requireAdmin(request, env);
  if(authFail) return authFail;

  await env.DB.prepare('DELETE FROM products WHERE id=?').bind(params.id).run();
  return json({ok:true});
}
