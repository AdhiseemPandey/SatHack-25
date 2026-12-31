// Pure transformations: never navigate to a pasted URL or send text off-device.
const patterns = [
  ['email', /\b[\w.%+-]{1,64}@[\w.-]{1,253}\.[a-z]{2,63}\b/gi],
  ['wallet', /\b0x[a-f0-9]{40}\b/gi],
  ['ip', /\b(?:\d{1,3}\.){3}\d{1,3}\b/g],
  ['phone', /(?<!\w)\+?(?:\d[ ().-]{0,3}){8,14}\d(?!\w)/g],
];

export function redact(text) {
  let count = 0;
  for (const [type, regex] of patterns) {
    text = text.replace(regex, () => {
      count++;
      return '[' + type.toUpperCase() + ']';
    });
  }
  return { text, count };
}

export function cleanLink(input) {
  const url = new URL(input.trim());
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Unsupported link');
  }
  // Keep untouched parameters byte-for-byte, including signed or repeated values.
  const removed = [];
  const kept = url.search.slice(1).split('&').filter(part => {
    const key = new URLSearchParams(part).keys().next().value;
    if (!/^(utm_.+|fbclid|gclid|dclid|msclkid|twclid|igshid|mc_cid|mc_eid|_ga|gbraid|wbraid)$/i.test(key)) return true;
    removed.push(key);
    return false;
  });
  if (removed.length) url.search = kept.join('&');
  return { text: url.href, count: removed.length, host: url.host, removed };
}
