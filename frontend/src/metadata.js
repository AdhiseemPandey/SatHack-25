export const pages = {
  '/': ['Guardian | Security, privacy & document tools', 'Check suspicious emails, Ethereum transactions and activity logs. Convert documents, redact personal data and remove tracking parameters with Guardian.'],
  '/convert': ['Free Word, PDF, Excel & PowerPoint converter | Guardian', 'Convert text between DOC, DOCX, PDF, PPT, PPTX, XLS, XLSX and TXT files. Preview and download your result. Three free conversions per network every 24 hours.'],
  '/redact': ['Personal data redactor for text and logs | Guardian', 'Mask email addresses, phone numbers, IPv4 and Ethereum addresses before sharing text. This free tool runs in your browser without uploading your input.'],
  '/clean-link': ['Tracking link cleaner for UTM tags and click IDs | Guardian', 'Remove common trackers from links, inspect the destination domain and copy a cleaner URL. Free, browser-only processing without opening the page.']
};
export const privatePages = {
  '/login': 'Sign in', '/register': 'Create account', '/email-scanner': 'Email scanner',
  '/transaction-scanner': 'Transaction scanner', '/daily-usage-scanner': 'Activity scanner',
  '/404': 'Page not found'
};

// Use the same metadata on direct requests and client-side navigation.
export function headTags(path, origin) {
  const tags = [];
  const meta = (name, content) => tags.push(['meta', { [name.startsWith('og:') ? 'property' : 'name']: name, content }]);
  if (!Object.hasOwn(pages, path)) {
    meta('robots', 'noindex, nofollow');
    tags.push(['title', {}, (privatePages[path] || 'Page not found') + ' | Guardian']);
    return tags;
  }
  const [title, description] = pages[path];
  tags.push(['title', {}, title]);
  meta('description', description);
  meta('og:title', title);
  meta('og:description', description);
  meta('og:site_name', 'Guardian');
  meta('og:type', 'website');
  meta('twitter:card', 'summary');
  if (origin) {
    tags.push(['link', { rel: 'canonical', href: origin + path }]);
    meta('og:url', origin + path);
    meta('og:image', origin + '/guardian.png');
    meta('og:image:alt', 'Guardian blue shield and check mark');
  }
  tags.push(['script', {type:'application/ld+json'}, JSON.stringify({
    '@context':'https://schema.org', '@type':path === '/' ? 'WebSite' : 'WebApplication',
    name:path === '/' ? 'Guardian' : title.split(' | ')[0], description,
    url:origin ? origin + path : undefined, inLanguage:'en'
  })]);
  return tags;
}

export function updateHead(path) {
  const origin = document.querySelector('meta[name="site-origin"]')?.content || window.location.origin;
  document.head.querySelectorAll('[data-guardian],title').forEach(node => node.remove());
  for (const [tag, attrs, content] of headTags(path.replace(/\/+$/, '') || '/', origin)) {
    const node = document.createElement(tag);
    node.dataset.guardian = '';
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (content) node.textContent = content;
    document.head.append(node);
  }
}
