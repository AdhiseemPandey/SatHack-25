const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
process.env.GUARDIAN_DB = ':memory:';
let session;
const app = require('../src/server');
const http = require('node:http');

let server;
let url;
before(async () => {
  server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = 'http://127.0.0.1:' + server.address().port + '/api';
  session = (await request('/auth/register', { email:'scanner@example.org', username:'Scanner', password:'example-only' }, 201)).token;
});
after(() => server.close());

async function request(path, body, expected = 200, token = session) {
  const response = await fetch(url + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (token || '') },
    body: JSON.stringify(body)
  });
  const data = await response.json();
  assert.equal(response.status, expected, JSON.stringify(data).slice(0, 200));
  return data;
}

test('all three trained models load', async () => {
  const health = await request('/ai-health');
  assert.equal(health.status, 'healthy', JSON.stringify(health));
  assert.equal(Object.keys(health.models).length, 3);
});

test('malformed inputs are rejected before inference', async () => {
  await request('/scan/email', { emailContent: ' ' }, 400);
  await request('/scan/email', { emailContent: 'a'.repeat(10001) }, 400);
  await request('/daily-usage/scan', { activityData: '\n' }, 400);
  for (const transactionData of [{}, [], { to: 'bad' }, { data: '0x12', value: -1 }]) {
    await request('/scan/transaction', { transactionData }, 400);
  }
  await request('/ai-models/train', {}, 403);
});

test('email: rules remain visible alongside the model', async () => {
  const mail = await request('/scan/email', { emailContent: 'URGENT: Verify your password immediately! https://example.xyz' });
  assert.equal(mail.analysisMethod, 'model + rules');
  assert.ok(mail.isSpam && mail.riskFactors.length >= 2);
  assert.ok(mail.spamScore >= 0 && mail.spamScore <= 100);
  const clean = await request('/scan/email', { emailContent: 'Meeting reminder: Tomorrow at 2 PM in Conference Room B. Please bring the quarterly reports.' });
  assert.equal(clean.isSpam, false);
});

test('transaction: risk uses the positive class and watchlist survives ML', async () => {
  const normal = { to: '0x742d35Cc6634C0532925a3b8D3Bf5d1C4f1E8a1f', value: '1000000000000000000', gas: 21000, gasPrice: '0x4a817c800' };
  const { analysis } = await request('/scan/transaction', { transactionData: normal });
  assert.equal(analysis.aiAnalysis.features.value_eth, 1);
  assert.equal(analysis.riskScore, Math.floor(100 * analysis.aiAnalysis.probabilities.risky));
  assert.ok(analysis.riskScore < 40, String(analysis.riskScore));
  const flagged = await request('/scan/transaction', { transactionData: {
    ...normal, to: '0x8576acc5c05d6ce88f4e49f65b8677898efc8d8a', data: '0x095ea7b3'
  } });
  assert.ok(flagged.analysis.risks.includes('BLACKLISTED_RECIPIENT'));
  assert.ok(flagged.analysis.riskScore >= 60);
});

test('activity: risk labels and line counts match the React contract', async () => {
  const data = await request('/daily-usage/scan', { activityData: '02:30 - Failed login attempt from unknown IP\n03:15 - Unauthorized access detected' });
  assert.equal(data.analysisMethod, 'model + rules');
  assert.equal(data.riskLevel, 'high');
  assert.equal(data.statistics.totalActivities, 2);
  assert.equal(data.statistics.privacyScore, 100 - data.riskScore);
  assert.ok(data.analysis.recommendations.length);
});

test('no fabricated wallet transaction when the latest block is empty', async t => {
  const realFetch = global.fetch;
  t.mock.method(global, 'fetch', (address, options) => address.startsWith(url)
    ? realFetch(address, options) : Promise.resolve(Response.json({ result: { transactions: [] } })));
  await request('/scan/auto-scan', { userAddress: '0x' + '1'.repeat(40) }, 404);
});

test('registration, login and token verification', async () => {
  const account = { email: 'demo@example.org', username: 'tester', password: 'local-test-password' };
  await request('/auth/register', account, 201);
  await request('/auth/login', { ...account, password: 'incorrect' }, 401);
  const { token } = await request('/auth/login', account);
  const verified = await request('/auth/verify', {}, 200, token);
  assert.equal(verified.user.email, account.email);
  await request('/auth/verify', {}, 401, 'demo_jwt_token_1');
});

test('project guide downloads as a PDF', async () => {
  const response = await fetch(new URL('/project-guide.pdf', url));
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-disposition'), /^attachment/);
  assert.equal(Buffer.from(await response.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
});

test('guest requests cannot invoke expensive scanners', async () => {
  for (const path of ['/scan/email','/scan/auto-scan','/scan/transaction','/daily-usage/scan','/daily-usage/batch-scan']) {
    await request(path, {}, 401, '');
  }
  await request('/ai-health', undefined, 401, '');
  await request('/ai-models/status', undefined, 401, '');
});

test('failed files cost nothing; three conversions per network across accounts', async () => {
  const JSZip = require('jszip');
  const zip = new JSZip();
  zip.file('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Example text</w:t></w:r></w:p></w:body></w:document>');
  const word = await zip.generateAsync({type:'nodebuffer'});
  async function convert(data, format='pdf') {
    const body = new FormData();
    body.append('file',new Blob([data]),'example.docx');
    return fetch(url+'/convert/'+format,{method:'POST',body});
  }
  assert.equal((await convert('bad')).status,422);
  assert.equal((await (await convert(word,'txt')).text()).trim(),'Example text');
  for (let i=0;i<2;i++) {
    const response = await convert(word);
    assert.equal(response.status,200);
    assert.equal(Buffer.from(await response.arrayBuffer()).subarray(0,5).toString(),'%PDF-');
  }
  assert.equal((await convert(word)).status,429);
  const {db}=require('../src/store');
  db.exec('UPDATE conversions SET created=created-86400001');
  assert.equal((await request('/convert/quota')).remaining,3);
  const body = new FormData();
  body.append('file',new Blob(['Round trip text']),'notes.txt');
  const response = await fetch(url+'/convert/docx',{method:'POST',body});
  assert.equal(response.status,200);
  const docx = Buffer.from(await response.arrayBuffer());
  assert.equal((await (await convert(docx,'txt')).text()).trim(),'Round trip text');
});

test('recruiter sessions are unique, limited and revocable',async()=>{
  const first=await request('/auth/recruiter',{},200,'');
  const second=await request('/auth/recruiter',{},200,'');
  assert.notEqual(first.user.id,second.user.id);
  assert.equal((await request('/auth/verify',{},200,first.token)).user.demo,true);
  await request('/ai-models/train',{},403,first.token);
  const response=await fetch(url+'/auth/logout',{method:'POST',headers:{Authorization:'Bearer '+first.token}});
  assert.equal(response.status,204);
  await request('/auth/verify',{},401,first.token);
  await request('/auth/verify',{},200,second.token);
});

test('PDF, Word, PowerPoint and Excel round trips retain text',async()=>{
  const {db}=require('../src/store');
  async function convert(file,name,target){
    const body=new FormData();
    body.append('file',new Blob([file]),name);
    const res=await fetch(url+'/convert/'+target,{method:'POST',body});
    assert.equal(res.status,200,name+' to '+target);
    return Buffer.from(await res.arrayBuffer());
  }
  for (const format of ['pdf','docx','pptx','xlsx','xls']) {
    db.exec('DELETE FROM conversions');
    const file=await convert('Guardian sample\nAlpha\tBeta','demo.txt',format);
    const text=await convert(file,'demo.'+format,'txt');
    assert.match(text.toString(),/Guardian sample/);
  }
});
