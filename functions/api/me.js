import { verifySession, json } from '../_lib/auth.js';

export async function onRequestGet({request, env}){
  const session = await verifySession(request, env);
  return json({loggedIn: !!session, email: session ? session.email : null});
}
