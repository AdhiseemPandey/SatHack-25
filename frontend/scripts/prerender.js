// Render the actual public React views at build time; no user data or API calls.
process.env.NODE_ENV = 'production';
require('react-scripts/config/env');
const fs = require('node:fs');
const path = require('node:path');
const babel = require('@babel/core');
const React = require('react');
const { renderToString, renderToStaticMarkup } = require('react-dom/server');
const { StaticRouter } = require('react-router-dom/server');
const src = path.resolve('src') + path.sep;
const compile = require.extensions['.js'];
require.extensions['.css'] = () => {};
require.extensions['.js'] = (mod, file) => {
  if (!file.startsWith(src)) return compile(mod, file);
  const { code } = babel.transformFileSync(file, {
    babelrc: false, configFile: false, presets: ['react-app'], envName: 'test'
  });
  mod._compile(code, file);
};
const { Site } = require('../src/App');
const { headTags, pages, privatePages } = require('../src/metadata');
const base = process.env.REACT_APP_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : '');
const origin = base ? new URL(base).origin : '';
if (base && (!/^https?:\/\//.test(base) || base.replace(/\/$/, '') !== origin)) {
  throw Error('REACT_APP_SITE_URL must be an HTTP(S) origin without a path');
}
const h = React.createElement;
const template = fs.readFileSync('build/index.html','utf8').replace(/<title>.*?<\/title>/, '');
if (!template.includes('<div id="root"></div>')) throw Error('Missing React mount point');
for (const route of [...Object.keys(pages), ...Object.keys(privatePages)]) {
  const tags = headTags(route, origin).map(([tag, attrs, content]) => {
    const props = { ...attrs, 'data-guardian': '' };
    if (tag === 'script') {
      props.dangerouslySetInnerHTML = { __html: content.replaceAll('<','\\u003c') };
      content = undefined;
    }
    return renderToStaticMarkup(h(tag, props, content));
  }).join('');
  const body = renderToString(h(StaticRouter, {location:route}, h(Site)));
  const page = template.replace('</head>', () => '<meta name="site-origin" content="'+origin+'">'+tags+'</head>')
    .replace('<div id="root"></div>', () => '<div id="root">'+body+'</div>');
  fs.writeFileSync('build' + (route === '/' ? '/index' : route) + '.html', page);
}
const robots = ['User-agent: *', 'Disallow: /api/'];
if (origin) {
  const urls = Object.keys(pages).map(route => '<url><loc>' + origin + route + '</loc></url>');
  fs.writeFileSync('build/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.join('\n')+'\n</urlset>');
  robots.push('Sitemap: '+origin+'/sitemap.xml');
}
fs.writeFileSync('build/robots.txt',robots.join('\n')+'\n');
console.log('Rendered public and private routes for',origin || 'local use (set REACT_APP_SITE_URL to generate a sitemap)');
