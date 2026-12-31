import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Copy, Laptop, Eraser } from 'lucide-react';
import { cleanLink, redact } from '../privacyTools';

export default function PrivacyTool({ link = false }) {
  const [input, setInput] = useState('');
  const [notice, setNotice] = useState('');
  const example = link ? 'https://example.org/guide?topic=privacy&utm_source=newsletter&fbclid=123#tools'
    : 'Contact alex@example.org at +1 (202) 555-0123. Last login from 192.0.2.15.';
  let result;
  let error;
  if (input.trim()) {
    try { result = link ? cleanLink(input) : redact(input); }
    catch { error = 'Enter a full http:// or https:// link without embedded credentials.'; }
  }
  function change(value) {
    setInput(value);
    setNotice('');
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(result.text);
      setNotice('Copied to your clipboard.');
    } catch { setNotice('Select the result and copy it manually.'); }
  }
  return <main className="wash">
    <section className="panel converter privacyTool">
      <Link className="back" to="/#tools"><ArrowLeft size={16}/>All tools</Link>
      <span className="eyebrow"><Laptop size={16}/>On this device only</span>
      <h1>{link ? 'Tracking link cleaner' : 'Personal data redactor'}</h1>
      <p>{link ? 'Remove common tracking parameters like utm_source, gclid and fbclid without opening the link.'
        : 'Mask common email addresses, phone numbers, IPv4 addresses and Ethereum addresses before sharing text.'}</p>
      <label>{link ? 'Original link' : 'Original text'}
        <textarea spellCheck={false} autoComplete="off" value={input} maxLength={link ? 8192 : 50000}
          rows={link ? 3 : 6} placeholder={link ? 'https://example.org/…' : 'Paste a message or log here…'}
          onChange={event => change(event.target.value)}/>
      </label>
      <div className="samples"><button onClick={() => change(example)}>Try an example</button>
        <button disabled={!input} onClick={() => change('')}><Eraser size={15}/> Clear</button></div>
      {error && <p role="alert">{error}</p>}
      {result && <>
        <label>{link ? 'Clean link' : 'Redacted text'}
          <textarea readOnly spellCheck={false} rows={link ? 3 : 6} value={result.text}/>
        </label>
        <p className="counts" role="status">{link ? result.host + ' · ' + result.count + ' removed' +
          (result.count ? ': ' + result.removed.join(', ') : '') : result.count + ' matches masked'}</p>
        <button className="primary" onClick={copy}><Copy size={17}/>Copy {link ? 'link' : 'text'}</button>
        <p role="status">{notice}</p>
      </>}
      <p>{link ? 'Cleaning does not verify the destination. Some links may stop working if parameters are removed.'
        : 'Review before sharing. Pattern matching can miss sensitive information or mask ordinary numbers.'}</p>
    </section>
  </main>;
}
