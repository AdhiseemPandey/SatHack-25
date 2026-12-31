import { ipAddress, rewrite } from '@vercel/functions';

export const config = { matcher: ['/api/:path*', '/project-guide.pdf'] };

// Preserve first-party cookies and forward the verified client IP, not the
// changing addresses of the Vercel and Render edge proxies.
export default function middleware(request) {
  const secret = process.env.GUARDIAN_PROXY_SECRET;
  const target = process.env.RENDER_API_ORIGIN;
  const ip = ipAddress(request);
  if (!target || !secret || !ip) return new Response('Proxy configuration incomplete', { status: 503 });
  const upstream = new URL(target);
  if (upstream.protocol !== 'https:' || upstream.origin !== target.replace(/\/$/, '')) {
    return new Response('Invalid API origin', { status: 503 });
  }
  const incoming = new URL(request.url);
  upstream.pathname = incoming.pathname;
  upstream.search = incoming.search;
  const headers = new Headers(request.headers);
  headers.set('x-guardian-client', ip);
  headers.set('x-guardian-proxy', secret);
  return rewrite(upstream, { request: { headers } });
}
