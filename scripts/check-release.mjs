import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { cleanLink, redact } from '../frontend/src/privacyTools.js';
import proxy from '../frontend/middleware.js';

const require = createRequire(import.meta.url);
const build = name => readFileSync(new URL('../frontend/build/' + name, import.meta.url), 'utf8');
const domain = process.env.REACT_APP_SITE_URL?.replace(/\/$/, '');

test('privacy tools preserve useful data, never follow pasted links', () => {
  assert.deepEqual(redact('x@y.org +1 (202) 555-0123 192.0.2.1 0x' + 'a'.repeat(40)), {
    text: '[EMAIL] [PHONE] [IP] [WALLET]', count: 4
  });
  assert.equal(redact('Meeting at 11:30').count, 0);
  const url = cleanLink('https://example.org/a?UTM_source=a&b=%20&b=2&gclid=x#fragment');
  assert.equal(url.text, 'https://example.org/a?b=%20&b=2#fragment');
  assert.equal(url.count, 2);
  for (const bad of ['javascript:void(0)', 'https://user:secret@example.org', 'not a URL']) {
    assert.throws(() => cleanLink(bad));
  }
});

test('public HTML is readable before JavaScript, private pages do not index', () => {
  const titles = new Set();
  for (const page of ['index', 'convert', 'redact', 'clean-link']) {
    const html = build(page + '.html');
    const title = html.match(/<title[^>]*>([^<]+)<\/title>/)[1];
    assert(!titles.has(title));
    titles.add(title);
    assert.match(html, /<h1>/);
    assert.match(html, /name="description"/);
    assert.doesNotMatch(html, /noindex/);
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/)[1]);
    if (domain) {
      const href = domain + '/' + (page === 'index' ? '' : page);
      assert.equal(schema.url, href);
      assert(html.includes('rel="canonical" href="' + href + '"'));
      assert(build('sitemap.xml').includes('<loc>' + href + '</loc>'));
      assert(build('robots.txt').includes('Sitemap: ' + domain + '/sitemap.xml'));
    }
  }
  for (const page of ['login','register','email-scanner','transaction-scanner','daily-usage-scanner','404']) {
    assert.match(build(page + '.html'), /noindex/);
    if (domain) assert(!build('sitemap.xml').includes('/' + page));
  }
});

Object.assign(process.env, {
  GUARDIAN_DB: ':memory:', COOKIE_SECURE: 'true', API_ONLY: 'true',
  FRONTEND_URL: 'https://site.example.org', RENDER_API_ORIGIN: 'https://api.example.org',
  GUARDIAN_PROXY_SECRET: 'test-only-in-memory'
});
const server = require('../backend/src/server').listen(0,'127.0.0.1');
after(() => server.close());
test('split hosting: proxy rewrites, authenticates, isolates quotas and preserves sessions', async () => {
  if (!server.listening) await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  assert.equal((await fetch(base+'/api/health')).status, 200);
  assert.equal((await fetch(base+'/api/auth/session')).status, 403);
  assert.equal((await fetch(base+'/')).status, 404);
  const forward = async (path, method='GET', ip='192.0.2.1', cookie='') => {
    const routed = proxy(new Request(process.env.FRONTEND_URL + path, {
      method, headers: {'x-real-ip':ip, 'x-guardian-client':'spoof', cookie, origin:process.env.FRONTEND_URL}
    }));
    assert.equal(routed.headers.get('x-middleware-rewrite'), process.env.RENDER_API_ORIGIN + path);
    const headers = {};
    for (const key of routed.headers.get('x-middleware-override-headers').split(',')) {
      headers[key] = routed.headers.get('x-middleware-request-' + key);
    }
    return fetch(base+path, {method, headers});
  };
  const res = await forward('/api/auth/recruiter', 'POST');
  assert.equal(res.status, 200);
  const cookie = res.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly; Secure; SameSite=Lax/);
  const session = await forward('/api/auth/session', 'GET', '192.0.2.1', cookie.split(';')[0]);
  assert.equal((await session.json()).user.demo, true);
  assert.match(session.headers.get('cache-control'), /no-store/);
  const { db, digest } = require('../backend/src/store');
  db.prepare('INSERT INTO conversions VALUES (?,?)').run(digest('conversion:192.0.2.1'), Date.now());
  assert.equal((await (await forward('/api/convert/quota?preview=1')).json()).remaining, 2);
  assert.equal((await (await forward('/api/convert/quota','GET','192.0.2.2')).json()).remaining, 3);
  assert.equal((await forward('/project-guide.pdf')).headers.get('content-type'), 'application/pdf');
});
