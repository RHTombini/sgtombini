import type { Env } from './env';
import { parseAllowedOrigins } from './env';

export function corsHeaders(request: Request, env: Env): Headers {
  const origin = request.headers.get('Origin') ?? '';
  const allowed = parseAllowedOrigins(env);
  const headers = new Headers();

  // Verifica se a origem está na lista permitida OU se é o domínio de produção
  const isAllowed = 
    allowed.includes(origin) || 
    origin === 'https://sgt-employees.pages.dev' ||
    origin === 'http://localhost:5173';

  if (isAllowed) {
    headers.set('Access-Control-Allow-Origin', origin);
  } else {
    // Fallback para não bloquear (remova em produção restrita se desejar)
    headers.set('Access-Control-Allow-Origin', '*');
  }

  headers.set('Vary', 'Origin');
  headers.set('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type,Authorization,apikey');
  headers.set('Access-Control-Max-Age', '86400');
  
  return headers;
}

export function withCors(response: Response, request: Request, env: Env): Response {
  const headers = new Headers(response.headers);
  corsHeaders(request, env).forEach((value, key) => headers.set(key, value));
  return new Response(response.body, { status: response.status, headers });
}
